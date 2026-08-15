import { sequelize } from '../../config/database.js';
import { repositorios } from '../../data/repositories/index.js';
import { ServicioValidacion, servicioValidacion } from './ServicioValidacion.js';
import { eventBus, EVENTOS } from '../events/EventBus.js';
import { ESTADOS_MATRICULA } from '../../data/models/index.js';
import {
  CupoAgotadoError, NoEncontradoError, PeriodoCerradoError,
  ReglaNegocioError, NoAutorizadoError,
} from '../errors/index.js';

/**
 * Orquestador del proceso de matricula: es el componente critico del sistema.
 *
 * Coordina, en este orden, (1) la verificacion del periodo activo, (2) la cadena
 * de reglas de negocio delegada al ServicioValidacion, (3) la escritura
 * transaccional con bloqueo pesimista y (4) la publicacion del evento de dominio.
 * No contiene reglas academicas ni SQL: unicamente secuencia colaboradores, lo
 * que le da una responsabilidad unica y bien delimitada (SRP).
 *
 * Corresponde al flujo modelado en el diagrama de secuencia (Figura 4).
 */
export class ServicioMatricula {
  constructor(repos = repositorios, validacion = servicioValidacion, bus = eventBus) {
    this.repos = repos;
    this.validacion = validacion;
    this.bus = bus;
  }

  async obtenerCuatrimestreAbierto() {
    const cuatrimestre = await this.repos.cuatrimestre.buscarActivo();
    if (!cuatrimestre) throw new PeriodoCerradoError('No hay un cuatrimestre activo configurado.');

    const ahora = new Date();
    if (ahora < new Date(cuatrimestre.inicioMatricula) || ahora > new Date(cuatrimestre.finMatricula)) {
      throw new PeriodoCerradoError(
        `El periodo de matricula del cuatrimestre ${cuatrimestre.codigo} no se encuentra abierto ` +
        `(del ${new Date(cuatrimestre.inicioMatricula).toLocaleDateString('es-CR')} ` +
        `al ${new Date(cuatrimestre.finMatricula).toLocaleDateString('es-CR')}).`,
      );
    }
    return cuatrimestre;
  }

  /**
   * Matricula a un estudiante en una seccion.
   *
   * Los pasos 12 a 16 del diagrama de secuencia se ejecutan dentro de una unica
   * transaccion. El bloqueo pesimista sobre la fila de la seccion
   * (SELECT ... FOR UPDATE) serializa a los solicitantes que compiten por el
   * ultimo cupo: el segundo hilo espera al commit del primero y, al reanudar, lee
   * el contador ya decrementado, por lo que recibe CupoAgotadoError. Este es el
   * mecanismo que elimina la sobresuscripcion reportada en el enunciado.
   */
  async matricular(estudianteId, seccionId) {
    const estudiante = await this.repos.usuario.buscarPorId(estudianteId);
    if (!estudiante) throw new NoEncontradoError('Estudiante no encontrado.');

    const seccion = await this.repos.seccion.buscarCompleta(seccionId);
    if (!seccion) throw new NoEncontradoError('La seccion indicada no existe.');

    const cuatrimestre = await this.obtenerCuatrimestreAbierto();
    if (seccion.cuatrimestreId !== cuatrimestre.id) {
      throw new PeriodoCerradoError('La seccion no pertenece al cuatrimestre con matricula abierta.');
    }

    // (3) Cadena de reglas academicas - patron Strategy
    await this.validacion.validar(estudiante, seccion);

    // (12-16) Escritura transaccional con bloqueo pesimista
    let matricula;
    try {
      matricula = await sequelize.transaction(async (tx) => {
        const bloqueada = await this.repos.seccion.bloquearPorId(seccionId, tx);

        if (!bloqueada || bloqueada.cupoDisponible <= 0) {
          await this.bus.publicar(EVENTOS.CUPO_AGOTADO, { seccionId });
          throw new CupoAgotadoError(
            `La seccion ${seccion.numero} del curso ${seccion.curso.codigo} agoto sus cupos.`,
          );
        }

        const duplicada = await this.repos.matricula.buscarPorEstudianteYSeccion(
          estudianteId, seccionId, { transaction: tx },
        );
        if (duplicada && duplicada.estado !== ESTADOS_MATRICULA.RETIRADO) {
          throw new ReglaNegocioError('Ya se encuentra matriculado en esta seccion.');
        }

        const registro = duplicada
          ? await duplicada.update(
              { estado: ESTADOS_MATRICULA.MATRICULADO, fechaInscripcion: new Date(), notaFinal: null },
              { transaction: tx },
            )
          : await this.repos.matricula.crear(
              { estudianteId, seccionId, estado: ESTADOS_MATRICULA.MATRICULADO },
              { transaction: tx },
            );

        const filas = await this.repos.seccion.decrementarCupo(seccionId, tx);
        if (filas === 0) throw new CupoAgotadoError('La seccion agoto sus cupos durante la operacion.');

        return registro;
      });
    } catch (e) {
      if (e.name === 'SequelizeUniqueConstraintError') {
        throw new ReglaNegocioError('Ya se encuentra matriculado en esta seccion.');
      }
      throw e;
    }

    // (17) Publicacion del evento - patron Observer
    await this.bus.publicar(EVENTOS.MATRICULA_EXITOSA, { estudiante, seccion, matricula });

    return this.repos.matricula.buscarCompleta(matricula.id);
  }

  /** RF-3.4: el estudiante retira un curso dentro del periodo vigente. */
  async desmatricular(estudianteId, matriculaId) {
    const matricula = await this.repos.matricula.buscarCompleta(matriculaId);
    if (!matricula) throw new NoEncontradoError('La matricula indicada no existe.');
    if (matricula.estudianteId !== estudianteId) {
      throw new NoAutorizadoError('No puede retirar una matricula que no le pertenece.');
    }
    if (matricula.estado !== ESTADOS_MATRICULA.MATRICULADO) {
      throw new ReglaNegocioError('Solo pueden retirarse matriculas en estado MATRICULADO.');
    }
    await this.obtenerCuatrimestreAbierto();

    await sequelize.transaction(async (tx) => {
      await this.repos.seccion.bloquearPorId(matricula.seccionId, tx);
      await this.repos.matricula.actualizar(
        matriculaId, { estado: ESTADOS_MATRICULA.RETIRADO }, { transaction: tx },
      );
      await this.repos.seccion.incrementarCupo(matricula.seccionId, tx);
    });

    const estudiante = await this.repos.usuario.buscarPorId(estudianteId);
    await this.bus.publicar(EVENTOS.MATRICULA_RETIRADA, { estudiante, seccion: matricula.seccion });

    return this.repos.matricula.buscarCompleta(matriculaId);
  }

  /** RF-4.2: el docente registra o actualiza la calificacion de un inscrito. */
  async registrarNota(docenteId, matriculaId, nota) {
    if (typeof nota !== 'number' || nota < 0 || nota > 100) {
      throw new ReglaNegocioError('La nota debe ser un valor numerico entre 0 y 100.');
    }
    const matricula = await this.repos.matricula.buscarCompleta(matriculaId);
    if (!matricula) throw new NoEncontradoError('La matricula indicada no existe.');
    if (matricula.seccion.docenteId !== docenteId) {
      throw new NoAutorizadoError('Solo el docente asignado a la seccion puede registrar calificaciones.');
    }

    const estado = nota >= 70 ? ESTADOS_MATRICULA.APROBADO : ESTADOS_MATRICULA.REPROBADO;
    await this.repos.matricula.actualizar(matriculaId, { notaFinal: nota, estado });

    if (estado === ESTADOS_MATRICULA.APROBADO) {
      const estudiante = await this.repos.usuario.buscarPorId(matricula.estudianteId);
      await this.repos.usuario.actualizar(matricula.estudianteId, {
        creditosAprobados: (estudiante.creditosAprobados ?? 0) + (matricula.seccion.curso.creditos ?? 0),
      });
    }

    const actualizada = await this.repos.matricula.buscarCompleta(matriculaId);
    await this.bus.publicar(EVENTOS.NOTA_REGISTRADA, { matricula: actualizada, docenteId });
    return actualizada;
  }
}

export const servicioMatricula = new ServicioMatricula();
