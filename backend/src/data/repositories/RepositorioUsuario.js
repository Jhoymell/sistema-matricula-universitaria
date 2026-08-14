import { Op } from 'sequelize';
import { RepositorioBase } from './RepositorioBase.js';
import { Usuario, Carrera, ROLES } from '../models/index.js';

export class RepositorioUsuario extends RepositorioBase {
  constructor() { super(Usuario); }

  async buscarPorCorreo(correo, { conCredenciales = false } = {}) {
    const m = conCredenciales ? Usuario.scope('conCredenciales') : Usuario;
    return m.findOne({ where: { correoInstitucional: correo.toLowerCase().trim() } });
  }

  async buscarPorTokenRecuperacion(token) {
    return Usuario.scope('conCredenciales').findOne({
      where: { tokenRecuperacion: token, tokenExpiraEn: { [Op.gt]: new Date() } },
    });
  }

  async buscarConCarrera(id) {
    return Usuario.findByPk(id, { include: [{ model: Carrera, as: 'carrera' }] });
  }

  async listarPorRol(rol) {
    return Usuario.findAll({ where: { rol }, order: [['nombreCompleto', 'ASC']] });
  }

  async listarDocentes() { return this.listarPorRol(ROLES.DOCENTE); }
}
