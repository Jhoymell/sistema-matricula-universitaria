import { ErrorDominio } from '../../domain/errors/index.js';
import { logger } from '../../config/logger.js';
import { env } from '../../config/env.js';

/**
 * GestorExcepciones: manejador global de errores.
 *
 * Traduce las excepciones de negocio a respuestas HTTP con codigos y mensajes
 * estandarizados, de modo que ningun controlador necesita implementar su propio
 * manejo de errores. Ver Figura 5 (capa de logica de negocio).
 */
// eslint-disable-next-line no-unused-vars
export function gestorExcepciones(err, req, res, _next) {
  if (err instanceof ErrorDominio) {
    return res.status(err.estado).json({
      error: { codigo: err.codigo, mensaje: err.message },
    });
  }

  if (err?.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      error: { codigo: 'RECURSO_DUPLICADO', mensaje: 'El registro ya existe.' },
    });
  }

  if (err?.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({
      error: { codigo: 'REFERENCIA_INVALIDA', mensaje: 'Referencia a un registro inexistente.' },
    });
  }

  if (err?.issues) {   // errores de esquema Zod
    return res.status(400).json({
      error: {
        codigo: 'DATOS_INVALIDOS',
        mensaje: 'Los datos enviados no son validos.',
        detalles: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
      },
    });
  }

  logger.error(`${req.method} ${req.originalUrl} -> ${err.stack || err.message}`);
  return res.status(500).json({
    error: {
      codigo: 'ERROR_INTERNO',
      mensaje: 'Ocurrio un error inesperado. Contacte al administrador del sistema.',
      ...(env.esProduccion ? {} : { debug: err.message }),
    },
  });
}

export function rutaNoEncontrada(req, res) {
  res.status(404).json({
    error: { codigo: 'RUTA_NO_ENCONTRADA', mensaje: `No existe el recurso ${req.method} ${req.originalUrl}` },
  });
}
