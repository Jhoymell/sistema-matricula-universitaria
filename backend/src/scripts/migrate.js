import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sequelize } from '../config/database.js';
import { logger } from '../config/logger.js';

/**
 * Ejecutor de migraciones versionadas.
 *
 * Implementa la politica de administracion de configuracion descrita en el
 * documento: cada cambio de esquema vive en un archivo SQL numerado, se aplica
 * una sola vez y queda registrado en la tabla schema_migrations, de modo que
 * cualquier entorno (desarrollo, pruebas, produccion) puede reconstruirse de
 * forma reproducible y auditable.
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, '../../migrations');

async function asegurarTablaControl() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    VARCHAR(100) PRIMARY KEY,
      aplicada_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`);
}

async function reiniciar() {
  logger.warn('Reiniciando el esquema publico (se pierden todos los datos)');
  await sequelize.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

export async function migrar({ reset = false } = {}) {
  if (reset) await reiniciar();
  await asegurarTablaControl();

  const [aplicadas] = await sequelize.query('SELECT version FROM schema_migrations');
  const yaAplicadas = new Set(aplicadas.map((r) => r.version));

  const archivos = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
  let ejecutadas = 0;

  for (const archivo of archivos) {
    if (yaAplicadas.has(archivo)) { logger.info(`= ${archivo} (ya aplicada)`); continue; }
    const sql = fs.readFileSync(path.join(DIR, archivo), 'utf8');
    await sequelize.transaction(async (tx) => {
      await sequelize.query(sql, { transaction: tx });
      await sequelize.query('INSERT INTO schema_migrations(version) VALUES (:v)',
        { replacements: { v: archivo }, transaction: tx });
    });
    logger.info(`+ ${archivo} aplicada`);
    ejecutadas += 1;
  }

  logger.info(`Migraciones completadas (${ejecutadas} nueva(s) de ${archivos.length}).`);
  return ejecutadas;
}

if (process.argv[1] && process.argv[1].endsWith('migrate.js')) {
  migrar({ reset: process.argv.includes('--reset') })
    .then(() => sequelize.close())
    .catch(async (e) => { logger.error(e.message); await sequelize.close(); process.exit(1); });
}
