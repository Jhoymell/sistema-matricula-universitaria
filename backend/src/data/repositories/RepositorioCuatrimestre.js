import { RepositorioBase } from './RepositorioBase.js';
import { Cuatrimestre } from '../models/index.js';

export class RepositorioCuatrimestre extends RepositorioBase {
  constructor() { super(Cuatrimestre); }

  async buscarActivo() {
    return Cuatrimestre.findOne({ where: { activo: true } });
  }

  async listarOrdenados() {
    return Cuatrimestre.findAll({ order: [['anio', 'DESC'], ['codigo', 'DESC']] });
  }
}
