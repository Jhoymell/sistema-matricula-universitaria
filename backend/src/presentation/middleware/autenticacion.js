import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { repositorios } from '../../data/repositories/index.js';
import { NoAutenticadoError, NoAutorizadoError } from '../../domain/errors/index.js';

/**
 * Componente transversal de seguridad. Verifica el token JWT firmado y adjunta
 * el usuario autenticado a la peticion. Corresponde al componente
 * "Middleware Auth" de la capa de presentacion (Figura 5).
 */
export function autenticar(req, _res, next) {
  const cabecera = req.headers.authorization ?? '';
  const [esquema, token] = cabecera.split(' ');

  if (esquema !== 'Bearer' || !token) {
    return next(new NoAutenticadoError('Se requiere un token de acceso.'));
  }

  jwt.verify(token, env.jwtSecret, async (err, payload) => {
    if (err) {
      const msg = err.name === 'TokenExpiredError'
        ? 'La sesion expiro, vuelva a iniciar sesion.'
        : 'Token de acceso invalido.';
      return next(new NoAutenticadoError(msg));
    }
    const usuario = await repositorios.usuario.buscarPorId(payload.sub);
    if (!usuario || !usuario.activo) return next(new NoAutenticadoError('La cuenta no esta disponible.'));
    req.usuario = usuario;
    return next();
  });
}

/**
 * Control de acceso basado en roles (RBAC).
 *
 * Cada ruta declara explicitamente los roles autorizados. Al centralizarse aqui,
 * la politica de autorizacion no se dispersa por los controladores y puede
 * auditarse leyendo unicamente el archivo de rutas.
 */
export function autorizar(...rolesPermitidos) {
  return (req, _res, next) => {
    if (!req.usuario) return next(new NoAutenticadoError());
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return next(new NoAutorizadoError(
        `El rol ${req.usuario.rol} no tiene permiso para esta operacion.`,
      ));
    }
    return next();
  };
}
