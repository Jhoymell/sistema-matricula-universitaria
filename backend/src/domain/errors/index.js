/**
 * Jerarquia de excepciones de negocio. El GestorExcepciones (middleware global)
 * las traduce a respuestas HTTP normalizadas, evitando que cada controlador
 * implemente su propio manejo de errores.
 */
export class ErrorDominio extends Error {
  constructor(mensaje, estado = 400, codigo = 'ERROR_DOMINIO') {
    super(mensaje);
    this.name = new.target.name;
    this.estado = estado;
    this.codigo = codigo;
  }
}

export class NoAutenticadoError extends ErrorDominio {
  constructor(m = 'Credenciales invalidas') { super(m, 401, 'NO_AUTENTICADO'); }
}
export class NoAutorizadoError extends ErrorDominio {
  constructor(m = 'No cuenta con permisos para esta operacion') { super(m, 403, 'NO_AUTORIZADO'); }
}
export class NoEncontradoError extends ErrorDominio {
  constructor(m = 'Recurso no encontrado') { super(m, 404, 'NO_ENCONTRADO'); }
}
export class PrerrequisitoNoCumplidoError extends ErrorDominio {
  constructor(m) { super(m, 409, 'PRERREQUISITO_NO_CUMPLIDO'); }
}
export class CupoAgotadoError extends ErrorDominio {
  constructor(m = 'La seccion no tiene cupos disponibles') { super(m, 409, 'CUPO_AGOTADO'); }
}
export class ChoqueHorarioError extends ErrorDominio {
  constructor(m) { super(m, 409, 'CHOQUE_HORARIO'); }
}
export class PeriodoCerradoError extends ErrorDominio {
  constructor(m = 'No existe un periodo de matricula activo') { super(m, 409, 'PERIODO_CERRADO'); }
}
export class ReglaNegocioError extends ErrorDominio {
  constructor(m) { super(m, 409, 'REGLA_NEGOCIO'); }
}
