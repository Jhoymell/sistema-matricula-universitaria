-- =====================================================================
-- Migracion 001 - Esquema inicial del Sistema de Matricula Universitaria
-- Corresponde al diagrama de clases (Figura 2) del documento del proyecto.
-- =====================================================================

CREATE TYPE rol_usuario      AS ENUM ('ESTUDIANTE', 'DOCENTE', 'COORDINADOR');
CREATE TYPE estado_matricula AS ENUM ('MATRICULADO', 'RETIRADO', 'APROBADO', 'REPROBADO');
CREATE TYPE dia_semana       AS ENUM ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO');

CREATE TABLE carrera (
    id              SERIAL PRIMARY KEY,
    codigo          VARCHAR(10)  NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    "totalCreditos" INTEGER      NOT NULL DEFAULT 0
);

CREATE TABLE usuario (
    id                    SERIAL PRIMARY KEY,
    "nombreCompleto"      VARCHAR(150) NOT NULL,
    "correoInstitucional" VARCHAR(150) NOT NULL UNIQUE,
    "passwordHash"        VARCHAR(120) NOT NULL,
    rol                   rol_usuario  NOT NULL,
    activo                BOOLEAN      NOT NULL DEFAULT TRUE,
    -- subtipo Estudiante
    carne                 VARCHAR(20)  UNIQUE,
    "creditosAprobados"   INTEGER      DEFAULT 0,
    "carreraId"           INTEGER      REFERENCES carrera(id),
    -- subtipo Docente
    "codigoDocente"       VARCHAR(20)  UNIQUE,
    especialidad          VARCHAR(120),
    -- subtipo CoordinadorAcademico
    departamento          VARCHAR(120),
    -- recuperacion de contrasena
    "tokenRecuperacion"   VARCHAR(120),
    "tokenExpiraEn"       TIMESTAMPTZ,
    "createdAt"           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    "updatedAt"           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_usuario_rol ON usuario(rol);

CREATE TABLE curso (
    id                  SERIAL PRIMARY KEY,
    codigo              VARCHAR(15)  NOT NULL UNIQUE,
    nombre              VARCHAR(150) NOT NULL,
    creditos            INTEGER      NOT NULL,
    "cupoMaximoDefecto" INTEGER      NOT NULL DEFAULT 30,
    "carreraId"         INTEGER      NOT NULL REFERENCES carrera(id)
);

-- Autoasociacion de prerrequisitos (0..* -- 0..*)
CREATE TABLE prerrequisito (
    "cursoId"         INTEGER NOT NULL REFERENCES curso(id) ON DELETE CASCADE,
    "prerrequisitoId" INTEGER NOT NULL REFERENCES curso(id) ON DELETE CASCADE,
    PRIMARY KEY ("cursoId", "prerrequisitoId"),
    CONSTRAINT chk_no_autoprerrequisito CHECK ("cursoId" <> "prerrequisitoId")
);

CREATE TABLE cuatrimestre (
    id                SERIAL PRIMARY KEY,
    codigo            VARCHAR(20) NOT NULL UNIQUE,
    anio              INTEGER     NOT NULL,
    "fechaInicio"     DATE        NOT NULL,
    "fechaFin"        DATE        NOT NULL,
    "inicioMatricula" TIMESTAMPTZ NOT NULL,
    "finMatricula"    TIMESTAMPTZ NOT NULL,
    activo            BOOLEAN     NOT NULL DEFAULT FALSE
);
-- A lo sumo un cuatrimestre activo a la vez
CREATE UNIQUE INDEX idx_cuatrimestre_activo ON cuatrimestre(activo) WHERE activo = TRUE;

CREATE TABLE seccion (
    id               SERIAL PRIMARY KEY,
    numero           VARCHAR(10) NOT NULL,
    aula             VARCHAR(30) NOT NULL,
    "cupoMaximo"     INTEGER     NOT NULL,
    "cupoDisponible" INTEGER     NOT NULL,
    "cursoId"        INTEGER     NOT NULL REFERENCES curso(id),
    "docenteId"      INTEGER     REFERENCES usuario(id),
    "cuatrimestreId" INTEGER     NOT NULL REFERENCES cuatrimestre(id),
    UNIQUE ("cursoId", numero, "cuatrimestreId"),
    -- Invariante de negocio: el contador de cupos nunca puede volverse negativo
    -- ni superar el maximo. Es la ultima linea de defensa contra la
    -- sobresuscripcion, incluso frente a un defecto en la capa de aplicacion.
    CONSTRAINT chk_cupo_valido CHECK ("cupoDisponible" >= 0 AND "cupoDisponible" <= "cupoMaximo")
);

CREATE TABLE horario (
    id           SERIAL PRIMARY KEY,
    dia          dia_semana  NOT NULL,
    "horaInicio" VARCHAR(5)  NOT NULL,
    "horaFin"    VARCHAR(5)  NOT NULL,
    "seccionId"  INTEGER     NOT NULL REFERENCES seccion(id) ON DELETE CASCADE,
    CONSTRAINT chk_rango_horario CHECK ("horaInicio" < "horaFin")
);

CREATE TABLE matricula (
    id                 SERIAL PRIMARY KEY,
    "estudianteId"     INTEGER          NOT NULL REFERENCES usuario(id),
    "seccionId"        INTEGER          NOT NULL REFERENCES seccion(id),
    "fechaInscripcion" TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    estado             estado_matricula NOT NULL DEFAULT 'MATRICULADO',
    "notaFinal"        REAL,
    UNIQUE ("estudianteId", "seccionId"),
    CONSTRAINT chk_nota CHECK ("notaFinal" IS NULL OR ("notaFinal" >= 0 AND "notaFinal" <= 100))
);
CREATE INDEX idx_matricula_estudiante ON matricula("estudianteId");
CREATE INDEX idx_matricula_seccion    ON matricula("seccionId");

CREATE TABLE auditoria (
    id          SERIAL PRIMARY KEY,
    "usuarioId" INTEGER     REFERENCES usuario(id),
    accion      VARCHAR(60) NOT NULL,
    entidad     VARCHAR(60) NOT NULL,
    detalle     TEXT,
    "creadoEn"  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_auditoria_fecha ON auditoria("creadoEn" DESC);
