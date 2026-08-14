import { ReglaValidacion } from './ReglaValidacion.js';
import { PrerrequisitoNoCumplidoError } from '../../errors/index.js';

/**
 * Estrategia concreta: el estudiante debe haber APROBADO todos los cursos
 * declarados como prerrequisito del curso al que intenta matricularse.
 * Resuelve el problema "errores en los requisitos academicos" del enunciado.
 */
export class ValidadorPrerrequisitos extends ReglaValidacion {
  async validar({ seccion, cursosAprobados }) {
    const requeridos = seccion.curso?.prerrequisitos ?? [];
    if (requeridos.length === 0) return;

    const idsAprobados = new Set(cursosAprobados.map((c) => c.id));
    const faltantes = requeridos.filter((p) => !idsAprobados.has(p.id));

    if (faltantes.length > 0) {
      const lista = faltantes.map((c) => `${c.codigo} (${c.nombre})`).join(', ');
      throw new PrerrequisitoNoCumplidoError(
        `No cumple los prerrequisitos del curso ${seccion.curso.codigo}. Debe aprobar primero: ${lista}.`,
      );
    }
  }
}
