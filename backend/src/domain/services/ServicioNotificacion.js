import { eventBus, EVENTOS } from '../events/EventBus.js';
import { logger } from '../../config/logger.js';
import { repositorios } from '../../data/repositories/index.js';
import { env } from '../../config/env.js';

/**
 * Observadores concretos del patron Observer.
 *
 * En un despliegue real, enviarCorreo() delega en el servidor SMTP institucional
 * (ver diagrama de despliegue). Aqui se registra la salida para que el flujo sea
 * verificable sin depender de un servicio externo durante el desarrollo y las
 * pruebas automatizadas.
 */
export class ServicioNotificacion {
  constructor(bus = eventBus, repos = repositorios) {
    this.bus = bus;
    this.repos = repos;
    this.bandejaSalida = [];   // inspeccionable desde las pruebas
  }

  async enviarCorreo({ para, asunto, cuerpo }) {
    const mensaje = { de: env.smtp.from, para, asunto, cuerpo, enviadoEn: new Date() };
    this.bandejaSalida.push(mensaje);
    logger.info(`[SMTP ${env.smtp.host}:${env.smtp.port}] -> ${para} :: ${asunto}`);
    return mensaje;
  }

  /** Registra los tres observadores del diagrama de componentes. */
  registrarObservadores() {
    this.bus.suscribir(EVENTOS.MATRICULA_EXITOSA, async ({ estudiante, seccion }) => {
      await this.enviarCorreo({
        para: estudiante.correoInstitucional,
        asunto: `Matricula confirmada: ${seccion.curso.codigo}`,
        cuerpo: `Estimado(a) ${estudiante.nombreCompleto}, su matricula en ${seccion.curso.nombre} ` +
                `(seccion ${seccion.numero}) fue registrada correctamente.`,
      });
    });

    this.bus.suscribir(EVENTOS.MATRICULA_EXITOSA, async ({ estudiante, seccion }) => {
      await this.repos.auditoria.registrar({
        usuarioId: estudiante.id, accion: 'MATRICULAR', entidad: 'Matricula',
        detalle: `Seccion ${seccion.id} (${seccion.curso.codigo}-${seccion.numero})`,
      });
    });

    this.bus.suscribir(EVENTOS.MATRICULA_RETIRADA, async ({ estudiante, seccion }) => {
      await this.repos.auditoria.registrar({
        usuarioId: estudiante.id, accion: 'DESMATRICULAR', entidad: 'Matricula',
        detalle: `Seccion ${seccion.id}`,
      });
    });

    this.bus.suscribir(EVENTOS.CUPO_AGOTADO, async ({ seccionId }) => {
      logger.warn(`Cupo agotado en la seccion ${seccionId}`);
    });

    this.bus.suscribir(EVENTOS.NOTA_REGISTRADA, async ({ matricula, docenteId }) => {
      await this.repos.auditoria.registrar({
        usuarioId: docenteId, accion: 'REGISTRAR_NOTA', entidad: 'Matricula',
        detalle: `Matricula ${matricula.id} -> nota ${matricula.notaFinal}`,
      });
    });

    this.bus.suscribir(EVENTOS.PASSWORD_RECUPERACION, async ({ usuario, token }) => {
      await this.enviarCorreo({
        para: usuario.correoInstitucional,
        asunto: 'Recuperacion de contrasena - Universidad del Pacifico',
        cuerpo: `Use el siguiente codigo para restablecer su contrasena: ${token}. ` +
                'El codigo vence en 30 minutos.',
      });
    });

    return this;
  }
}

export const servicioNotificacion = new ServicioNotificacion().registrarObservadores();
