import dotenv from 'dotenv';
dotenv.config();

const req = (nombre, porDefecto) => {
  const v = process.env[nombre] ?? porDefecto;
  if (v === undefined) throw new Error(`Falta la variable de entorno ${nombre}`);
  return v;
};

export const env = {
  nodeEnv: req('NODE_ENV', 'development'),
  puerto: Number(req('PORT', 3000)),
  databaseUrl: process.env.NODE_ENV === 'test'
    ? req('DATABASE_URL_TEST', 'postgresql://postgres:postgres@localhost:5432/matricula_test')
    : req('DATABASE_URL'),
  jwtSecret: req('JWT_SECRET'),
  jwtExpiresIn: req('JWT_EXPIRES_IN', '8h'),
  corsOrigin: req('CORS_ORIGIN', 'http://localhost:5173'),
  smtp: {
    host: process.env.SMTP_HOST ?? 'localhost',
    port: Number(process.env.SMTP_PORT ?? 587),
    from: process.env.SMTP_FROM ?? 'no-reply@universidaddelpacifico.ac.cr',
  },
  esProduccion: process.env.NODE_ENV === 'production',
  esPrueba: process.env.NODE_ENV === 'test',
};
