# Sistema de Matrícula Universitaria — Universidad del Pacífico

Proyecto final del curso **Análisis y Diseño de Sistemas II** · Universidad Latina de Costa Rica
Temática 3 — Grupo 3

Solución centralizada que automatiza el proceso de matrícula académica, resolviendo los
problemas identificados en el enunciado: choques de horario, cupos agotados, validación de
prerrequisitos, consulta de historial y administración de horarios, cursos, docentes y secciones.

---

## Índice

- [Arquitectura](#arquitectura)
- [Requisitos previos](#requisitos-previos)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Cuentas de demostración](#cuentas-de-demostración)
- [Pruebas](#pruebas)
- [API REST](#api-rest)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Patrones de diseño aplicados](#patrones-de-diseño-aplicados)
- [Control de concurrencia](#control-de-concurrencia)
- [Flujo de trabajo con Git](#flujo-de-trabajo-con-git)

---

## Arquitectura

Arquitectura por capas con separación estricta de responsabilidades:

| Capa | Responsabilidad | Ubicación |
|---|---|---|
| Presentación | Controladores REST, middleware de seguridad, SPA React | `backend/src/presentation/`, `frontend/src/` |
| Lógica de negocio | Servicios de dominio, reglas de validación, eventos | `backend/src/domain/` |
| Acceso a datos | Repositorios, modelos ORM, migraciones | `backend/src/data/`, `backend/migrations/` |

**Stack:** Node.js 22 · Express 4 · Sequelize 6 · PostgreSQL 16 · React 18 · Vite 5 · JWT · Jest

Ninguna capa superior conoce los detalles de implementación de la inferior: los servicios
dependen de interfaces de repositorio y los controladores dependen de interfaces de servicio.

---

## Requisitos previos

- **Node.js 22 LTS** o superior
- **Docker** y **Docker Compose** (para PostgreSQL y Redis)
  *Alternativa: una instancia de PostgreSQL 16 accesible localmente.*

---

## Instalación y ejecución

### 1. Clonar e instalar dependencias

```bash
git clone https://github.com/<usuario>/sistema-matricula.git
cd sistema-matricula

cd backend  && npm install && cd ..
cd frontend && npm install && cd ..
```

### 2. Levantar la base de datos

```bash
docker compose up -d db db_test cache
```

### 3. Configurar las variables de entorno

```bash
cp backend/.env.example backend/.env
```

Editar `backend/.env` y definir al menos:

```ini
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/matricula"
DATABASE_URL_TEST="postgresql://postgres:postgres@localhost:5433/matricula_test"
JWT_SECRET="<generar un secreto aleatorio largo>"
```

> Genere el secreto con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
> **El archivo `.env` nunca se versiona.**

### 4. Aplicar migraciones y cargar datos de demostración

```bash
cd backend
npm run db:migrate
npm run db:seed
```

### 5. Ejecutar

En dos terminales separadas:

```bash
cd backend  && npm run dev     # API en http://localhost:3000/api
cd frontend && npm run dev     # SPA en http://localhost:5173
```

Abrir <http://localhost:5173>.

<details>
<summary>Ejecución como servicio único (opcional, para demostración)</summary>

```bash
cd frontend && npm run build && cd ../backend
SERVIR_ESTATICOS=true npm start        # todo en http://localhost:3000
```

En la topología de producción esta tarea la asume Nginx (ver diagrama de despliegue).
</details>

---

## Cuentas de demostración

Creadas por `npm run db:seed`:

| Rol | Correo | Contraseña |
|---|---|---|
| Estudiante | `jlizano@udp.ac.cr` | `Estudiante123` |
| Estudiante | `ycastillo@udp.ac.cr` | `Estudiante123` |
| Estudiante (sin prerrequisitos) | `amora@udp.ac.cr` | `Estudiante123` |
| Docente | `lrodriguez@udp.ac.cr` | `Docente123` |
| Coordinador | `coordinador@udp.ac.cr` | `Coordinador123` |

**Escenarios preparados para la demostración:**

- `ADS-201` y `RED-110` comparten horario (Lu/Mi 18:00–20:00) → demuestra la detección de choques.
- `BDA-150` tiene **un único cupo** → demuestra el control de concurrencia.
- `amora@udp.ac.cr` no aprobó `PRG-201` → demuestra la validación de prerrequisitos.

---

## Pruebas

```bash
cd backend
npm test                                  # las 57 pruebas
npm test -- tests/unit                    # solo unitarias
npm test -- tests/integration/matricula   # incluye la prueba de concurrencia
```

| Nivel | Archivo | Alcance |
|---|---|---|
| Unitarias (20) | `tests/unit/validadores.test.js` | Reglas de negocio aisladas, sin base de datos |
| Integración (12) | `tests/integration/matricula.test.js` | Servicios + repositorios + PostgreSQL, incluida la concurrencia |
| API (25) | `tests/integration/api.test.js` | Contratos REST, códigos de respuesta y RBAC |

> Las pruebas usan una base de datos independiente (`DATABASE_URL_TEST`) que se
> reconstruye desde cero en cada corrida. **Nunca tocan la base de desarrollo.**

---

## API REST

Todas las rutas cuelgan de `/api`. Salvo `/auth/login`, `/auth/recuperar` y `/salud`,
requieren la cabecera `Authorization: Bearer <token>`.

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/auth/login` | público | Autenticación; devuelve el token JWT |
| `POST` | `/auth/recuperar` | público | Solicita el código de recuperación por correo |
| `POST` | `/auth/restablecer` | público | Restablece la contraseña con el código |
| `GET` | `/auth/perfil` | autenticado | Perfil del usuario en sesión |
| `POST` | `/auth/usuarios` | Coordinador | Crea una cuenta (usa `UsuarioFactory`) |
| `GET` | `/oferta` | autenticado | Oferta del cuatrimestre activo, anotada por reglas |
| `GET` | `/cursos` | autenticado | Catálogo con prerrequisitos |
| `POST` | `/cursos` | Coordinador | Registra un curso |
| `PUT` | `/cursos/:id` | Coordinador | Actualiza un curso |
| `DELETE` | `/cursos/:id` | Coordinador | Elimina un curso sin secciones |
| `POST` | `/secciones` | Coordinador | Abre una sección con horarios |
| `PUT` | `/secciones/:id/docente` | Coordinador | Asigna docente (valida su disponibilidad) |
| `GET` | `/secciones/:id/inscritos` | Docente, Coordinador | Lista de inscritos |
| `GET` | `/mis-secciones` | Docente | Secciones asignadas al docente |
| `POST` | `/matriculas` | Estudiante | **Matricula una sección** |
| `DELETE` | `/matriculas/:id` | Estudiante | Retira un curso y libera el cupo |
| `PUT` | `/matriculas/:id/nota` | Docente | Registra la calificación |
| `GET` | `/historial` | Estudiante | Historial propio con indicadores |
| `GET` | `/mi-reporte.pdf` | Estudiante | Reporte de notas en PDF |
| `GET` | `/reportes/ocupacion` | Coordinador | Ocupación por sección |
| `GET` | `/reportes/rendimiento` | Coordinador | Rendimiento por carrera |
| `GET` | `/reportes/auditoria` | Coordinador | Log de auditoría |

**Formato uniforme de error** (producido por el `GestorExcepciones`):

```json
{ "error": { "codigo": "CHOQUE_HORARIO", "mensaje": "Choque de horario con ADS-201 …" } }
```

Códigos: `NO_AUTENTICADO` (401), `NO_AUTORIZADO` (403), `NO_ENCONTRADO` (404),
`PRERREQUISITO_NO_CUMPLIDO` · `CUPO_AGOTADO` · `CHOQUE_HORARIO` · `PERIODO_CERRADO` ·
`REGLA_NEGOCIO` (409), `DATOS_INVALIDOS` (400).

---

## Estructura del repositorio

```
sistema-matricula/
├── backend/
│   ├── migrations/               # Migraciones SQL versionadas
│   ├── src/
│   │   ├── config/               # Entorno, base de datos, logging
│   │   ├── presentation/         # CAPA 1 — controladores, rutas, middleware
│   │   │   ├── controllers/
│   │   │   ├── middleware/       # autenticacion.js (JWT+RBAC), gestorExcepciones.js
│   │   │   └── routes/
│   │   ├── domain/               # CAPA 2 — lógica de negocio
│   │   │   ├── services/         # ServicioMatricula, ServicioValidacion, …
│   │   │   ├── validation/reglas/# Estrategias de validación (Strategy)
│   │   │   ├── factories/        # UsuarioFactory (Factory)
│   │   │   ├── events/           # EventBus (Observer)
│   │   │   └── errors/           # Jerarquía de excepciones de negocio
│   │   ├── data/                 # CAPA 3 — acceso a datos
│   │   │   ├── models/           # Modelos ORM (= diagrama de clases)
│   │   │   └── repositories/     # Repositorios (Repository)
│   │   └── scripts/              # migrate.js, seed.js
│   └── tests/                    # unit/ e integration/
├── frontend/
│   └── src/
│       ├── pages/                # Una pantalla por caso de uso
│       ├── components/           # Layout, RutaProtegida, Aviso
│       ├── context/              # AuthContext (sesión)
│       └── api/                  # Cliente HTTP único
├── docs/
│   ├── diagramas/                # Los 6 diagramas UML
│   └── capturas/                 # Capturas del sistema en ejecución
├── .github/workflows/ci.yml      # Pipeline de integración continua
└── docker-compose.yml
```

---

## Patrones de diseño aplicados

| Patrón | Problema que resuelve | Dónde verlo |
|---|---|---|
| **Repository** | Desacopla la lógica de negocio del mecanismo de persistencia | `backend/src/data/repositories/` |
| **Strategy** | Reglas académicas intercambiables sin modificar el servicio | `backend/src/domain/validation/reglas/` |
| **Factory** | Centraliza la creación de usuarios por rol y el hash de contraseñas | `backend/src/domain/factories/UsuarioFactory.js` |
| **Observer** | Notifica a varios interesados sin acoplar el emisor | `backend/src/domain/events/EventBus.js` |

**Evidencia del principio abierto/cerrado:** `ValidadorLimiteCreditos` se añadió *después*
del diseño inicial sin modificar ninguna clase existente — solo se creó el archivo y se
registró en la lista de reglas. La prueba
`tests/unit/validadores.test.js › agregarRegla extiende el comportamiento sin modificar la clase (OCP)`
lo verifica automáticamente.

---

## Control de concurrencia

El requerimiento no funcional de **500 usuarios concurrentes** obliga a garantizar que dos
solicitudes simultáneas por el último cupo no produzcan sobresuscripción. La solución
combina tres barreras:

1. **Transacción con bloqueo pesimista de fila** (`SELECT … FOR UPDATE`) sobre la sección,
   en `RepositorioSeccion.bloquearPorId()`. Serializa a los solicitantes en competencia.
2. **Decremento condicional**: `UPDATE … WHERE cupoDisponible > 0` devuelve 0 filas
   afectadas si el cupo se agotó, abortando la transacción.
3. **Invariante en la base de datos**: `CHECK (cupoDisponible >= 0 AND cupoDisponible <= cupoMaximo)`,
   última línea de defensa incluso ante un defecto en la capa de aplicación.

Verificado por la prueba
`tests/integration/matricula.test.js › dos solicitudes simultáneas por el último cupo: solo una prospera`.

---

## Flujo de trabajo con Git

Modelo Gitflow simplificado:

```
main         ← estado estable y desplegable (solo se fusiona desde develop)
└── develop  ← rama de integración
    ├── feature/autenticacion
    ├── feature/oferta-academica
    ├── feature/matricula
    ├── feature/historial
    └── feature/reportes
```

```bash
git checkout develop
git checkout -b feature/mi-modulo
# …trabajo…
git commit -m "feat(matricula): valida el límite de créditos por cuatrimestre"
git push -u origin feature/mi-modulo
# abrir Pull Request hacia develop
```

**Reglas del equipo**

- Toda fusión hacia `develop` pasa por Pull Request con revisión de al menos un compañero.
- El pipeline de CI debe estar en verde antes de fusionar.
- Convención de mensajes: `tipo(alcance): descripción` — `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.
- Cada entrega se etiqueta con versionado semántico: `git tag -a v1.0.0 -m "Entrega final"`.
- Todo cambio de esquema entra como una **nueva** migración numerada; las migraciones ya
  aplicadas nunca se editan.

---

## Equipo

Grupo 3 — Yustin Castillo Castro · Natalia García Murillo · Jhoymell Jesús Lizano Suárez ·
José Francisco Víquez Alfaro · Luis Ernesto Rodríguez Vargas

Profesor: Christopher Seas S. · 2026
