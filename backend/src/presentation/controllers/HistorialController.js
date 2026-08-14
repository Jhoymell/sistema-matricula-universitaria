import { servicioHistorial } from '../../domain/services/ServicioHistorial.js';
import { servicioReportes } from '../../domain/services/ServicioReportes.js';
import { asyncHandler } from '../middleware/validar.js';
import { ROLES } from '../../data/models/index.js';
import { NoAutorizadoError } from '../../domain/errors/index.js';

const puedeVer = (solicitante, estudianteId) =>
  solicitante.rol === ROLES.COORDINADOR ||
  solicitante.rol === ROLES.DOCENTE ||
  solicitante.id === estudianteId;

export const HistorialController = {
  miHistorial: asyncHandler(async (req, res) =>
    res.json(await servicioHistorial.obtenerHistorial(req.usuario.id))),

  historialDe: asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!puedeVer(req.usuario, id)) throw new NoAutorizadoError('No puede consultar este historial.');
    res.json(await servicioHistorial.obtenerHistorial(id));
  }),

  /** RF-4.3: descarga del reporte de notas en PDF. */
  reportePDF: asyncHandler(async (req, res) => {
    const id = req.params.id ? Number(req.params.id) : req.usuario.id;
    if (!puedeVer(req.usuario, id)) throw new NoAutorizadoError('No puede generar este reporte.');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="historial-${id}.pdf"`);
    await servicioReportes.generarReporteNotasPDF(id, res);
  }),
};
