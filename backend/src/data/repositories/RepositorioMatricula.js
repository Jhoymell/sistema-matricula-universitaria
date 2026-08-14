import { RepositorioBase } from './RepositorioBase.js';
import { Matricula, Seccion, Curso, Horario, Usuario, Cuatrimestre, ESTADOS_MATRICULA } from '../models/index.js';
import { Op } from 'sequelize';

const INCLUDE_SECCION = {
  model: Seccion, as: 'seccion',
  include: [
    { model: Curso, as: 'curso' },
    { model: Horario, as: 'horarios' },
    { model: Usuario, as: 'docente', attributes: ['id', 'nombreCompleto'] },
    { model: Cuatrimestre, as: 'cuatrimestre' },
  ],
};

export class RepositorioMatricula extends RepositorioBase {
  constructor() { super(Matricula); }

  /** Historial academico completo de un estudiante (RF-4.1). */
  async buscarHistorial(estudianteId) {
    return Matricula.findAll({
      where: { estudianteId },
      include: [INCLUDE_SECCION],
      order: [['fechaInscripcion', 'DESC']],
    });
  }

  /** Cursos aprobados: insumo de la regla de validacion de prerrequisitos. */
  async buscarCursosAprobados(estudianteId) {
    const filas = await Matricula.findAll({
      where: { estudianteId, estado: ESTADOS_MATRICULA.APROBADO },
      include: [{ model: Seccion, as: 'seccion', include: [{ model: Curso, as: 'curso' }] }],
    });
    return filas.map((m) => m.seccion.curso);
  }

  /** Secciones activas del estudiante en un cuatrimestre: insumo del choque de horario. */
  async buscarSeccionesMatriculadas(estudianteId, cuatrimestreId) {
    const filas = await Matricula.findAll({
      where: { estudianteId, estado: ESTADOS_MATRICULA.MATRICULADO },
      include: [{
        model: Seccion, as: 'seccion',
        where: cuatrimestreId ? { cuatrimestreId } : undefined,
        include: [{ model: Horario, as: 'horarios' }, { model: Curso, as: 'curso' }],
      }],
    });
    return filas.map((m) => m.seccion);
  }

  async buscarPorEstudianteYSeccion(estudianteId, seccionId, opciones = {}) {
    return Matricula.findOne({ where: { estudianteId, seccionId }, ...opciones });
  }

  async listarPorSeccion(seccionId) {
    return Matricula.findAll({
      where: { seccionId, estado: { [Op.ne]: ESTADOS_MATRICULA.RETIRADO } },
      include: [{ model: Usuario, as: 'estudiante', attributes: ['id', 'nombreCompleto', 'carne', 'correoInstitucional'] }],
      order: [[{ model: Usuario, as: 'estudiante' }, 'nombreCompleto', 'ASC']],
    });
  }

  async buscarCompleta(id) {
    return Matricula.findByPk(id, {
      include: [INCLUDE_SECCION, { model: Usuario, as: 'estudiante', attributes: ['id', 'nombreCompleto', 'carne'] }],
    });
  }
}
