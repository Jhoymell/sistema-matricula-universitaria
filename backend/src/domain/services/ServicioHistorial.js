import { repositorios } from '../../data/repositories/index.js';
import { ESTADOS_MATRICULA } from '../../data/models/index.js';
import { NoEncontradoError } from '../errors/index.js';

/**
 * Modulo de Historial Academico (RF-4). Centraliza la informacion que en el
 * sistema actual se encuentra dispersa entre departamentos, resolviendo una de
 * las causas de inconsistencia identificadas en el analisis.
 */
export class ServicioHistorial {
  constructor(repos = repositorios) { this.repos = repos; }

  async obtenerHistorial(estudianteId) {
    const estudiante = await this.repos.usuario.buscarConCarrera(estudianteId);
    if (!estudiante) throw new NoEncontradoError('Estudiante no encontrado.');

    const matriculas = await this.repos.matricula.buscarHistorial(estudianteId);
    const calificadas = matriculas.filter((m) => typeof m.notaFinal === 'number');
    const aprobadas = matriculas.filter((m) => m.estado === ESTADOS_MATRICULA.APROBADO);

    const creditosAprobados = aprobadas.reduce((t, m) => t + (m.seccion?.curso?.creditos ?? 0), 0);
    const promedio = calificadas.length
      ? Number((calificadas.reduce((t, m) => t + m.notaFinal, 0) / calificadas.length).toFixed(2))
      : null;

    // Agrupacion por cuatrimestre, tal como lo presenta el wireframe de historial.
    const porCuatrimestre = {};
    for (const m of matriculas) {
      const clave = m.seccion?.cuatrimestre?.codigo ?? 'Sin cuatrimestre';
      (porCuatrimestre[clave] ??= []).push(m);
    }

    return {
      estudiante, promedio, creditosAprobados,
      totalCursos: matriculas.length,
      cursosAprobados: aprobadas.length,
      estadoAcademico: promedio === null ? 'SIN REGISTRO' : promedio >= 70 ? 'ACTIVO' : 'EN RIESGO',
      porCuatrimestre, matriculas,
    };
  }
}

export const servicioHistorial = new ServicioHistorial();
