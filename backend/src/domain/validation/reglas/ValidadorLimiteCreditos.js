import { ReglaValidacion } from './ReglaValidacion.js';
import { ReglaNegocioError } from '../../errors/index.js';

export const LIMITE_CREDITOS_CUATRIMESTRE = 18;

/**
 * Estrategia concreta anadida DESPUES del diseno inicial, sin modificar ninguna
 * clase existente: es la evidencia practica de que la aplicacion del patron
 * Strategy cumple el principio abierto/cerrado.
 */
export class ValidadorLimiteCreditos extends ReglaValidacion {
  async validar({ seccion, seccionesMatriculadas }) {
    const actuales = seccionesMatriculadas.reduce((t, s) => t + (s.curso?.creditos ?? 0), 0);
    const proyectados = actuales + (seccion.curso?.creditos ?? 0);

    if (proyectados > LIMITE_CREDITOS_CUATRIMESTRE) {
      throw new ReglaNegocioError(
        `Excede el limite de ${LIMITE_CREDITOS_CUATRIMESTRE} creditos por cuatrimestre ` +
        `(matriculados: ${actuales}, este curso anade ${seccion.curso.creditos}).`,
      );
    }
  }
}
