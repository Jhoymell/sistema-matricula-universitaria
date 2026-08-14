/** Valida el cuerpo de la peticion contra un esquema Zod antes de llegar al controlador. */
export const validarCuerpo = (esquema) => (req, _res, next) => {
  const r = esquema.safeParse(req.body);
  if (!r.success) return next(r.error);
  req.body = r.data;
  return next();
};

/** Envuelve controladores async para que sus rechazos lleguen al gestor global. */
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
