import { z } from 'zod';
import { servicioOferta } from '../../domain/services/ServicioOferta.js';
import { repositorios } from '../../data/repositories/index.js';
import { asyncHandler } from '../middleware/validar.js';
import { ROLES } from '../../data/models/index.js';

const horario = z.object({
  dia: z.enum(['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO']),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFin: z.string().regex(/^\d{2}:\d{2}$/),
});

export const esquemas = {
  curso: z.object({
    codigo: z.string().min(3), nombre: z.string().min(3),
    creditos: z.number().int().min(1).max(10),
    cupoMaximoDefecto: z.number().int().min(1).optional(),
    carreraId: z.number().int(),
    prerrequisitos: z.array(z.number().int()).optional(),
  }),
  cursoParcial: z.object({
    codigo: z.string().min(3).optional(), nombre: z.string().min(3).optional(),
    creditos: z.number().int().min(1).max(10).optional(),
    cupoMaximoDefecto: z.number().int().min(1).optional(),
    carreraId: z.number().int().optional(),
    prerrequisitos: z.array(z.number().int()).optional(),
  }),
  seccion: z.object({
    numero: z.string().min(1), aula: z.string().min(1),
    cursoId: z.number().int(), cuatrimestreId: z.number().int(),
    docenteId: z.number().int().optional(),
    cupoMaximo: z.number().int().min(1).optional(),
    horarios: z.array(horario).min(1),
  }),
  asignarDocente: z.object({ docenteId: z.number().int() }),
};

export const OfertaController = {
  listarCarreras: asyncHandler(async (_req, res) =>
    res.json(await repositorios.carrera.buscarTodos({ order: [['nombre', 'ASC']] }))),

  listarCuatrimestres: asyncHandler(async (_req, res) =>
    res.json(await repositorios.cuatrimestre.listarOrdenados())),

  cuatrimestreActivo: asyncHandler(async (_req, res) =>
    res.json(await repositorios.cuatrimestre.buscarActivo())),

  listarCursos: asyncHandler(async (req, res) =>
    res.json(await servicioOferta.listarCursos(req.query.carreraId ? Number(req.query.carreraId) : undefined))),

  crearCurso: asyncHandler(async (req, res) => res.status(201).json(await servicioOferta.crearCurso(req.body))),
  actualizarCurso: asyncHandler(async (req, res) =>
    res.json(await servicioOferta.actualizarCurso(Number(req.params.id), req.body))),
  eliminarCurso: asyncHandler(async (req, res) =>
    res.json(await servicioOferta.eliminarCurso(Number(req.params.id)))),

  /** Oferta academica. Para un estudiante, cada seccion se anota como matriculable o no. */
  listarOferta: asyncHandler(async (req, res) => {
    const estudiante = req.usuario?.rol === ROLES.ESTUDIANTE ? req.usuario : null;
    res.json(await servicioOferta.listarOferta({
      cuatrimestreId: req.query.cuatrimestreId ? Number(req.query.cuatrimestreId) : undefined,
      estudiante,
    }));
  }),

  crearSeccion: asyncHandler(async (req, res) => res.status(201).json(await servicioOferta.crearSeccion(req.body))),
  asignarDocente: asyncHandler(async (req, res) =>
    res.json(await servicioOferta.asignarDocente(Number(req.params.id), req.body.docenteId))),

  listarInscritos: asyncHandler(async (req, res) =>
    res.json(await servicioOferta.listarInscritos(Number(req.params.id)))),

  misSecciones: asyncHandler(async (req, res) =>
    res.json(await repositorios.seccion.listarPorDocente(req.usuario.id,
      req.query.cuatrimestreId ? Number(req.query.cuatrimestreId) : undefined))),

  listarDocentes: asyncHandler(async (_req, res) => res.json(await repositorios.usuario.listarDocentes())),
};
