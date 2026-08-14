/**
 * Patron Strategy - interfaz de la familia de algoritmos de validacion.
 *
 * Cada regla academica se implementa como una estrategia intercambiable. El
 * ServicioValidacion las ejecuta en cadena sin conocer sus detalles, de modo
 * que incorporar una nueva regla (por ejemplo, un limite de creditos por
 * cuatrimestre) no obliga a modificar codigo existente: basta con anadir una
 * clase y registrarla. Esto materializa el principio abierto/cerrado.
 */
export class ReglaValidacion {
  get nombre() { return this.constructor.name; }

  /**
   * @param {object} contexto { estudiante, seccion, cursosAprobados, seccionesMatriculadas }
   * @returns {Promise<void>} lanza un ErrorDominio si la regla no se cumple
   */
  // eslint-disable-next-line no-unused-vars
  async validar(contexto) {
    throw new Error('Las subclases deben implementar validar(contexto)');
  }
}
