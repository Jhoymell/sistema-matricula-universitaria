import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import rutas from './presentation/routes/index.js';
import rutasDemo from './presentation/routes/demostracion.js';
import { gestorExcepciones, rutaNoEncontrada } from './presentation/middleware/gestorExcepciones.js';
import { env } from './config/env.js';

/**
 * Composicion de la aplicacion Express. Se exporta sin arrancar el servidor para
 * que las pruebas de integracion puedan montarla con supertest sin abrir puertos.
 */
export function crearApp() {
  const app = express();

  // Cabeceras de seguridad (HSTS, X-Frame-Options, CSP basica)
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin.split(','), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.disable('x-powered-by');

  app.use('/api', rutas);

  // Instrumentacion de demostracion: hace observable el funcionamiento interno
  // de la arquitectura desde la interfaz. Nunca se monta en produccion.
  if (!env.esProduccion) app.use('/api/demo', rutasDemo);

  // Despliegue de servicio unico: sirve el build del SPA desde el propio backend.
  // En la topologia de produccion descrita en el diagrama de despliegue esta
  // tarea la asume Nginx; esta opcion existe para entornos de demostracion.
  if (process.env.SERVIR_ESTATICOS === 'true') {
    const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
    if (fs.existsSync(dist)) {
      app.use(express.static(dist));
      app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
    }
  }

  app.use(rutaNoEncontrada);
  app.use(gestorExcepciones);

  return app;
}
