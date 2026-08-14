import { logger } from '../../config/logger.js';

/**
 * Patron Observer - sujeto observable.
 *
 * El ServicioMatricula publica eventos de dominio sin conocer quien los
 * consume. Los observadores (correo, auditoria, invalidacion de cache) se
 * suscriben de forma independiente, por lo que anadir un nuevo notificador no
 * requiere tocar el servicio de matricula. Los fallos de un observador se
 * registran pero nunca interrumpen el flujo principal.
 */
export const EVENTOS = {
  MATRICULA_EXITOSA: 'MatriculaExitosa',
  MATRICULA_RECHAZADA: 'MatriculaRechazada',
  MATRICULA_RETIRADA: 'MatriculaRetirada',
  CUPO_AGOTADO: 'CupoAgotado',
  NOTA_REGISTRADA: 'NotaRegistrada',
  PASSWORD_RECUPERACION: 'PasswordRecuperacion',
};

export class EventBus {
  constructor() { this.observadores = new Map(); }

  suscribir(evento, manejador) {
    if (!this.observadores.has(evento)) this.observadores.set(evento, []);
    this.observadores.get(evento).push(manejador);
    return () => this.desuscribir(evento, manejador);
  }

  desuscribir(evento, manejador) {
    const lista = this.observadores.get(evento) ?? [];
    const i = lista.indexOf(manejador);
    if (i >= 0) lista.splice(i, 1);
  }

  /** Publicacion asincrona: no bloquea la respuesta al cliente. */
  async publicar(evento, payload) {
    const lista = this.observadores.get(evento) ?? [];
    await Promise.all(lista.map(async (m) => {
      try {
        await m(payload);
      } catch (e) {
        logger.error(`Observador de "${evento}" fallo: ${e.message}`);
      }
    }));
  }

  contarObservadores(evento) { return (this.observadores.get(evento) ?? []).length; }
}

export const eventBus = new EventBus();
