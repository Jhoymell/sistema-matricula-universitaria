import { Router } from 'express';
import { asyncHandler } from '../middleware/validar.js';
import { autenticar } from '../middleware/autenticacion.js';
import { repositorios } from '../../data/repositories/index.js';
import { servicioValidacion } from '../../domain/services/ServicioValidacion.js';
import { servicioNotificacion } from '../../domain/services/ServicioNotificacion.js';
import { UsuarioFactory } from '../../domain/factories/UsuarioFactory.js';
import { eventBus, EVENTOS } from '../../domain/events/EventBus.js';
import { Curso, Seccion, Matricula, ROLES } from '../../data/models/index.js';
import { ErrorDominio } from '../../domain/errors/index.js';

/**
 * INSTRUMENTACION DE DEMOSTRACION — NO FORMA PARTE DEL SISTEMA EN PRODUCCION.
 *
 * Este modulo expone endpoints de solo lectura (y un reinicio de escenario) cuyo
 * unico proposito es hacer observable, desde la interfaz, el funcionamiento
 * interno de la arquitectura: que reglas del patron Strategy se evaluan, cuantos
 * observadores del patron Observer estan suscritos a cada evento, que metodos
 * expone cada repositorio y que validaciones aplica la fabrica de usuarios.
 *
 * Se monta unicamente cuando NODE_ENV distinto de 'production' (ver app.js), de
 * modo que la superficie de ataque del sistema desplegado no se ve afectada.
 */
const router = Router();

const CURSO_DEMO = 'BDA-150';   // sembrado con un unico cupo

async function seccionDemo() {
  const curso = await Curso.findOne({ where: { codigo: CURSO_DEMO } });
  const cuatrimestre = await repositorios.cuatrimestre.buscarActivo();
  if (!curso || !cuatrimestre) return null;
  return repositorios.seccion.buscarUno({ cursoId: curso.id, cuatrimestreId: cuatrimestre.id });
}

// ------------------------------------------------------------------ escenario
router.get('/estado', autenticar, asyncHandler(async (_req, res) => {
  const seccion = await seccionDemo();
  if (!seccion) return res.json({ disponible: false });

  const completa = await repositorios.seccion.buscarCompleta(seccion.id);
  const inscritos = await repositorios.matricula.listarPorSeccion(seccion.id);

  res.json({
    disponible: true,
    seccion: {
      id: completa.id,
      curso: `${completa.curso.codigo} — ${completa.curso.nombre}`,
      numero: completa.numero,
      aula: completa.aula,
      cupoMaximo: completa.cupoMaximo,
      cupoDisponible: completa.cupoDisponible,
    },
    inscritos: inscritos.map((m) => ({
      matriculaId: m.id,
      estudiante: m.estudiante.nombreCompleto,
      carne: m.estudiante.carne,
      estado: m.estado,
      fecha: m.fechaInscripcion,
    })),
  });
}));

/** Devuelve la seccion de demostracion a su estado inicial: 1 cupo, 0 inscritos. */
router.post('/reiniciar', autenticar, asyncHandler(async (_req, res) => {
  const seccion = await seccionDemo();
  if (!seccion) return res.status(404).json({ error: { codigo: 'SIN_ESCENARIO', mensaje: 'Ejecute npm run db:seed.' } });

  await Matricula.destroy({ where: { seccionId: seccion.id } });
  await Seccion.update({ cupoDisponible: 1, cupoMaximo: 1 }, { where: { id: seccion.id } });
  servicioNotificacion.bandejaSalida.length = 0;

  res.json({ reiniciado: true, seccionId: seccion.id, cupoDisponible: 1 });
}));

/** Estudiantes disponibles, para poder elegirlos en el panel sin adivinar ids. */
router.get('/estudiantes', autenticar, asyncHandler(async (_req, res) => {
  const lista = await repositorios.usuario.listarPorRol(ROLES.ESTUDIANTE);
  const salida = [];
  for (const e of lista) {
    const aprobados = await repositorios.matricula.buscarCursosAprobados(e.id);
    salida.push({
      id: e.id, nombre: e.nombreCompleto, carne: e.carne,
      cursosAprobados: aprobados.map((c) => c.codigo),
    });
  }
  res.json(salida);
}));

// ------------------------------------------------------------------ Strategy
router.get('/patrones/strategy', autenticar, asyncHandler(async (_req, res) => {
  res.json({
    patron: 'Strategy',
    interfaz: 'ReglaValidacion — metodo validar(contexto)',
    contexto: 'ServicioValidacion',
    archivo: 'src/domain/validation/reglas/',
    reglas: servicioValidacion.reglas.map((r, i) => ({
      orden: i + 1,
      nombre: r.nombre,
      archivo: `src/domain/validation/reglas/${r.nombre}.js`,
    })),
  });
}));

/**
 * Ejecuta TODAS las reglas (sin detenerse en la primera que falla) y reporta el
 * veredicto individual de cada una. Hace visible que el servicio no conoce la
 * logica de ninguna regla: solo las recorre.
 */
router.post('/patrones/strategy/evaluar', autenticar, asyncHandler(async (req, res) => {
  const { estudianteId, seccionId } = req.body;
  const estudiante = await repositorios.usuario.buscarPorId(estudianteId);
  const seccion = await repositorios.seccion.buscarCompleta(seccionId);
  if (!estudiante || !seccion) {
    return res.status(404).json({ error: { codigo: 'NO_ENCONTRADO', mensaje: 'Estudiante o seccion inexistente.' } });
  }

  const contexto = await servicioValidacion.construirContexto(estudiante, seccion);
  const veredictos = [];

  for (const regla of servicioValidacion.reglas) {
    const inicio = process.hrtime.bigint();
    try {
      await regla.validar(contexto);
      veredictos.push({
        regla: regla.nombre, paso: true, codigo: null, mensaje: 'Cumple',
        micros: Number(process.hrtime.bigint() - inicio) / 1000,
      });
    } catch (e) {
      veredictos.push({
        regla: regla.nombre, paso: false,
        codigo: e.codigo ?? 'ERROR', mensaje: e.message,
        micros: Number(process.hrtime.bigint() - inicio) / 1000,
      });
    }
  }

  res.json({
    estudiante: estudiante.nombreCompleto,
    seccion: `${seccion.curso.codigo}-${seccion.numero}`,
    contexto: {
      cursosAprobados: contexto.cursosAprobados.map((c) => c.codigo),
      seccionesMatriculadas: contexto.seccionesMatriculadas.map((s) => s.curso.codigo),
    },
    veredictos,
    matriculable: veredictos.every((v) => v.paso),
  });
}));

// ------------------------------------------------------------------ Observer
router.get('/patrones/observer', autenticar, asyncHandler(async (_req, res) => {
  const auditoria = await repositorios.auditoria.listarRecientes(8);

  res.json({
    patron: 'Observer',
    sujeto: 'EventBus (src/domain/events/EventBus.js)',
    publicador: 'ServicioMatricula — publica sin conocer a los suscriptores',
    eventos: Object.values(EVENTOS).map((nombre) => ({
      nombre,
      observadores: eventBus.contarObservadores(nombre),
    })),
    bandejaCorreo: servicioNotificacion.bandejaSalida.slice(-6).map((c) => ({
      para: c.para, asunto: c.asunto, enviadoEn: c.enviadoEn,
    })),
    auditoria: auditoria.map((a) => ({
      accion: a.accion, entidad: a.entidad, detalle: a.detalle,
      usuario: a.usuario?.nombreCompleto ?? '—', creadoEn: a.creadoEn,
    })),
  });
}));

// ------------------------------------------------------------------ Repository
router.get('/patrones/repository', autenticar, asyncHandler(async (_req, res) => {
  const propios = (obj) => {
    const clase = Object.getPrototypeOf(obj);
    const base = Object.getPrototypeOf(clase);
    const nombres = (proto) => Object.getOwnPropertyNames(proto)
      .filter((m) => m !== 'constructor' && typeof proto[m] === 'function');
    return { especificos: nombres(clase), heredados: nombres(base) };
  };

  const seccion = await seccionDemo();
  const ejemplo = seccion ? await repositorios.seccion.buscarCompleta(seccion.id) : null;

  res.json({
    patron: 'Repository',
    proposito: 'La capa de negocio depende de estos contratos y desconoce que debajo hay Sequelize sobre PostgreSQL.',
    evidencia: 'Se sustituyo Prisma por Sequelize a mitad del proyecto sin modificar ningun servicio (documento, seccion 26.2).',
    repositorios: Object.entries(repositorios).map(([clave, repo]) => {
      const m = propios(repo);
      return {
        nombre: repo.constructor.name,
        clave,
        modelo: repo.modelo?.name ?? '—',
        metodosEspecificos: m.especificos,
        metodosHeredados: m.heredados,
      };
    }),
    ejemploConsulta: ejemplo ? {
      metodo: 'repositorios.seccion.buscarCompleta(id)',
      resultado: {
        seccion: `${ejemplo.curso.codigo}-${ejemplo.numero}`,
        docente: ejemplo.docente?.nombreCompleto ?? 'sin asignar',
        horarios: (ejemplo.horarios ?? []).map((h) => `${h.dia} ${h.horaInicio}-${h.horaFin}`),
        prerrequisitos: (ejemplo.curso.prerrequisitos ?? []).map((p) => p.codigo),
      },
    } : null,
  });
}));

// ------------------------------------------------------------------ Factory
router.post('/patrones/factory', autenticar, asyncHandler(async (req, res) => {
  const { rol, datos } = req.body;
  const salida = { patron: 'Factory', rolSolicitado: rol };

  try {
    const construido = await UsuarioFactory.crearUsuario(rol, datos ?? {});
    salida.creado = true;
    salida.objeto = {
      ...construido,
      passwordHash: `${construido.passwordHash.slice(0, 29)}…  (bcrypt, coste 12)`,
    };
    salida.nota = 'El objeto NO se persistio: esta demostracion solo muestra que produce la fabrica.';
  } catch (e) {
    salida.creado = false;
    salida.error = { codigo: e instanceof ErrorDominio ? e.codigo : 'ERROR', mensaje: e.message };
    salida.nota = 'La fabrica rechazo la construccion: cada rol exige sus propios datos obligatorios.';
  }

  salida.camposPorRol = {
    [ROLES.ESTUDIANTE]: ['carne', 'carreraId'],
    [ROLES.DOCENTE]: ['codigoDocente', 'especialidad (opcional)'],
    [ROLES.COORDINADOR]: ['departamento'],
  };
  res.json(salida);
}));

// ------------------------------------------------------------------ concurrencia
/** Datos del escenario para que el cliente dispare las dos peticiones simultaneas. */
router.get('/concurrencia/preparar', autenticar, asyncHandler(async (_req, res) => {
  const seccion = await seccionDemo();
  res.json({
    seccionId: seccion?.id ?? null,
    competidores: [
      { correo: 'jlizano@udp.ac.cr', password: 'Estudiante123', etiqueta: 'Estudiante A' },
      { correo: 'ycastillo@udp.ac.cr', password: 'Estudiante123', etiqueta: 'Estudiante B' },
    ],
    explicacion: 'El navegador obtendra un token por cada estudiante y disparara ambas ' +
      'peticiones POST /api/matriculas con Promise.all, sin espera entre ellas.',
  });
}));

export default router;
