const BASE = '/api';

/**
 * Cliente HTTP unico de la aplicacion. Centraliza el envio del token JWT y la
 * normalizacion de los errores que devuelve el GestorExcepciones del backend,
 * de modo que ninguna pantalla necesita conocer el formato del error.
 */
class ErrorApi extends Error {
  constructor(mensaje, codigo, estado, detalles) {
    super(mensaje);
    this.codigo = codigo; this.estado = estado; this.detalles = detalles;
  }
}

const token = () => localStorage.getItem('token');

async function peticion(ruta, { metodo = 'GET', cuerpo, ...resto } = {}) {
  const cabeceras = { 'Content-Type': 'application/json' };
  if (token()) cabeceras.Authorization = `Bearer ${token()}`;

  const r = await fetch(`${BASE}${ruta}`, {
    method: metodo,
    headers: cabeceras,
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    ...resto,
  });

  if (r.status === 204) return null;

  const tipo = r.headers.get('content-type') ?? '';
  if (!tipo.includes('application/json')) {
    if (!r.ok) throw new ErrorApi('Error de comunicacion con el servidor', 'RED', r.status);
    return r.blob();
  }

  const datos = await r.json();
  if (!r.ok) {
    const e = datos.error ?? {};
    if (r.status === 401 && token()) { localStorage.removeItem('token'); localStorage.removeItem('usuario'); }
    throw new ErrorApi(e.mensaje ?? 'Error inesperado', e.codigo ?? 'ERROR', r.status, e.detalles);
  }
  return datos;
}

export const api = {
  login: (correoInstitucional, password) =>
    peticion('/auth/login', { metodo: 'POST', cuerpo: { correoInstitucional, password } }),
  perfil: () => peticion('/auth/perfil'),
  recuperar: (correoInstitucional) =>
    peticion('/auth/recuperar', { metodo: 'POST', cuerpo: { correoInstitucional } }),
  restablecer: (token, password) =>
    peticion('/auth/restablecer', { metodo: 'POST', cuerpo: { token, password } }),
  crearUsuario: (datos) => peticion('/auth/usuarios', { metodo: 'POST', cuerpo: datos }),

  carreras: () => peticion('/carreras'),
  docentes: () => peticion('/docentes'),
  cuatrimestres: () => peticion('/cuatrimestres'),
  cuatrimestreActivo: () => peticion('/cuatrimestres/activo'),

  oferta: (cuatrimestreId) => peticion(`/oferta${cuatrimestreId ? `?cuatrimestreId=${cuatrimestreId}` : ''}`),
  cursos: () => peticion('/cursos'),
  crearCurso: (datos) => peticion('/cursos', { metodo: 'POST', cuerpo: datos }),
  actualizarCurso: (id, datos) => peticion(`/cursos/${id}`, { metodo: 'PUT', cuerpo: datos }),
  eliminarCurso: (id) => peticion(`/cursos/${id}`, { metodo: 'DELETE' }),
  crearSeccion: (datos) => peticion('/secciones', { metodo: 'POST', cuerpo: datos }),
  asignarDocente: (id, docenteId) =>
    peticion(`/secciones/${id}/docente`, { metodo: 'PUT', cuerpo: { docenteId } }),

  matricular: (seccionId) => peticion('/matriculas', { metodo: 'POST', cuerpo: { seccionId } }),
  desmatricular: (id) => peticion(`/matriculas/${id}`, { metodo: 'DELETE' }),
  registrarNota: (id, nota) => peticion(`/matriculas/${id}/nota`, { metodo: 'PUT', cuerpo: { nota } }),

  historial: () => peticion('/historial'),
  historialDe: (id) => peticion(`/historial/${id}`),
  misSecciones: () => peticion('/mis-secciones'),
  inscritos: (seccionId) => peticion(`/secciones/${seccionId}/inscritos`),

  reporteOcupacion: () => peticion('/reportes/ocupacion'),
  reporteRendimiento: () => peticion('/reportes/rendimiento'),
  auditoria: () => peticion('/reportes/auditoria'),

  // ---------------------------------------------------------- panel de demostración
  demoEstado: () => peticion('/demo/estado'),
  demoReiniciar: () => peticion('/demo/reiniciar', { metodo: 'POST' }),
  demoPreparar: () => peticion('/demo/concurrencia/preparar'),
  demoEstudiantes: () => peticion('/demo/estudiantes'),
  demoStrategy: () => peticion('/demo/patrones/strategy'),
  demoEvaluarReglas: (estudianteId, seccionId) =>
    peticion('/demo/patrones/strategy/evaluar', { metodo: 'POST', cuerpo: { estudianteId, seccionId } }),
  demoObserver: () => peticion('/demo/patrones/observer'),
  demoRepository: () => peticion('/demo/patrones/repository'),
  demoFactory: (rol, datos) => peticion('/demo/patrones/factory', { metodo: 'POST', cuerpo: { rol, datos } }),

  /**
   * Dispara DOS peticiones HTTP reales y simultáneas de matrícula, una por cada
   * estudiante, sobre la misma sección. Es el corazón de la demostración de
   * concurrencia: no se simula nada, compiten dos solicitudes independientes.
   */
  demoConcurrencia: async (seccionId, competidores) => {
    // 1. Un token por cada estudiante (secuencial: aún no es la parte concurrente)
    const sesiones = [];
    for (const c of competidores) {
      const r = await peticion('/auth/login', {
        metodo: 'POST', cuerpo: { correoInstitucional: c.correo, password: c.password },
      });
      sesiones.push({ ...c, token: r.token, nombre: r.usuario.nombreCompleto });
    }

    // 2. Las dos peticiones salen SIN await intermedio: compiten por la misma fila
    const t0 = performance.now();
    const disparar = async (s) => {
      const inicio = performance.now();
      const resp = await fetch(`${BASE}/matriculas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
        body: JSON.stringify({ seccionId }),
      });
      const cuerpo = await resp.json();
      return {
        etiqueta: s.etiqueta, estudiante: s.nombre,
        estado: resp.status, ok: resp.ok, cuerpo,
        enviadoEnMs: Number((inicio - t0).toFixed(1)),
        respondidoEnMs: Number((performance.now() - t0).toFixed(1)),
      };
    };

    return Promise.all(sesiones.map(disparar));
  },

  descargarReporte: async () => {
    const r = await fetch(`${BASE}/mi-reporte.pdf`, { headers: { Authorization: `Bearer ${token()}` } });
    if (!r.ok) throw new ErrorApi('No fue posible generar el reporte', 'PDF', r.status);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = url; a.download = 'historial-academico.pdf'; a.click();
    URL.revokeObjectURL(url);
  },
};

export { ErrorApi };
