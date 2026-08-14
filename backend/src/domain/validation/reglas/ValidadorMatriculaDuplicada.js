import { ReglaValidacion } from './ReglaValidacion.js';
import { ReglaNegocioError } from '../../errors/index.js';

/** Estrategia concreta: impide matricular dos veces el mismo curso en el periodo. */
export class ValidadorMatriculaDuplicada extends ReglaValidacion {
  async validar({ seccion, seccionesMatriculadas }) {
    const yaMatriculado = seccionesMatriculadas.find((s) => s.cursoId === seccion.cursoId);
    if (yaMatriculado) {
      throw new ReglaNegocioError(
        `Ya tiene matriculado el curso ${seccion.curso.codigo} en la seccion ${yaMatriculado.numero}.`,
      );
    }
  }
}
