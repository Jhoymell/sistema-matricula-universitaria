import { repositorios } from '../../data/repositories/index.js';
import { ServicioValidacion } from './ServicioValidacion.js';
import { NoEncontradoError, ReglaNegocioError } from '../errors/index.js';
import { seSolapan } from '../validation/reglas/ValidadorChoqueHorario.js';

/**
 * Gestion de la oferta academica: catalogo de cursos, secciones, horarios y
 * asignacion de docentes (modulo de Oferta Academica, RF-2).
 */
export class ServicioOferta {
  constructor(repos = repositorios, validacion = new ServicioValidacion()) {
    this.repos = repos; this.validacion = validacion;
  }

  async listarCursos(carreraId) {
    return this.repos.curso.listarConPrerrequisitos(carreraId ? { carreraId } : {});
  }

  async crearCurso(datos) {
    const existente = await this.repos.curso.buscarUno({ codigo: datos.codigo });
    if (existente) throw new ReglaNegocioError(`Ya existe un curso con el codigo ${datos.codigo}.`);
    const curso = await this.repos.curso.crear(datos);
    if (datos.prerrequisitos?.length) {
      await this.repos.curso.definirPrerrequisitos(curso.id, datos.prerrequisitos);
    }
    return this.repos.curso.buscarConPrerrequisitos(curso.id);
  }

  async actualizarCurso(id, datos) {
    const n = await this.repos.curso.actualizar(id, datos);
    if (!n) throw new NoEncontradoError('Curso no encontrado.');
    if (datos.prerrequisitos) await this.repos.curso.definirPrerrequisitos(id, datos.prerrequisitos);
    return this.repos.curso.buscarConPrerrequisitos(id);
  }

  async eliminarCurso(id) {
    const secciones = await this.repos.seccion.contar({ cursoId: id });
    if (secciones > 0) {
      throw new ReglaNegocioError('No puede eliminarse un curso que ya tiene secciones abiertas.');
    }
    const n = await this.repos.curso.eliminar(id);
    if (!n) throw new NoEncontradoError('Curso no encontrado.');
    return { eliminado: true };
  }

  /**
   * Oferta del cuatrimestre activo. Si se recibe un estudiante, cada seccion se
   * anota con el resultado de las reglas de negocio, de modo que la interfaz
   * pueda deshabilitar de antemano las secciones no matriculables y mostrar el
   * motivo, tal como exige el wireframe de la pantalla de matricula.
   */
  async listarOferta({ cuatrimestreId, estudiante } = {}) {
    let cuatri = cuatrimestreId
      ? await this.repos.cuatrimestre.buscarPorId(cuatrimestreId)
      : await this.repos.cuatrimestre.buscarActivo();
    if (!cuatri) throw new NoEncontradoError('No hay cuatrimestre activo.');

    const secciones = await this.repos.seccion.listarPorCuatrimestre(cuatri.id);
    if (!estudiante) return { cuatrimestre: cuatri, secciones };

    const anotadas = await Promise.all(secciones.map(async (s) => {
      const r = await this.validacion.evaluarTodas(estudiante, s);
      return { ...s.toJSON(), matriculable: r.valido, motivos: r.motivos };
    }));
    return { cuatrimestre: cuatri, secciones: anotadas };
  }

  /** RF-2.2: apertura de secciones con validacion de solapamiento de aula. */
  async crearSeccion(datos) {
    const curso = await this.repos.curso.buscarPorId(datos.cursoId);
    if (!curso) throw new NoEncontradoError('El curso indicado no existe.');

    const cupo = datos.cupoMaximo ?? curso.cupoMaximoDefecto;
    const existentes = await this.repos.seccion.listarPorCuatrimestre(datos.cuatrimestreId);

    for (const otra of existentes) {
      if (otra.aula !== datos.aula) continue;
      for (const he of otra.horarios ?? []) {
        for (const hn of datos.horarios ?? []) {
          if (seSolapan(he, hn)) {
            throw new ReglaNegocioError(
              `El aula ${datos.aula} ya esta ocupada por ${otra.curso.codigo}-${otra.numero} ` +
              `el ${he.dia} de ${he.horaInicio} a ${he.horaFin}.`,
            );
          }
        }
      }
    }

    const seccion = await this.repos.seccion.crear({
      numero: datos.numero, aula: datos.aula,
      cupoMaximo: cupo, cupoDisponible: cupo,
      cursoId: datos.cursoId, docenteId: datos.docenteId ?? null,
      cuatrimestreId: datos.cuatrimestreId,
    });

    for (const h of datos.horarios ?? []) {
      await seccion.createHorario({ dia: h.dia, horaInicio: h.horaInicio, horaFin: h.horaFin });
    }
    return this.repos.seccion.buscarCompleta(seccion.id);
  }

  /** RF-2.2: asignacion de docente, verificando que no tenga choque de horario. */
  async asignarDocente(seccionId, docenteId) {
    const seccion = await this.repos.seccion.buscarCompleta(seccionId);
    if (!seccion) throw new NoEncontradoError('Seccion no encontrada.');

    const otras = await this.repos.seccion.listarPorDocente(docenteId, seccion.cuatrimestreId);
    for (const otra of otras) {
      if (otra.id === seccionId) continue;
      for (const he of otra.horarios ?? []) {
        for (const hn of seccion.horarios ?? []) {
          if (seSolapan(he, hn)) {
            throw new ReglaNegocioError(
              `El docente ya imparte ${otra.curso.codigo}-${otra.numero} el ${he.dia} ` +
              `de ${he.horaInicio} a ${he.horaFin}.`,
            );
          }
        }
      }
    }
    await this.repos.seccion.actualizar(seccionId, { docenteId });
    return this.repos.seccion.buscarCompleta(seccionId);
  }

  async listarInscritos(seccionId) {
    const seccion = await this.repos.seccion.buscarCompleta(seccionId);
    if (!seccion) throw new NoEncontradoError('Seccion no encontrada.');
    const inscritos = await this.repos.matricula.listarPorSeccion(seccionId);
    return { seccion, inscritos };
  }
}

export const servicioOferta = new ServicioOferta();
