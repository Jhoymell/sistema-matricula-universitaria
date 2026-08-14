import winston from 'winston';
import { env } from './env.js';

/**
 * Componente transversal de registro. Respalda el log de auditoria exigido por
 * el requerimiento funcional RF-5.2 y el diagrama de despliegue (nodo Monitoreo).
 */
export const logger = winston.createLogger({
  level: env.esProduccion ? 'info' : 'debug',
  silent: env.esPrueba,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ level, message, timestamp, stack }) =>
      `${timestamp} [${level.toUpperCase()}] ${stack || message}`)
  ),
  transports: [new winston.transports.Console()],
});
