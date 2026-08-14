import { RepositorioBase } from './RepositorioBase.js';
import { Curso, Carrera } from '../models/index.js';

export class RepositorioCurso extends RepositorioBase {
  constructor() { super(Curso); }

  async buscarConPrerrequisitos(id) {
    return Curso.findByPk(id, {
      include: [
        { model: Curso, as: 'prerrequisitos', through: { attributes: [] } },
        { model: Carrera, as: 'carrera' },
      ],
    });
  }

  async listarConPrerrequisitos(where = {}) {
    return Curso.findAll({
      where,
      include: [
        { model: Curso, as: 'prerrequisitos', through: { attributes: [] } },
        { model: Carrera, as: 'carrera' },
      ],
      order: [['codigo', 'ASC']],
    });
  }

  async definirPrerrequisitos(cursoId, idsPrerrequisitos) {
    const curso = await Curso.findByPk(cursoId);
    if (!curso) return null;
    await curso.setPrerrequisitos(idsPrerrequisitos);
    return this.buscarConPrerrequisitos(cursoId);
  }
}
