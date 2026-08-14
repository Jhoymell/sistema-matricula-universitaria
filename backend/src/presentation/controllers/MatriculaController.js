import { z } from 'zod';
import { servicioMatricula } from '../../domain/services/ServicioMatricula.js';
import { asyncHandler } from '../middleware/validar.js';

export const esquemas = {
  matricular: z.object({ seccionId: z.number().int().positive() }),
  nota: z.object({ nota: z.number().min(0).max(100) }),
};

/**
 * Controlador REST de matricula. Su unica responsabilidad es traducir HTTP a
 * llamadas de servicio y de vuelta: no contiene reglas de negocio ni SQL.
 */
export const MatriculaController = {
  matricular: asyncHandler(async (req, res) => {
    const m = await servicioMatricula.matricular(req.usuario.id, req.body.seccionId);
    res.status(201).json(m);
  }),

  desmatricular: asyncHandler(async (req, res) => {
    const m = await servicioMatricula.desmatricular(req.usuario.id, Number(req.params.id));
    res.json(m);
  }),

  registrarNota: asyncHandler(async (req, res) => {
    const m = await servicioMatricula.registrarNota(req.usuario.id, Number(req.params.id), req.body.nota);
    res.json(m);
  }),
};
