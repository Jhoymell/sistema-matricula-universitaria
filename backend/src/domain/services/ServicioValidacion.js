import { ValidadorPrerrequisitos } from '../validation/reglas/ValidadorPrerrequisitos.js';
import { ValidadorCupo } from '../validation/reglas/ValidadorCupo.js';
import { ValidadorChoqueHorario } from '../validation/reglas/ValidadorChoqueHorario.js';
import { ValidadorMatriculaDuplicada } from '../validation/reglas/ValidadorMatriculaDuplicada.js';
import { ValidadorLimiteCreditos } from '../validation/reglas/ValidadorLimiteCreditos.js';
import { repositorios } from '../../data/repositories/index.js';

/**
 * Contexto del patron Strategy: ejecuta en cadena las reglas academicas.
 *
 * El servicio no conoce la logica de ninguna regla; solo las recorre. El orden
 * importa unicamente para la calidad del mensaje devuelto al usuario (se
 * informa el motivo mas relevante primero).
 */
export class ServicioValidacion {
  constructor(reglas, repos = repositorios) {
    this.reglas = reglas ?? [
      new ValidadorMatriculaDuplicada(),
      new ValidadorPrerrequisitos(),
      new ValidadorChoqueHorario(),
      new ValidadorLimiteCreditos(),
      new ValidadorCupo(),
    ];
    this.repos = repos;
  }

  /** Permite registrar reglas adicionales sin modificar esta clase. */
  agregarRegla(regla) { this.reglas.push(regla); return this; }

  async construirContexto(estudiante, seccion) {
    const [cursosAprobados, seccionesMatriculadas] = await Promise.all([
      this.repos.matricula.buscarCursosAprobados(estudiante.id),
      this.repos.matricula.buscarSeccionesMatriculadas(estudiante.id, seccion.cuatrimestreId),
    ]);
    return { estudiante, seccion, cursosAprobados, seccionesMatriculadas };
  }

  /** Lanza el ErrorDominio de la primera regla incumplida. */
  async validar(estudiante, seccion) {
    const contexto = await this.construirContexto(estudiante, seccion);
    for (const regla of this.reglas) {
      await regla.validar(contexto);
    }
    return { valido: true, reglasEvaluadas: this.reglas.map((r) => r.nombre) };
  }

  /** Variante no excluyente: devuelve todos los motivos, para la vista de oferta. */
  async evaluarTodas(estudiante, seccion) {
    const contexto = await this.construirContexto(estudiante, seccion);
    const motivos = [];
    for (const regla of this.reglas) {
      try { await regla.validar(contexto); }
      catch (e) { motivos.push({ regla: regla.nombre, codigo: e.codigo, mensaje: e.message }); }
    }
    return { valido: motivos.length === 0, motivos };
  }
}

/**
 * Instancia compartida. ServicioMatricula la reutiliza por omision, de modo que
 * el panel de demostracion observa exactamente el mismo conjunto de reglas que
 * se aplica en el flujo real de matricula.
 */
export const servicioValidacion = new ServicioValidacion();
