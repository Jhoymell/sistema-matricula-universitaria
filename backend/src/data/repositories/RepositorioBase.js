/**
 * Patron Repository - clase base.
 *
 * Abstrae las operaciones de persistencia del resto del sistema. Los servicios
 * de la capa de negocio dependen unicamente de estos contratos y desconocen por
 * completo que la implementacion usa Sequelize sobre PostgreSQL: cambiar el
 * motor de persistencia no propaga modificaciones hacia las capas superiores.
 */
export class RepositorioBase {
  constructor(modelo) {
    this.modelo = modelo;
  }

  async buscarPorId(id, opciones = {}) {
    return this.modelo.findByPk(id, opciones);
  }

  async buscarTodos(opciones = {}) {
    return this.modelo.findAll(opciones);
  }

  async buscarUno(where, opciones = {}) {
    return this.modelo.findOne({ where, ...opciones });
  }

  async crear(datos, opciones = {}) {
    return this.modelo.create(datos, opciones);
  }

  async actualizar(id, datos, opciones = {}) {
    const [n] = await this.modelo.update(datos, { where: { id }, ...opciones });
    return n;
  }

  async eliminar(id, opciones = {}) {
    return this.modelo.destroy({ where: { id }, ...opciones });
  }

  async contar(where = {}, opciones = {}) {
    return this.modelo.count({ where, ...opciones });
  }
}
