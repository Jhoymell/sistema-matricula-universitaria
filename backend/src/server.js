import { crearApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { probarConexion } from './config/database.js';
import './domain/services/ServicioNotificacion.js';   // registra los observadores

async function iniciar() {
  try {
    await probarConexion();
    const app = crearApp();
    app.listen(env.puerto, () => {
      logger.info(`API del Sistema de Matricula escuchando en http://localhost:${env.puerto}/api`);
      logger.info(`Entorno: ${env.nodeEnv}`);
    });
  } catch (e) {
    logger.error(`No fue posible iniciar el servidor: ${e.message}`);
    process.exit(1);
  }
}

iniciar();
