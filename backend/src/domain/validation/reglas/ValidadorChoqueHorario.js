import { ReglaValidacion } from './ReglaValidacion.js';
import { ChoqueHorarioError } from '../../errors/index.js';

const aMinutos = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Dos bloques se solapan si comparten dia y sus intervalos se intersecan. */
export const seSolapan = (a, b) =>
  a.dia === b.dia &&
  aMinutos(a.horaInicio) < aMinutos(b.horaFin) &&
  aMinutos(b.horaInicio) < aMinutos(a.horaFin);

/**
 * Estrategia concreta: detecta choques de horario contra las secciones que el
 * estudiante ya tiene matriculadas en el cuatrimestre activo. Resuelve el
 * problema de "choques de horario" reportado en el enunciado.
 */
export class ValidadorChoqueHorario extends ReglaValidacion {
  async validar({ seccion, seccionesMatriculadas }) {
    const nuevos = seccion.horarios ?? [];

    for (const matriculada of seccionesMatriculadas) {
      if (matriculada.id === seccion.id) continue;
      for (const bloqueExistente of matriculada.horarios ?? []) {
        for (const bloqueNuevo of nuevos) {
          if (seSolapan(bloqueExistente, bloqueNuevo)) {
            throw new ChoqueHorarioError(
              `Choque de horario con ${matriculada.curso.codigo} (${matriculada.curso.nombre}): ` +
              `${bloqueExistente.dia} ${bloqueExistente.horaInicio}-${bloqueExistente.horaFin} ` +
              `se superpone con ${bloqueNuevo.dia} ${bloqueNuevo.horaInicio}-${bloqueNuevo.horaFin}.`,
            );
          }
        }
      }
    }
  }
}
