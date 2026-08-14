import { RepositorioUsuario } from './RepositorioUsuario.js';
import { RepositorioCurso } from './RepositorioCurso.js';
import { RepositorioSeccion } from './RepositorioSeccion.js';
import { RepositorioMatricula } from './RepositorioMatricula.js';
import { RepositorioCuatrimestre } from './RepositorioCuatrimestre.js';
import { RepositorioAuditoria } from './RepositorioAuditoria.js';
import { RepositorioCarrera } from './RepositorioCarrera.js';

/**
 * Punto unico de resolucion de dependencias de la capa de datos. Los servicios
 * reciben estos objetos por inyeccion, lo que permite sustituirlos por dobles de
 * prueba sin modificar la logica de negocio (inversion de dependencias).
 */
export const repositorios = {
  usuario: new RepositorioUsuario(),
  curso: new RepositorioCurso(),
  seccion: new RepositorioSeccion(),
  matricula: new RepositorioMatricula(),
  cuatrimestre: new RepositorioCuatrimestre(),
  auditoria: new RepositorioAuditoria(),
  carrera: new RepositorioCarrera(),
};

export {
  RepositorioUsuario, RepositorioCurso, RepositorioSeccion, RepositorioMatricula,
  RepositorioCuatrimestre, RepositorioAuditoria, RepositorioCarrera,
};
