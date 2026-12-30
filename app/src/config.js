import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const production = process.env.NODE_ENV === 'production';

if (production && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET is verplicht in productie');
}

const postgress_user = encodeURI(process.env.POSTGRES_USER);
const postgress_password = encodeURI(process.env.POSTGRES_PASSWORD);
const postgress_db = encodeURI(process.env.POSTGRES_DB);

const config = {
  production,
  port: Number(process.env.PORT) || 3000,
  // compose.yaml sets DATABASE_URL (host `db`); without it: the database on this machine, with the values from .env.
  databaseUrl: `postgres://${postgress_user}:${postgress_password}@${process.env.POSTGRES_HOST}/${postgress_db}`,
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-session-secret',
  secureCookies: process.env.SECURE_COOKIES === 'true',
  mediaDir: path.resolve(process.env.MEDIA_DIR || path.join(appDir, '..', 'data', 'media')),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 200,
  seedDemo: process.env.SEED_DEMO === 'true',
  // Requests per client IP per window: `max` for the whole app, `authMax` for login/register.
  rateLimit: {
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 1000,
    authMax: Number(process.env.RATE_LIMIT_AUTH_MAX) || 20,
  },
  publicDir: path.join(appDir, 'public'),
};

export default config;
