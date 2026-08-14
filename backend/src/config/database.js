import { Sequelize } from 'sequelize';
import { env } from './env.js';
import { logger } from './logger.js';

/**
 * Unico punto de configuracion del acceso a datos. El resto del sistema nunca
 * importa Sequelize directamente: solo los repositorios de la capa de datos lo
 * hacen, preservando el bajo acoplamiento definido en la arquitectura por capas.
 */
export const sequelize = new Sequelize(env.databaseUrl, {
  dialect: 'postgres',
  logging: env.esProduccion || env.esPrueba ? false : (sql) => logger.debug(sql),
  pool: { max: 20, min: 2, acquire: 30000, idle: 10000 },
  define: { underscored: false, freezeTableName: true },
});

export async function probarConexion() {
  await sequelize.authenticate();
  logger.info('Conexion a PostgreSQL establecida');
}
