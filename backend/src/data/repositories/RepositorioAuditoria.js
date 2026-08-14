import { RepositorioBase } from './RepositorioBase.js';
import { Auditoria, Usuario } from '../models/index.js';

export class RepositorioAuditoria extends RepositorioBase {
  constructor() { super(Auditoria); }

  async registrar({ usuarioId, accion, entidad, detalle }, transaccion) {
    return Auditoria.create({ usuarioId, accion, entidad, detalle }, { transaction: transaccion });
  }

  async listarRecientes(limite = 100) {
    return Auditoria.findAll({
      include: [{ model: Usuario, as: 'usuario', attributes: ['id', 'nombreCompleto', 'rol'] }],
      order: [['creadoEn', 'DESC']],
      limit: limite,
    });
  }
}
