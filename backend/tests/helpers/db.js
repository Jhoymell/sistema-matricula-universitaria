import { migrar } from '../../src/scripts/migrate.js';
import { sembrar } from '../../src/scripts/seed.js';
import { sequelize } from '../../src/config/database.js';

/** Reconstruye la base de pruebas desde cero y carga el escenario de demostracion. */
export async function prepararBase() {
  await migrar({ reset: true });
  return sembrar();
}

export async function cerrarBase() {
  await sequelize.close();
}
