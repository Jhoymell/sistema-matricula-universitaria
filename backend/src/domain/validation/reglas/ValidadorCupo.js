import { ReglaValidacion } from './ReglaValidacion.js';
import { CupoAgotadoError } from '../../errors/index.js';

/**
 * Estrategia concreta: verificacion previa de disponibilidad de cupo.
 *
 * Se trata de una comprobacion optimista para dar retroalimentacion inmediata
 * al usuario. La garantia real contra la sobresuscripcion no vive aqui, sino en
 * el bloqueo pesimista de fila que aplica ServicioMatricula dentro de la
 * transaccion (ver RepositorioSeccion.bloquearPorId).
 */
export class ValidadorCupo extends ReglaValidacion {
  async validar({ seccion }) {
    if (seccion.cupoDisponible <= 0) {
      throw new CupoAgotadoError(
        `La seccion ${seccion.numero} del curso ${seccion.curso.codigo} no tiene cupos disponibles.`,
      );
    }
  }
}
