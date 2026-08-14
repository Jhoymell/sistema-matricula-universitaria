import bcrypt from 'bcryptjs';
import { ROLES } from '../../data/models/index.js';
import { ReglaNegocioError } from '../errors/index.js';

const RONDAS_BCRYPT = 12;

/**
 * Patron Factory.
 *
 * Centraliza la construccion de usuarios segun su rol y aplica las validaciones
 * propias de cada subtipo. Evita que el controlador de registro contenga logica
 * condicional dispersa y garantiza que ningun usuario pueda crearse con una
 * contrasena sin cifrar: el hash bcrypt es responsabilidad exclusiva de la
 * fabrica (requerimiento no funcional de seguridad).
 */
export class UsuarioFactory {
  static async hashearPassword(password) {
    if (!password || password.length < 8) {
      throw new ReglaNegocioError('La contrasena debe tener al menos 8 caracteres.');
    }
    return bcrypt.hash(password, RONDAS_BCRYPT);
  }

  static async crearUsuario(rol, datos) {
    const base = {
      nombreCompleto: datos.nombreCompleto?.trim(),
      correoInstitucional: datos.correoInstitucional?.toLowerCase().trim(),
      passwordHash: await UsuarioFactory.hashearPassword(datos.password),
      rol,
      activo: true,
    };

    if (!base.nombreCompleto) throw new ReglaNegocioError('El nombre completo es obligatorio.');
    if (!base.correoInstitucional?.includes('@')) {
      throw new ReglaNegocioError('El correo institucional no es valido.');
    }

    switch (rol) {
      case ROLES.ESTUDIANTE:
        if (!datos.carne) throw new ReglaNegocioError('El estudiante requiere numero de carne.');
        if (!datos.carreraId) throw new ReglaNegocioError('El estudiante requiere una carrera asignada.');
        return { ...base, carne: datos.carne, carreraId: datos.carreraId, creditosAprobados: datos.creditosAprobados ?? 0 };

      case ROLES.DOCENTE:
        if (!datos.codigoDocente) throw new ReglaNegocioError('El docente requiere codigo institucional.');
        return { ...base, codigoDocente: datos.codigoDocente, especialidad: datos.especialidad ?? null };

      case ROLES.COORDINADOR:
        if (!datos.departamento) throw new ReglaNegocioError('El coordinador requiere un departamento.');
        return { ...base, departamento: datos.departamento };

      default:
        throw new ReglaNegocioError(`Rol no soportado: ${rol}`);
    }
  }
}
