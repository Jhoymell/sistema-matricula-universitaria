import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import { autenticar, autorizar } from '../middleware/autenticacion.js';
import { validarCuerpo } from '../middleware/validar.js';
import { ROLES } from '../../data/models/index.js';

import { AuthController, esquemas as eAuth } from '../controllers/AuthController.js';
import { MatriculaController, esquemas as eMat } from '../controllers/MatriculaController.js';
import { OfertaController, esquemas as eOf } from '../controllers/OfertaController.js';
import { HistorialController } from '../controllers/HistorialController.js';
import { ReportesController } from '../controllers/ReportesController.js';

const router = Router();

const limitadorLogin = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10,
  message: { error: { codigo: 'DEMASIADOS_INTENTOS', mensaje: 'Demasiados intentos. Espere 15 minutos.' } },
  standardHeaders: true, legacyHeaders: false,
});

// --------------------------------------------------------------- salud
router.get('/salud', (_req, res) => res.json({ estado: 'ok', hora: new Date().toISOString() }));

// --------------------------------------------------------------- autenticacion (RF-1)
router.post('/auth/login', limitadorLogin, validarCuerpo(eAuth.login), AuthController.login);
router.post('/auth/recuperar', limitadorLogin, validarCuerpo(eAuth.solicitar), AuthController.solicitarRecuperacion);
router.post('/auth/restablecer', validarCuerpo(eAuth.restablecer), AuthController.restablecerPassword);
router.get('/auth/perfil', autenticar, AuthController.perfil);
router.post('/auth/usuarios', autenticar, autorizar(ROLES.COORDINADOR),
  validarCuerpo(eAuth.registro), AuthController.registrar);

// --------------------------------------------------------------- oferta academica (RF-2)
router.get('/carreras', autenticar, OfertaController.listarCarreras);
router.get('/cuatrimestres', autenticar, OfertaController.listarCuatrimestres);
router.get('/cuatrimestres/activo', autenticar, OfertaController.cuatrimestreActivo);
router.get('/cursos', autenticar, OfertaController.listarCursos);
router.get('/oferta', autenticar, OfertaController.listarOferta);
router.get('/docentes', autenticar, autorizar(ROLES.COORDINADOR), OfertaController.listarDocentes);

router.post('/cursos', autenticar, autorizar(ROLES.COORDINADOR), validarCuerpo(eOf.curso), OfertaController.crearCurso);
router.put('/cursos/:id', autenticar, autorizar(ROLES.COORDINADOR), validarCuerpo(eOf.cursoParcial), OfertaController.actualizarCurso);
router.delete('/cursos/:id', autenticar, autorizar(ROLES.COORDINADOR), OfertaController.eliminarCurso);

router.post('/secciones', autenticar, autorizar(ROLES.COORDINADOR), validarCuerpo(eOf.seccion), OfertaController.crearSeccion);
router.put('/secciones/:id/docente', autenticar, autorizar(ROLES.COORDINADOR),
  validarCuerpo(eOf.asignarDocente), OfertaController.asignarDocente);
router.get('/secciones/:id/inscritos', autenticar, autorizar(ROLES.DOCENTE, ROLES.COORDINADOR),
  OfertaController.listarInscritos);
router.get('/mis-secciones', autenticar, autorizar(ROLES.DOCENTE), OfertaController.misSecciones);

// --------------------------------------------------------------- matricula (RF-3)
router.post('/matriculas', autenticar, autorizar(ROLES.ESTUDIANTE),
  validarCuerpo(eMat.matricular), MatriculaController.matricular);
router.delete('/matriculas/:id', autenticar, autorizar(ROLES.ESTUDIANTE), MatriculaController.desmatricular);
router.put('/matriculas/:id/nota', autenticar, autorizar(ROLES.DOCENTE),
  validarCuerpo(eMat.nota), MatriculaController.registrarNota);

// --------------------------------------------------------------- historial (RF-4)
router.get('/historial', autenticar, autorizar(ROLES.ESTUDIANTE), HistorialController.miHistorial);
router.get('/historial/:id', autenticar, HistorialController.historialDe);
router.get('/historial/:id/reporte.pdf', autenticar, HistorialController.reportePDF);
router.get('/mi-reporte.pdf', autenticar, autorizar(ROLES.ESTUDIANTE), HistorialController.reportePDF);

// --------------------------------------------------------------- reportes (RF-5)
router.get('/reportes/ocupacion', autenticar, autorizar(ROLES.COORDINADOR), ReportesController.ocupacion);
router.get('/reportes/rendimiento', autenticar, autorizar(ROLES.COORDINADOR), ReportesController.rendimiento);
router.get('/reportes/auditoria', autenticar, autorizar(ROLES.COORDINADOR), ReportesController.auditoria);

export default router;
