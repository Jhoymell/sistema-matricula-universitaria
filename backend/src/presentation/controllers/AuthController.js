import { z } from 'zod';
import { servicioAuth } from '../../domain/services/ServicioAuth.js';
import { asyncHandler } from '../middleware/validar.js';

export const esquemas = {
  login: z.object({
    correoInstitucional: z.string().email('Debe ser un correo valido'),
    password: z.string().min(1, 'La contrasena es obligatoria'),
  }),
  registro: z.object({
    rol: z.enum(['ESTUDIANTE', 'DOCENTE', 'COORDINADOR']),
    nombreCompleto: z.string().min(3),
    correoInstitucional: z.string().email(),
    password: z.string().min(8, 'Minimo 8 caracteres'),
    carne: z.string().optional(),
    carreraId: z.number().int().optional(),
    codigoDocente: z.string().optional(),
    especialidad: z.string().optional(),
    departamento: z.string().optional(),
  }),
  solicitar: z.object({ correoInstitucional: z.string().email() }),
  restablecer: z.object({ token: z.string().min(4), password: z.string().min(8) }),
};

export const AuthController = {
  login: asyncHandler(async (req, res) => {
    const { correoInstitucional, password } = req.body;
    res.json(await servicioAuth.autenticar(correoInstitucional, password));
  }),

  registrar: asyncHandler(async (req, res) => {
    const { rol, ...datos } = req.body;
    res.status(201).json(await servicioAuth.registrar(rol, datos));
  }),

  perfil: asyncHandler(async (req, res) => {
    res.json(await servicioAuth.repos.usuario.buscarConCarrera(req.usuario.id));
  }),

  solicitarRecuperacion: asyncHandler(async (req, res) => {
    await servicioAuth.solicitarRecuperacion(req.body.correoInstitucional);
    res.json({ mensaje: 'Si el correo esta registrado, recibira un codigo de recuperacion.' });
  }),

  restablecerPassword: asyncHandler(async (req, res) => {
    await servicioAuth.restablecerPassword(req.body.token, req.body.password);
    res.json({ mensaje: 'Contrasena restablecida correctamente.' });
  }),
};
