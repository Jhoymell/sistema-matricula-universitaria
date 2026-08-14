import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/database.js';

/**
 * Modelos de persistencia. Corresponden uno a uno con las clases del diagrama
 * de clases (Figura 2). La herencia Usuario -> Estudiante / Docente /
 * CoordinadorAcademico se implementa como tabla unica con discriminador `rol`
 * (single table inheritance), estrategia adecuada porque los subtipos comparten
 * la mayoria de sus atributos y siempre se consultan de forma polimorfica.
 */

export const ROLES = { ESTUDIANTE: 'ESTUDIANTE', DOCENTE: 'DOCENTE', COORDINADOR: 'COORDINADOR' };
export const ESTADOS_MATRICULA = {
  MATRICULADO: 'MATRICULADO', RETIRADO: 'RETIRADO',
  APROBADO: 'APROBADO', REPROBADO: 'REPROBADO',
};
export const DIAS = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];

export const Carrera = sequelize.define('Carrera', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  codigo: { type: DataTypes.STRING(10), allowNull: false, unique: true },
  nombre: { type: DataTypes.STRING(120), allowNull: false },
  totalCreditos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, { tableName: 'carrera', timestamps: false });

export const Usuario = sequelize.define('Usuario', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombreCompleto: { type: DataTypes.STRING(150), allowNull: false },
  correoInstitucional: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING(120), allowNull: false },
  rol: { type: DataTypes.ENUM(...Object.values(ROLES)), allowNull: false },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  // atributos del subtipo Estudiante
  carne: { type: DataTypes.STRING(20), unique: true },
  creditosAprobados: { type: DataTypes.INTEGER, defaultValue: 0 },
  carreraId: { type: DataTypes.INTEGER },
  // atributos del subtipo Docente
  codigoDocente: { type: DataTypes.STRING(20), unique: true },
  especialidad: { type: DataTypes.STRING(120) },
  // atributos del subtipo CoordinadorAcademico
  departamento: { type: DataTypes.STRING(120) },
  // recuperacion de contrasena
  tokenRecuperacion: { type: DataTypes.STRING(120) },
  tokenExpiraEn: { type: DataTypes.DATE },
}, {
  tableName: 'usuario',
  timestamps: true,
  defaultScope: { attributes: { exclude: ['passwordHash', 'tokenRecuperacion', 'tokenExpiraEn'] } },
  scopes: { conCredenciales: { attributes: { include: ['passwordHash', 'tokenRecuperacion', 'tokenExpiraEn'] } } },
});

export const Curso = sequelize.define('Curso', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  codigo: { type: DataTypes.STRING(15), allowNull: false, unique: true },
  nombre: { type: DataTypes.STRING(150), allowNull: false },
  creditos: { type: DataTypes.INTEGER, allowNull: false },
  cupoMaximoDefecto: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
  carreraId: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'curso', timestamps: false });

export const Cuatrimestre = sequelize.define('Cuatrimestre', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  codigo: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  anio: { type: DataTypes.INTEGER, allowNull: false },
  fechaInicio: { type: DataTypes.DATEONLY, allowNull: false },
  fechaFin: { type: DataTypes.DATEONLY, allowNull: false },
  inicioMatricula: { type: DataTypes.DATE, allowNull: false },
  finMatricula: { type: DataTypes.DATE, allowNull: false },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, { tableName: 'cuatrimestre', timestamps: false });

export const Seccion = sequelize.define('Seccion', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  numero: { type: DataTypes.STRING(10), allowNull: false },
  aula: { type: DataTypes.STRING(30), allowNull: false },
  cupoMaximo: { type: DataTypes.INTEGER, allowNull: false },
  cupoDisponible: { type: DataTypes.INTEGER, allowNull: false },
  cursoId: { type: DataTypes.INTEGER, allowNull: false },
  docenteId: { type: DataTypes.INTEGER },
  cuatrimestreId: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'seccion',
  timestamps: false,
  indexes: [{ unique: true, fields: ['cursoId', 'numero', 'cuatrimestreId'] }],
});

export const Horario = sequelize.define('Horario', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  dia: { type: DataTypes.ENUM(...DIAS), allowNull: false },
  horaInicio: { type: DataTypes.STRING(5), allowNull: false },  // 'HH:mm'
  horaFin: { type: DataTypes.STRING(5), allowNull: false },
  seccionId: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'horario', timestamps: false });

export const Matricula = sequelize.define('Matricula', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  estudianteId: { type: DataTypes.INTEGER, allowNull: false },
  seccionId: { type: DataTypes.INTEGER, allowNull: false },
  fechaInscripcion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  estado: {
    type: DataTypes.ENUM(...Object.values(ESTADOS_MATRICULA)),
    allowNull: false, defaultValue: ESTADOS_MATRICULA.MATRICULADO,
  },
  notaFinal: { type: DataTypes.FLOAT },
}, {
  tableName: 'matricula',
  timestamps: false,
  indexes: [{ unique: true, fields: ['estudianteId', 'seccionId'] }],
});

export const Auditoria = sequelize.define('Auditoria', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuarioId: { type: DataTypes.INTEGER },
  accion: { type: DataTypes.STRING(60), allowNull: false },
  entidad: { type: DataTypes.STRING(60), allowNull: false },
  detalle: { type: DataTypes.TEXT },
  creadoEn: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, { tableName: 'auditoria', timestamps: false });

// Autoasociacion de prerrequisitos (0..* -- 0..*) del diagrama de clases
export const Prerrequisito = sequelize.define('Prerrequisito', {
  cursoId: { type: DataTypes.INTEGER, primaryKey: true },
  prerrequisitoId: { type: DataTypes.INTEGER, primaryKey: true },
}, { tableName: 'prerrequisito', timestamps: false });

// ------------------------------------------------------------------ asociaciones
Carrera.hasMany(Usuario, { foreignKey: 'carreraId', as: 'estudiantes' });
Usuario.belongsTo(Carrera, { foreignKey: 'carreraId', as: 'carrera' });

Carrera.hasMany(Curso, { foreignKey: 'carreraId', as: 'cursos' });
Curso.belongsTo(Carrera, { foreignKey: 'carreraId', as: 'carrera' });

Curso.belongsToMany(Curso, {
  through: Prerrequisito, as: 'prerrequisitos',
  foreignKey: 'cursoId', otherKey: 'prerrequisitoId',
});

Curso.hasMany(Seccion, { foreignKey: 'cursoId', as: 'secciones' });
Seccion.belongsTo(Curso, { foreignKey: 'cursoId', as: 'curso' });

Usuario.hasMany(Seccion, { foreignKey: 'docenteId', as: 'seccionesImpartidas' });
Seccion.belongsTo(Usuario, { foreignKey: 'docenteId', as: 'docente' });

Cuatrimestre.hasMany(Seccion, { foreignKey: 'cuatrimestreId', as: 'secciones' });
Seccion.belongsTo(Cuatrimestre, { foreignKey: 'cuatrimestreId', as: 'cuatrimestre' });

Seccion.hasMany(Horario, { foreignKey: 'seccionId', as: 'horarios', onDelete: 'CASCADE' });
Horario.belongsTo(Seccion, { foreignKey: 'seccionId', as: 'seccion' });

Usuario.hasMany(Matricula, { foreignKey: 'estudianteId', as: 'matriculas' });
Matricula.belongsTo(Usuario, { foreignKey: 'estudianteId', as: 'estudiante' });

Seccion.hasMany(Matricula, { foreignKey: 'seccionId', as: 'matriculas' });
Matricula.belongsTo(Seccion, { foreignKey: 'seccionId', as: 'seccion' });

Usuario.hasMany(Auditoria, { foreignKey: 'usuarioId', as: 'auditorias' });
Auditoria.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

export const modelos = {
  Carrera, Usuario, Curso, Cuatrimestre, Seccion, Horario, Matricula, Auditoria, Prerrequisito,
};
