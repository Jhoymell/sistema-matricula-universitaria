import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import { prepararBase, cerrarBase } from '../helpers/db.js';
import { servicioMatricula } from '../../src/domain/services/ServicioMatricula.js';
import { servicioNotificacion } from '../../src/domain/services/ServicioNotificacion.js';
import { repositorios } from '../../src/data/repositories/index.js';
import { Seccion, Curso, ESTADOS_MATRICULA } from '../../src/data/models/index.js';

/**
 * PRUEBAS DE INTEGRACION (nivel 2 del plan de pruebas).
 * Verifican la colaboracion real entre servicios, repositorios y PostgreSQL,
 * incluyendo el comportamiento transaccional frente a accesos concurrentes.
 */

let datos;
const buscarSeccionPorCodigo = async (codigo, numero = '01') => {
  const curso = await Curso.findOne({ where: { codigo } });
  return Seccion.findOne({ where: { cursoId: curso.id, numero, cuatrimestreId: datos.activo.id } });
};

beforeAll(async () => { datos = await prepararBase(); });
afterAll(async () => { await cerrarBase(); });

describe('Caso de prueba 1 - Matricula exitosa', () => {
  test('un estudiante con prerrequisitos aprobados y cupo disponible logra inscribirse', async () => {
    const estudiante = datos.estudiantes[0];              // Jhoymell: aprobo PRG-201
    const seccion = await buscarSeccionPorCodigo('ADS-201');
    const cupoAntes = seccion.cupoDisponible;

    const matricula = await servicioMatricula.matricular(estudiante.id, seccion.id);

    expect(matricula.estado).toBe(ESTADOS_MATRICULA.MATRICULADO);
    expect(matricula.seccion.curso.codigo).toBe('ADS-201');

    await seccion.reload();
    expect(seccion.cupoDisponible).toBe(cupoAntes - 1);   // el contador se decrementa exactamente una vez
  });

  test('el patron Observer dispara la notificacion por correo y el registro de auditoria', async () => {
    const correos = servicioNotificacion.bandejaSalida.filter((c) => c.asunto.includes('ADS-201'));
    expect(correos.length).toBeGreaterThanOrEqual(1);
    expect(correos[0].para).toBe(datos.estudiantes[0].correoInstitucional);

    const auditoria = await repositorios.auditoria.listarRecientes(20);
    expect(auditoria.some((a) => a.accion === 'MATRICULAR')).toBe(true);
  });
});

describe('Caso de prueba 2 - Choque de horario', () => {
  test('rechaza la matricula e indica con cual curso se superpone', async () => {
    const estudiante = datos.estudiantes[0];              // ya tiene ADS-201 (Lu/Mi 18-20)
    const red = await buscarSeccionPorCodigo('RED-110');  // tambien Lu/Mi 18-20

    await expect(servicioMatricula.matricular(estudiante.id, red.id))
      .rejects.toMatchObject({ codigo: 'CHOQUE_HORARIO', estado: 409 });

    await red.reload();
    expect(red.cupoDisponible).toBe(25);                  // no se consumio ningun cupo
  });
});

describe('Caso de prueba 3 - Prerrequisito no cumplido', () => {
  test('impide matricular cuando el estudiante no aprobo el prerrequisito', async () => {
    const ana = datos.estudiantes[2];                     // solo aprobo PRG-101
    const ads = await buscarSeccionPorCodigo('ADS-201');  // requiere PRG-201

    await expect(servicioMatricula.matricular(ana.id, ads.id))
      .rejects.toMatchObject({ codigo: 'PRERREQUISITO_NO_CUMPLIDO', estado: 409 });
  });
});

describe('Caso de prueba 4 - Cupo agotado bajo concurrencia', () => {
  test('dos solicitudes simultaneas por el ultimo cupo: solo una prospera', async () => {
    const bda = await buscarSeccionPorCodigo('BDA-150');  // cupoMaximo = 1
    expect(bda.cupoDisponible).toBe(1);

    const [a, b] = [datos.estudiantes[0], datos.estudiantes[1]];

    // Ambas promesas se lanzan sin await intermedio: compiten por la misma fila.
    const resultados = await Promise.allSettled([
      servicioMatricula.matricular(a.id, bda.id),
      servicioMatricula.matricular(b.id, bda.id),
    ]);

    const exitosas = resultados.filter((r) => r.status === 'fulfilled');
    const fallidas = resultados.filter((r) => r.status === 'rejected');

    expect(exitosas).toHaveLength(1);
    expect(fallidas).toHaveLength(1);
    expect(fallidas[0].reason.codigo).toBe('CUPO_AGOTADO');

    await bda.reload();
    expect(bda.cupoDisponible).toBe(0);                   // nunca queda negativo

    const inscritos = await repositorios.matricula.listarPorSeccion(bda.id);
    expect(inscritos).toHaveLength(1);                    // no hay sobresuscripcion
  });

  test('la invariante de base de datos impide un cupo negativo aunque falle la aplicacion', async () => {
    const bda = await buscarSeccionPorCodigo('BDA-150');
    await expect(bda.update({ cupoDisponible: -1 })).rejects.toThrow();
  });
});

describe('Caso de prueba 5 - Desmatricula y liberacion de cupo', () => {
  test('retirar un curso libera el cupo y deja el registro en el historial', async () => {
    const est = datos.estudiantes[1];
    const seccion = await buscarSeccionPorCodigo('EST-100');

    const m = await servicioMatricula.matricular(est.id, seccion.id);
    await seccion.reload();
    const cupoConMatricula = seccion.cupoDisponible;

    const retirada = await servicioMatricula.desmatricular(est.id, m.id);
    expect(retirada.estado).toBe(ESTADOS_MATRICULA.RETIRADO);

    await seccion.reload();
    expect(seccion.cupoDisponible).toBe(cupoConMatricula + 1);

    const historial = await repositorios.matricula.buscarHistorial(est.id);
    expect(historial.some((h) => h.id === m.id)).toBe(true);   // el historial se preserva
  });

  test('un estudiante no puede retirar la matricula de otro', async () => {
    const seccion = await buscarSeccionPorCodigo('ADM-101');
    const m = await servicioMatricula.matricular(datos.estudiantes[3].id, seccion.id);

    await expect(servicioMatricula.desmatricular(datos.estudiantes[0].id, m.id))
      .rejects.toMatchObject({ codigo: 'NO_AUTORIZADO', estado: 403 });
  });
});

describe('Caso de prueba 6 - Registro de calificaciones e historial', () => {
  test('solo el docente asignado puede calificar', async () => {
    const ads = await buscarSeccionPorCodigo('ADS-201');
    const [inscrito] = await repositorios.matricula.listarPorSeccion(ads.id);
    const otroDocente = datos.docentes.find((d) => d.id !== ads.docenteId);

    await expect(servicioMatricula.registrarNota(otroDocente.id, inscrito.id, 90))
      .rejects.toMatchObject({ codigo: 'NO_AUTORIZADO' });
  });

  test('la nota actualiza el estado academico y los creditos aprobados', async () => {
    const ads = await buscarSeccionPorCodigo('ADS-201');
    const [inscrito] = await repositorios.matricula.listarPorSeccion(ads.id);

    const antes = await repositorios.usuario.buscarPorId(inscrito.estudianteId);
    const actualizada = await servicioMatricula.registrarNota(ads.docenteId, inscrito.id, 88);

    expect(actualizada.notaFinal).toBe(88);
    expect(actualizada.estado).toBe(ESTADOS_MATRICULA.APROBADO);

    const despues = await repositorios.usuario.buscarPorId(inscrito.estudianteId);
    expect(despues.creditosAprobados).toBe(antes.creditosAprobados + 4);
  });

  test('rechaza notas fuera del rango 0-100', async () => {
    const ads = await buscarSeccionPorCodigo('ADS-201');
    const [inscrito] = await repositorios.matricula.listarPorSeccion(ads.id);
    await expect(servicioMatricula.registrarNota(ads.docenteId, inscrito.id, 150))
      .rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });
  });
});

describe('Caso de prueba 7 - Periodo de matricula', () => {
  test('rechaza la matricula cuando el periodo esta cerrado', async () => {
    await repositorios.cuatrimestre.actualizar(datos.activo.id, {
      finMatricula: new Date(Date.now() - 24 * 60 * 60 * 1000),
    });

    const seccion = await buscarSeccionPorCodigo('PRG-201');
    await expect(servicioMatricula.matricular(datos.estudiantes[2].id, seccion.id))
      .rejects.toMatchObject({ codigo: 'PERIODO_CERRADO', estado: 409 });

    await repositorios.cuatrimestre.actualizar(datos.activo.id, {
      finMatricula: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });
  });
});
