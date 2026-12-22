import pg from 'pg';
import { env } from '../config/env.js';
export const pool = new pg.Pool({
  ...(env.DATABASE_URL ? {connectionString:env.DATABASE_URL} : {host:env.DB_HOST,port:env.DB_PORT,user:env.DB_USER,password:env.DB_PASSWORD,database:env.DB_NAME}),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  statement_timeout: 30000,
});
pool.on('error', (err) => console.error('Idle database error', err.code));
