import { servicioReportes } from '../../domain/services/ServicioReportes.js';
import { asyncHandler } from '../middleware/validar.js';

export const ReportesController = {
  ocupacion: asyncHandler(async (req, res) =>
    res.json(await servicioReportes.reporteOcupacion(
      req.query.cuatrimestreId ? Number(req.query.cuatrimestreId) : undefined))),

  rendimiento: asyncHandler(async (_req, res) =>
    res.json(await servicioReportes.reporteRendimientoPorCarrera())),

  auditoria: asyncHandler(async (req, res) =>
    res.json(await servicioReportes.reporteAuditoria(Number(req.query.limite ?? 100)))),
};
