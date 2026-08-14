import { describe, test, expect } from '@jest/globals';
import { ValidadorPrerrequisitos } from '../../src/domain/validation/reglas/ValidadorPrerrequisitos.js';
import { ValidadorChoqueHorario, seSolapan } from '../../src/domain/validation/reglas/ValidadorChoqueHorario.js';
import { ValidadorCupo } from '../../src/domain/validation/reglas/ValidadorCupo.js';
import { ValidadorLimiteCreditos, LIMITE_CREDITOS_CUATRIMESTRE } from '../../src/domain/validation/reglas/ValidadorLimiteCreditos.js';
import { ValidadorMatriculaDuplicada } from '../../src/domain/validation/reglas/ValidadorMatriculaDuplicada.js';
import { ServicioValidacion } from '../../src/domain/services/ServicioValidacion.js';
import { ReglaValidacion } from '../../src/domain/validation/reglas/ReglaValidacion.js';

/**
 * PRUEBAS UNITARIAS (nivel 1 del plan de pruebas).
 * Validan las reglas de negocio de forma completamente aislada: no tocan base de
 * datos ni red, por lo que se ejecutan en milisegundos y pueden correr en cada
 * commit del pipeline de integracion continua.
 */

const curso = (codigo, creditos = 4, prerrequisitos = []) => ({ id: codigo, codigo, nombre: codigo, creditos, prerrequisitos });
const seccion = (c, horarios = [], cupoDisponible = 10) => ({
  id: `S-${c.codigo}`, numero: '01', cursoId: c.id, curso: c, horarios, cupoDisponible, cuatrimestreId: 1,
});
const h = (dia, horaInicio, horaFin) => ({ dia, horaInicio, horaFin });

describe('ValidadorPrerrequisitos', () => {
  const prg101 = curso('PRG-101');
  const ads = curso('ADS-201', 4, [prg101]);

  test('permite la matricula cuando el prerrequisito esta aprobado', async () => {
    await expect(new ValidadorPrerrequisitos().validar({
      seccion: seccion(ads), cursosAprobados: [prg101],
    })).resolves.toBeUndefined();
  });

  test('rechaza e indica cual prerrequisito falta', async () => {
    await expect(new ValidadorPrerrequisitos().validar({
      seccion: seccion(ads), cursosAprobados: [],
    })).rejects.toMatchObject({ codigo: 'PRERREQUISITO_NO_CUMPLIDO' });
  });

  test('un curso sin prerrequisitos siempre pasa', async () => {
    await expect(new ValidadorPrerrequisitos().validar({
      seccion: seccion(prg101), cursosAprobados: [],
    })).resolves.toBeUndefined();
  });
});

describe('Deteccion de solapamiento horario', () => {
  test.each([
    [h('LUNES', '18:00', '20:00'), h('LUNES', '19:00', '21:00'), true,  'solapamiento parcial'],
    [h('LUNES', '18:00', '20:00'), h('LUNES', '18:00', '20:00'), true,  'bloques identicos'],
    [h('LUNES', '18:00', '22:00'), h('LUNES', '19:00', '20:00'), true,  'contenido dentro del otro'],
    [h('LUNES', '18:00', '20:00'), h('LUNES', '20:00', '22:00'), false, 'contiguos, sin solapar'],
    [h('LUNES', '18:00', '20:00'), h('MARTES', '18:00', '20:00'), false, 'distinto dia'],
    [h('LUNES', '08:00', '10:00'), h('LUNES', '14:00', '16:00'), false, 'disjuntos'],
  ])('%s vs %s -> %s (%s)', (a, b, esperado) => {
    expect(seSolapan(a, b)).toBe(esperado);
    expect(seSolapan(b, a)).toBe(esperado);   // la relacion es simetrica
  });
});

describe('ValidadorChoqueHorario', () => {
  const ads = seccion(curso('ADS-201'), [h('LUNES', '18:00', '20:00'), h('MIERCOLES', '18:00', '20:00')]);
  const red = seccion(curso('RED-110'), [h('LUNES', '18:00', '20:00')]);
  const est = seccion(curso('EST-100'), [h('MARTES', '18:00', '20:00')]);

  test('rechaza cuando choca con una seccion ya matriculada', async () => {
    await expect(new ValidadorChoqueHorario().validar({
      seccion: red, seccionesMatriculadas: [ads],
    })).rejects.toMatchObject({ codigo: 'CHOQUE_HORARIO' });
  });

  test('permite cuando los horarios son compatibles', async () => {
    await expect(new ValidadorChoqueHorario().validar({
      seccion: est, seccionesMatriculadas: [ads],
    })).resolves.toBeUndefined();
  });

  test('no se compara consigo misma', async () => {
    await expect(new ValidadorChoqueHorario().validar({
      seccion: ads, seccionesMatriculadas: [ads],
    })).resolves.toBeUndefined();
  });
});

describe('ValidadorCupo', () => {
  test('rechaza cuando no quedan cupos', async () => {
    await expect(new ValidadorCupo().validar({ seccion: seccion(curso('BDA-150'), [], 0) }))
      .rejects.toMatchObject({ codigo: 'CUPO_AGOTADO' });
  });

  test('acepta con al menos un cupo', async () => {
    await expect(new ValidadorCupo().validar({ seccion: seccion(curso('BDA-150'), [], 1) }))
      .resolves.toBeUndefined();
  });
});

describe('ValidadorMatriculaDuplicada', () => {
  test('rechaza matricular dos secciones del mismo curso', async () => {
    const c = curso('ADS-201');
    await expect(new ValidadorMatriculaDuplicada().validar({
      seccion: { ...seccion(c), id: 'S2', numero: '02' },
      seccionesMatriculadas: [seccion(c)],
    })).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });
  });
});

describe('ValidadorLimiteCreditos', () => {
  test(`rechaza al superar ${LIMITE_CREDITOS_CUATRIMESTRE} creditos`, async () => {
    const matriculadas = [seccion(curso('A', 8)), seccion(curso('B', 8))];  // 16 creditos
    await expect(new ValidadorLimiteCreditos().validar({
      seccion: seccion(curso('C', 4)), seccionesMatriculadas: matriculadas,
    })).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });
  });

  test('acepta justo en el limite', async () => {
    const matriculadas = [seccion(curso('A', 8)), seccion(curso('B', 6))];  // 14 creditos
    await expect(new ValidadorLimiteCreditos().validar({
      seccion: seccion(curso('C', 4)), seccionesMatriculadas: matriculadas,
    })).resolves.toBeUndefined();
  });
});

describe('ServicioValidacion (contexto del patron Strategy)', () => {
  test('ejecuta las reglas en cadena y se detiene en la primera que falla', async () => {
    const ejecutadas = [];
    class ReglaOk extends ReglaValidacion {
      constructor(n) { super(); this.n = n; }
      get nombre() { return this.n; }
      async validar() { ejecutadas.push(this.n); }
    }
    class ReglaFalla extends ReglaValidacion {
      get nombre() { return 'Falla'; }
      async validar() { ejecutadas.push('Falla'); const e = new Error('no pasa'); e.codigo = 'X'; throw e; }
    }
    const s = new ServicioValidacion([new ReglaOk('R1'), new ReglaFalla(), new ReglaOk('R3')], {});
    s.construirContexto = async () => ({});

    await expect(s.validar({}, {})).rejects.toThrow('no pasa');
    expect(ejecutadas).toEqual(['R1', 'Falla']);   // R3 nunca se ejecuta
  });

  test('agregarRegla extiende el comportamiento sin modificar la clase (OCP)', async () => {
    const s = new ServicioValidacion([], {});
    s.construirContexto = async () => ({});
    class ReglaNueva extends ReglaValidacion { async validar() { throw Object.assign(new Error('regla nueva'), { codigo: 'N' }); } }

    await expect(s.validar({}, {})).resolves.toMatchObject({ valido: true });
    s.agregarRegla(new ReglaNueva());
    await expect(s.validar({}, {})).rejects.toThrow('regla nueva');
  });

  test('evaluarTodas acumula todos los motivos en lugar de detenerse', async () => {
    class R extends ReglaValidacion {
      constructor(m) { super(); this.m = m; }
      async validar() { throw Object.assign(new Error(this.m), { codigo: 'C' }); }
    }
    const s = new ServicioValidacion([new R('m1'), new R('m2')], {});
    s.construirContexto = async () => ({});
    const r = await s.evaluarTodas({}, {});
    expect(r.valido).toBe(false);
    expect(r.motivos).toHaveLength(2);
  });
});
