import 'dotenv/config';
import { z } from 'zod';
export const env = z
  .object({
    APP_ENV: z.enum(['development', 'staging', 'production']),
    NODE_ENV: z.string().default('development'),
    PORT: z.coerce.number().int().min(1).max(65535),
    DATABASE_URL: z.string().optional(),
    DB_HOST:z.string().default("localhost"),DB_PORT:z.coerce.number().default(5432),
    DB_USER:z.string().optional(), DB_PASSWORD:z.string().optional(), DB_NAME:z.string().optional(),
    WEB_ORIGIN: z.url().default('http://127.0.0.1:3000'),
    GOOGLE_SPREADSHEET_ID: z.string().optional(),
  })
  .parse(process.env);
export const local = env.APP_ENV === 'development';
if (!local && (!env.WEB_ORIGIN.startsWith('https://') || !process.env.WEB_ORIGIN))
  throw Error('Configure HTTPS WEB_ORIGIN');
export function adminOnly() {
  if (env.APP_ENV === 'production') throw Error('Admin disabled');
}
if (!env.DATABASE_URL && !(env.DB_USER && env.DB_PASSWORD && env.DB_NAME)) throw Error('Set DB_USER, DB_PASSWORD and DB_NAME');
