import { sequelize } from '../config/database.js';
import { logger } from '../config/logger.js';
import { UsuarioFactory } from '../domain/factories/UsuarioFactory.js';
import {
  Carrera, Usuario, Curso, Cuatrimestre, Seccion, Horario, Matricula,
  ROLES, ESTADOS_MATRICULA,
} from '../data/models/index.js';

/**
 * Carga de datos de demostracion. Reproduce el escenario del enunciado:
 * varias carreras, cursos con prerrequisitos encadenados, secciones con
 * horarios que se solapan (para poder evidenciar la deteccion de choques) y una
 * seccion con un unico cupo disponible (para demostrar el control de
 * concurrencia).
 */
const hoy = new Date();
const dias = (n) => new Date(hoy.getTime() + n * 24 * 60 * 60 * 1000);

export async function sembrar() {
  logger.info('Cargando datos de demostracion...');

  const [ing, adm] = await Carrera.bulkCreate([
    { codigo: 'ISW', nombre: 'Ingenieria en Sistemas Computacionales', totalCreditos: 160 },
    { codigo: 'ADE', nombre: 'Administracion de Empresas', totalCreditos: 144 },
  ], { returning: true });

  // ------------------------------------------------------------ cuatrimestres
  const anterior = await Cuatrimestre.create({
    codigo: 'II-2026', anio: 2026,
    fechaInicio: dias(-160), fechaFin: dias(-40),
    inicioMatricula: dias(-170), finMatricula: dias(-162), activo: false,
  });
  const activo = await Cuatrimestre.create({
    codigo: 'III-2026', anio: 2026,
    fechaInicio: dias(7), fechaFin: dias(120),
    inicioMatricula: dias(-3), finMatricula: dias(14), activo: true,
  });

  // ------------------------------------------------------------ cursos
  const c = {};
  const defs = [
    ['MAT-101', 'Matematica General', 4, ing.id, []],
    ['PRG-101', 'Programacion I', 4, ing.id, []],
    ['PRG-201', 'Programacion II', 4, ing.id, ['PRG-101']],
    ['BDA-150', 'Bases de Datos', 4, ing.id, ['PRG-201']],
    ['ADS-201', 'Analisis y Diseno de Sistemas II', 4, ing.id, ['PRG-201']],
    ['RED-110', 'Redes de Computadoras', 3, ing.id, ['MAT-101']],
    ['EST-100', 'Estadistica Aplicada', 3, ing.id, ['MAT-101']],
    ['ADM-101', 'Fundamentos de Administracion', 3, adm.id, []],
    ['CON-110', 'Contabilidad I', 4, adm.id, ['ADM-101']],
  ];
  for (const [codigo, nombre, creditos, carreraId] of defs) {
    c[codigo] = await Curso.create({ codigo, nombre, creditos, carreraId, cupoMaximoDefecto: 30 });
  }
  for (const [codigo, , , , prereqs] of defs) {
    if (prereqs.length) await c[codigo].setPrerrequisitos(prereqs.map((p) => c[p].id));
  }

  // ------------------------------------------------------------ usuarios
  const crear = async (rol, datos) => Usuario.create(await UsuarioFactory.crearUsuario(rol, datos));

  const coord = await crear(ROLES.COORDINADOR, {
    nombreCompleto: 'Christopher Seas Salas', correoInstitucional: 'coordinador@udp.ac.cr',
    password: 'Coordinador123', departamento: 'Escuela de Ingenieria',
  });

  const docentes = [];
  for (const [nombre, correo, codigo, esp] of [
    ['Natalia Garcia Murillo', 'ngarcia@udp.ac.cr', 'DOC-001', 'Bases de Datos'],
    ['Jose Francisco Viquez Alfaro', 'jviquez@udp.ac.cr', 'DOC-002', 'Redes y Seguridad'],
    ['Luis Ernesto Rodriguez Vargas', 'lrodriguez@udp.ac.cr', 'DOC-003', 'Ingenieria de Software'],
  ]) {
    docentes.push(await crear(ROLES.DOCENTE, {
      nombreCompleto: nombre, correoInstitucional: correo, password: 'Docente123',
      codigoDocente: codigo, especialidad: esp,
    }));
  }

  const estudiantes = [];
  for (const [nombre, correo, carne, carreraId] of [
    ['Jhoymell Jesus Lizano Suarez', 'jlizano@udp.ac.cr', 'B12345', ing.id],
    ['Yustin Castillo Castro', 'ycastillo@udp.ac.cr', 'B12346', ing.id],
    ['Ana Sofia Mora Jimenez', 'amora@udp.ac.cr', 'B12347', ing.id],
    ['Carlos Vargas Solano', 'cvargas@udp.ac.cr', 'B12348', adm.id],
  ]) {
    estudiantes.push(await crear(ROLES.ESTUDIANTE, {
      nombreCompleto: nombre, correoInstitucional: correo, password: 'Estudiante123',
      carne, carreraId,
    }));
  }

  // ------------------------------------------------------------ secciones del cuatrimestre activo
  const crearSeccion = async (curso, numero, aula, docente, cupo, horarios, cuatri = activo) => {
    const s = await Seccion.create({
      numero, aula, cupoMaximo: cupo, cupoDisponible: cupo,
      cursoId: curso.id, docenteId: docente?.id ?? null, cuatrimestreId: cuatri.id,
    });
    for (const h of horarios) await Horario.create({ ...h, seccionId: s.id });
    return s;
  };

  const sAds = await crearSeccion(c['ADS-201'], '01', 'LAB-3', docentes[2], 30, [
    { dia: 'LUNES', horaInicio: '18:00', horaFin: '20:00' },
    { dia: 'MIERCOLES', horaInicio: '18:00', horaFin: '20:00' },
  ]);
  // Choca deliberadamente con ADS-201: permite demostrar el ValidadorChoqueHorario
  await crearSeccion(c['RED-110'], '01', 'AULA-12', docentes[1], 25, [
    { dia: 'LUNES', horaInicio: '18:00', horaFin: '20:00' },
    { dia: 'MIERCOLES', horaInicio: '18:00', horaFin: '20:00' },
  ]);
  // Un unico cupo: permite demostrar el control de concurrencia
  await crearSeccion(c['BDA-150'], '01', 'LAB-1', docentes[0], 1, [
    { dia: 'MARTES', horaInicio: '16:00', horaFin: '18:00' },
    { dia: 'JUEVES', horaInicio: '16:00', horaFin: '18:00' },
  ]);
  await crearSeccion(c['EST-100'], '01', 'AULA-5', docentes[1], 30, [
    { dia: 'MARTES', horaInicio: '18:00', horaFin: '20:00' },
  ]);
  await crearSeccion(c['PRG-201'], '01', 'LAB-2', docentes[2], 28, [
    { dia: 'VIERNES', horaInicio: '17:00', horaFin: '21:00' },
  ]);
  await crearSeccion(c['ADM-101'], '01', 'AULA-1', docentes[0], 40, [
    { dia: 'SABADO', horaInicio: '08:00', horaFin: '12:00' },
  ]);

  // ------------------------------------------------------------ historial previo
  const sPrgAnterior = await crearSeccion(c['PRG-101'], '01', 'LAB-2', docentes[2], 30,
    [{ dia: 'LUNES', horaInicio: '13:00', horaFin: '17:00' }], anterior);
  const sMatAnterior = await crearSeccion(c['MAT-101'], '01', 'AULA-2', docentes[0], 30,
    [{ dia: 'MARTES', horaInicio: '13:00', horaFin: '17:00' }], anterior);
  const sPrg2Anterior = await crearSeccion(c['PRG-201'], '02', 'LAB-2', docentes[2], 30,
    [{ dia: 'JUEVES', horaInicio: '13:00', horaFin: '17:00' }], anterior);

  const historial = [
    // Jhoymell aprobo PRG-101, MAT-101 y PRG-201 -> puede matricular ADS-201 y BDA-150
    [estudiantes[0], sPrgAnterior, 92, ESTADOS_MATRICULA.APROBADO],
    [estudiantes[0], sMatAnterior, 85, ESTADOS_MATRICULA.APROBADO],
    [estudiantes[0], sPrg2Anterior, 88, ESTADOS_MATRICULA.APROBADO],
    // Yustin aprobo lo mismo
    [estudiantes[1], sPrgAnterior, 78, ESTADOS_MATRICULA.APROBADO],
    [estudiantes[1], sMatAnterior, 81, ESTADOS_MATRICULA.APROBADO],
    [estudiantes[1], sPrg2Anterior, 90, ESTADOS_MATRICULA.APROBADO],
    // Ana solo aprobo PRG-101 -> NO cumple prerrequisitos de ADS-201
    [estudiantes[2], sPrgAnterior, 75, ESTADOS_MATRICULA.APROBADO],
    [estudiantes[2], sMatAnterior, 62, ESTADOS_MATRICULA.REPROBADO],
  ];
  for (const [est, sec, nota, estado] of historial) {
    await Matricula.create({
      estudianteId: est.id, seccionId: sec.id, notaFinal: nota, estado,
      fechaInscripcion: dias(-165),
    });
    await sec.decrement('cupoDisponible');
  }

  for (const est of estudiantes.slice(0, 2)) await est.update({ creditosAprobados: 12 });
  await estudiantes[2].update({ creditosAprobados: 4 });

  logger.info('Datos de demostracion cargados.');
  return { coord, docentes, estudiantes, activo, seccionAds: sAds };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  sembrar()
    .then(() => sequelize.close())
    .catch(async (e) => { logger.error(e.stack || e.message); await sequelize.close(); process.exit(1); });
}
