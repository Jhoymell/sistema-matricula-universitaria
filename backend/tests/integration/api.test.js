import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { prepararBase, cerrarBase } from '../helpers/db.js';
import { crearApp } from '../../src/app.js';
import '../../src/domain/services/ServicioNotificacion.js';
import { Curso, Seccion } from '../../src/data/models/index.js';

/**
 * PRUEBAS DE API (nivel 3 del plan de pruebas).
 * Validan los contratos REST: codigos de respuesta, formato de los mensajes de
 * error y cumplimiento de las reglas de autorizacion por rol (RBAC).
 */

const app = crearApp();
let datos, tokenEstudiante, tokenDocente, tokenCoordinador;

const login = async (correo, password) => {
  const r = await request(app).post('/api/auth/login').send({ correoInstitucional: correo, password });
  return r.body.token;
};

beforeAll(async () => {
  datos = await prepararBase();
  tokenEstudiante = await login('jlizano@udp.ac.cr', 'Estudiante123');
  tokenDocente = await login('lrodriguez@udp.ac.cr', 'Docente123');
  tokenCoordinador = await login('coordinador@udp.ac.cr', 'Coordinador123');
});
afterAll(async () => { await cerrarBase(); });

describe('Autenticacion (RF-1)', () => {
  test('login exitoso devuelve token y perfil sin la contrasena', async () => {
    const r = await request(app).post('/api/auth/login')
      .send({ correoInstitucional: 'jlizano@udp.ac.cr', password: 'Estudiante123' });

    expect(r.status).toBe(200);
    expect(r.body.token).toEqual(expect.any(String));
    expect(r.body.usuario.rol).toBe('ESTUDIANTE');
    expect(r.body.usuario.passwordHash).toBeUndefined();
  });

  test('credenciales incorrectas devuelven 401 con mensaje generico', async () => {
    const r = await request(app).post('/api/auth/login')
      .send({ correoInstitucional: 'jlizano@udp.ac.cr', password: 'claveIncorrecta' });

    expect(r.status).toBe(401);
    expect(r.body.error.codigo).toBe('NO_AUTENTICADO');
    expect(r.body.error.mensaje).not.toMatch(/existe|usuario/i);   // no revela si el correo existe
  });

  test('un cuerpo invalido devuelve 400 con el detalle del campo', async () => {
    const r = await request(app).post('/api/auth/login').send({ correoInstitucional: 'no-es-correo' });
    expect(r.status).toBe(400);
    expect(r.body.error.codigo).toBe('DATOS_INVALIDOS');
    expect(r.body.error.detalles.length).toBeGreaterThan(0);
  });

  test('una ruta protegida sin token devuelve 401', async () => {
    const r = await request(app).get('/api/auth/perfil');
    expect(r.status).toBe(401);
  });

  test('un token manipulado devuelve 401', async () => {
    const r = await request(app).get('/api/auth/perfil').set('Authorization', 'Bearer abc.def.ghi');
    expect(r.status).toBe(401);
  });

  test('la recuperacion de contrasena responde igual exista o no el correo', async () => {
    const a = await request(app).post('/api/auth/recuperar').send({ correoInstitucional: 'jlizano@udp.ac.cr' });
    const b = await request(app).post('/api/auth/recuperar').send({ correoInstitucional: 'nadie@udp.ac.cr' });
    expect(a.status).toBe(200);
    expect(b.body).toEqual(a.body);
  });
});

describe('Control de acceso basado en roles (RBAC)', () => {
  test('un estudiante NO puede acceder a los reportes institucionales', async () => {
    const r = await request(app).get('/api/reportes/ocupacion')
      .set('Authorization', `Bearer ${tokenEstudiante}`);
    expect(r.status).toBe(403);
    expect(r.body.error.codigo).toBe('NO_AUTORIZADO');
  });

  test('un estudiante NO puede crear cursos', async () => {
    const r = await request(app).post('/api/cursos')
      .set('Authorization', `Bearer ${tokenEstudiante}`)
      .send({ codigo: 'HACK-1', nombre: 'Curso no autorizado', creditos: 3, carreraId: 1 });
    expect(r.status).toBe(403);
  });

  test('un docente NO puede matricular cursos', async () => {
    const r = await request(app).post('/api/matriculas')
      .set('Authorization', `Bearer ${tokenDocente}`).send({ seccionId: 1 });
    expect(r.status).toBe(403);
  });

  test('el coordinador SI puede consultar los reportes', async () => {
    const r = await request(app).get('/api/reportes/ocupacion')
      .set('Authorization', `Bearer ${tokenCoordinador}`);
    expect(r.status).toBe(200);
    expect(r.body.resumen).toBeDefined();
  });
});

describe('Oferta academica (RF-2)', () => {
  test('devuelve la oferta del cuatrimestre activo anotada para el estudiante', async () => {
    const r = await request(app).get('/api/oferta').set('Authorization', `Bearer ${tokenEstudiante}`);

    expect(r.status).toBe(200);
    expect(r.body.cuatrimestre.codigo).toBe('III-2026');
    expect(r.body.secciones.length).toBeGreaterThan(0);
    expect(r.body.secciones[0]).toHaveProperty('matriculable');
    expect(r.body.secciones[0]).toHaveProperty('motivos');
  });

  test('el coordinador crea un curso con prerrequisitos', async () => {
    const base = await Curso.findOne({ where: { codigo: 'BDA-150' } });
    const r = await request(app).post('/api/cursos')
      .set('Authorization', `Bearer ${tokenCoordinador}`)
      .send({ codigo: 'BDA-250', nombre: 'Bases de Datos Avanzadas', creditos: 4,
              carreraId: base.carreraId, prerrequisitos: [base.id] });

    expect(r.status).toBe(201);
    expect(r.body.prerrequisitos[0].codigo).toBe('BDA-150');
  });

  test('rechaza abrir una seccion cuando el aula ya esta ocupada a esa hora', async () => {
    const curso = await Curso.findOne({ where: { codigo: 'EST-100' } });
    const r = await request(app).post('/api/secciones')
      .set('Authorization', `Bearer ${tokenCoordinador}`)
      .send({ numero: '99', aula: 'LAB-3', cursoId: curso.id, cuatrimestreId: datos.activo.id,
              horarios: [{ dia: 'LUNES', horaInicio: '18:00', horaFin: '20:00' }] });

    expect(r.status).toBe(409);
    expect(r.body.error.mensaje).toMatch(/aula/i);
  });
});

describe('Matricula (RF-3)', () => {
  test('POST /api/matriculas devuelve 201 y el detalle de la inscripcion', async () => {
    const curso = await Curso.findOne({ where: { codigo: 'ADS-201' } });
    const seccion = await Seccion.findOne({ where: { cursoId: curso.id, cuatrimestreId: datos.activo.id } });

    const r = await request(app).post('/api/matriculas')
      .set('Authorization', `Bearer ${tokenEstudiante}`).send({ seccionId: seccion.id });

    expect(r.status).toBe(201);
    expect(r.body.estado).toBe('MATRICULADO');
    expect(r.body.seccion.curso.codigo).toBe('ADS-201');
  });

  test('un choque de horario devuelve 409 con codigo CHOQUE_HORARIO', async () => {
    const curso = await Curso.findOne({ where: { codigo: 'RED-110' } });
    const seccion = await Seccion.findOne({ where: { cursoId: curso.id, cuatrimestreId: datos.activo.id } });

    const r = await request(app).post('/api/matriculas')
      .set('Authorization', `Bearer ${tokenEstudiante}`).send({ seccionId: seccion.id });

    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('CHOQUE_HORARIO');
    expect(r.body.error.mensaje).toMatch(/ADS-201/);
  });

  test('una seccion inexistente devuelve 404', async () => {
    const r = await request(app).post('/api/matriculas')
      .set('Authorization', `Bearer ${tokenEstudiante}`).send({ seccionId: 999999 });
    expect(r.status).toBe(404);
  });
});

describe('Historial academico y reportes (RF-4, RF-5)', () => {
  test('el estudiante consulta su historial con promedio y creditos', async () => {
    const r = await request(app).get('/api/historial').set('Authorization', `Bearer ${tokenEstudiante}`);

    expect(r.status).toBe(200);
    expect(r.body).toHaveProperty('promedio');
    expect(r.body).toHaveProperty('creditosAprobados');
    expect(r.body).toHaveProperty('estadoAcademico');
    expect(Object.keys(r.body.porCuatrimestre).length).toBeGreaterThan(0);
  });

  test('un estudiante no puede ver el historial de otro', async () => {
    const otro = datos.estudiantes[1].id;
    const r = await request(app).get(`/api/historial/${otro}`)
      .set('Authorization', `Bearer ${tokenEstudiante}`);
    expect(r.status).toBe(403);
  });

  test('genera el reporte de notas en PDF', async () => {
    const r = await request(app).get('/api/mi-reporte.pdf')
      .set('Authorization', `Bearer ${tokenEstudiante}`).buffer().parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('application/pdf');
    expect(r.body.subarray(0, 4).toString()).toBe('%PDF');   // firma de archivo PDF valido
  });

  test('el docente consulta los inscritos de su seccion', async () => {
    const r = await request(app).get('/api/mis-secciones').set('Authorization', `Bearer ${tokenDocente}`);
    expect(r.status).toBe(200);
    expect(r.body.length).toBeGreaterThan(0);

    const inscritos = await request(app).get(`/api/secciones/${r.body[0].id}/inscritos`)
      .set('Authorization', `Bearer ${tokenDocente}`);
    expect(inscritos.status).toBe(200);
    expect(inscritos.body).toHaveProperty('inscritos');
  });

  test('el reporte de ocupacion incluye porcentajes por seccion', async () => {
    const r = await request(app).get('/api/reportes/ocupacion')
      .set('Authorization', `Bearer ${tokenCoordinador}`);

    expect(r.status).toBe(200);
    expect(r.body.filas[0]).toHaveProperty('porcentajeOcupacion');
    expect(r.body.resumen.ocupacionGlobal).toEqual(expect.any(Number));
  });

  test('el log de auditoria registra las operaciones sensibles', async () => {
    const r = await request(app).get('/api/reportes/auditoria')
      .set('Authorization', `Bearer ${tokenCoordinador}`);
    expect(r.status).toBe(200);
    expect(r.body.some((a) => a.accion === 'MATRICULAR')).toBe(true);
  });
});

describe('Contratos generales de la API', () => {
  test('una ruta inexistente devuelve 404 con el formato de error estandar', async () => {
    const r = await request(app).get('/api/no-existe');
    expect(r.status).toBe(404);
    expect(r.body.error).toMatchObject({ codigo: 'RUTA_NO_ENCONTRADA' });
  });

  test('el endpoint de salud responde sin autenticacion', async () => {
    const r = await request(app).get('/api/salud');
    expect(r.status).toBe(200);
    expect(r.body.estado).toBe('ok');
  });

  test('helmet agrega las cabeceras de seguridad', async () => {
    const r = await request(app).get('/api/salud');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});
