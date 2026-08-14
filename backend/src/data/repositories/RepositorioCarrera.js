import { RepositorioBase } from './RepositorioBase.js';
import { Carrera, Curso } from '../models/index.js';

export class RepositorioCarrera extends RepositorioBase {
  constructor() { super(Carrera); }

  async listarConCursos() {
    return Carrera.findAll({
      include: [{ model: Curso, as: 'cursos' }],
      order: [['nombre', 'ASC']],
    });
  }
}
