import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { repositorios } from '../../data/repositories/index.js';
import { UsuarioFactory } from '../factories/UsuarioFactory.js';
import { eventBus, EVENTOS } from '../events/EventBus.js';
import { NoAutenticadoError, NoEncontradoError, ReglaNegocioError } from '../errors/index.js';

export class ServicioAuth {
  constructor(repos = repositorios, bus = eventBus) { this.repos = repos; this.bus = bus; }

  firmarToken(usuario) {
    return jwt.sign(
      { sub: usuario.id, rol: usuario.rol, correo: usuario.correoInstitucional },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn },
    );
  }

  async autenticar(correo, password) {
    const usuario = await this.repos.usuario.buscarPorCorreo(correo, { conCredenciales: true });
    // Comparacion incondicional para no filtrar por tiempo si el correo existe.
    const hash = usuario?.passwordHash ?? '$2a$12$invalidoinvalidoinvalidoinvalidoinvalidoinvalidoinvalido';
    const coincide = await bcrypt.compare(password ?? '', hash);

    if (!usuario || !coincide) throw new NoAutenticadoError('Correo o contrasena incorrectos.');
    if (!usuario.activo) throw new NoAutenticadoError('La cuenta se encuentra inactiva.');

    const publico = usuario.toJSON();
    delete publico.passwordHash; delete publico.tokenRecuperacion; delete publico.tokenExpiraEn;
    return { token: this.firmarToken(usuario), usuario: publico };
  }

  async registrar(rol, datos) {
    const existente = await this.repos.usuario.buscarPorCorreo(datos.correoInstitucional ?? '');
    if (existente) throw new ReglaNegocioError('Ya existe un usuario con ese correo institucional.');
    const nuevo = await UsuarioFactory.crearUsuario(rol, datos);
    const creado = await this.repos.usuario.crear(nuevo);
    return this.repos.usuario.buscarPorId(creado.id);
  }

  /** RF-1.3: recuperacion de contrasena vía correo institucional. */
  async solicitarRecuperacion(correo) {
    const usuario = await this.repos.usuario.buscarPorCorreo(correo);
    // Respuesta uniforme: no revela si el correo existe.
    if (!usuario) return { enviado: true };

    const token = crypto.randomBytes(4).toString('hex').toUpperCase();
    await this.repos.usuario.actualizar(usuario.id, {
      tokenRecuperacion: token,
      tokenExpiraEn: new Date(Date.now() + 30 * 60 * 1000),
    });
    await this.bus.publicar(EVENTOS.PASSWORD_RECUPERACION, { usuario, token });
    return { enviado: true };
  }

  async restablecerPassword(token, nuevaPassword) {
    const usuario = await this.repos.usuario.buscarPorTokenRecuperacion(token);
    if (!usuario) throw new NoEncontradoError('El codigo de recuperacion es invalido o ya vencio.');

    await this.repos.usuario.actualizar(usuario.id, {
      passwordHash: await UsuarioFactory.hashearPassword(nuevaPassword),
      tokenRecuperacion: null,
      tokenExpiraEn: null,
    });
    return { restablecida: true };
  }
}

export const servicioAuth = new ServicioAuth();
