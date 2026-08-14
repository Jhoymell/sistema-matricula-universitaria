import { RepositorioBase } from './RepositorioBase.js';
import { sequelize } from '../../config/database.js';
import { Seccion, Curso, Horario, Usuario, Cuatrimestre } from '../models/index.js';

const INCLUDES = [
  { model: Curso, as: 'curso', include: [{ model: Curso, as: 'prerrequisitos', through: { attributes: [] } }] },
  { model: Horario, as: 'horarios' },
  { model: Usuario, as: 'docente', attributes: ['id', 'nombreCompleto', 'correoInstitucional'] },
  { model: Cuatrimestre, as: 'cuatrimestre' },
];

export class RepositorioSeccion extends RepositorioBase {
  constructor() { super(Seccion); }

  async buscarCompleta(id, opciones = {}) {
    return Seccion.findByPk(id, { include: INCLUDES, ...opciones });
  }

  async listarPorCuatrimestre(cuatrimestreId) {
    return Seccion.findAll({
      where: { cuatrimestreId },
      include: INCLUDES,
      order: [['cursoId', 'ASC'], ['numero', 'ASC']],
    });
  }

  async listarPorDocente(docenteId, cuatrimestreId) {
    const where = { docenteId };
    if (cuatrimestreId) where.cuatrimestreId = cuatrimestreId;
    return Seccion.findAll({ where, include: INCLUDES, order: [['numero', 'ASC']] });
  }

  /**
   * Bloqueo pesimista de fila (SELECT ... FOR UPDATE).
   *
   * Es la pieza central del control de concurrencia descrito en el diagrama de
   * secuencia (Figura 4, mensaje 12): serializa a los solicitantes que compiten
   * por el ultimo cupo de una seccion. El segundo hilo queda en espera hasta que
   * el primero confirma la transaccion, y al reanudar lee el contador ya
   * actualizado, por lo que recibe CupoAgotadoError en lugar de sobrescribir el
   * cupo. Debe invocarse siempre dentro de una transaccion.
   */
  async bloquearPorId(id, transaccion) {
    return Seccion.findByPk(id, { transaction: transaccion, lock: transaccion.LOCK.UPDATE });
  }

  async decrementarCupo(id, transaccion) {
    const [filas] = await sequelize.query(
      'UPDATE seccion SET "cupoDisponible" = "cupoDisponible" - 1 WHERE id = :id AND "cupoDisponible" > 0',
      { replacements: { id }, transaction: transaccion },
    );
    return filas;
  }

  async incrementarCupo(id, transaccion) {
    return sequelize.query(
      'UPDATE seccion SET "cupoDisponible" = LEAST("cupoDisponible" + 1, "cupoMaximo") WHERE id = :id',
      { replacements: { id }, transaction: transaccion },
    );
  }
}
