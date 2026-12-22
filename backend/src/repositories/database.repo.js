import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { readFile } from 'node:fs/promises';
export const all = async (sql, args, db = pool) => (await db.query(sql, args)).rows;
export const one = async (...args) => (await all(...args))?.[0];
export async function transaction(fn) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const value = await fn(
      (sql, args) => one(sql, args, db),
      (sql, args) => all(sql, args, db),
    );
    await db.query('COMMIT');
    return value;
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally {
    db.release();
  }
}
export const checkDatabaseConnection = async () => !!(await one('SELECT 1'));
// Each migration contains its own BEGIN, COMMIT and schema_migrations entry.
export async function migrate({preview=false}={}) {
  const db=await pool.connect();
  try {
    await db.query('SELECT pg_advisory_lock(815215)');
    const query=(sql,args)=>one(sql,args,db);
    const {name}=await query('SELECT current_database() AS name');
    console.log('Target',env.APP_ENV,name);
    const steps=['001_sqiki_baseline'];
    if (env.APP_ENV !== 'production') steps.push('002_admin_workflow');
    const hasHistory=(await query("SELECT to_regclass('public.schema_migrations') AS t")).t;
    const applied=async step=>Boolean(await query(
      'SELECT 1 FROM public.schema_migrations WHERE migration_name=$1',[step]));
    if (hasHistory && !await applied(steps[0])) throw Error('Unknown baseline. Stop and review the schema.');
    if (!hasHistory && await query("SELECT 1 FROM pg_tables WHERE schemaname='public' LIMIT 1"))
      throw Error('Existing tables without Sqiki history. No changes made.');
    for (const step of steps) {
      if (hasHistory && await applied(step)) {
        console.log('Already applied',step);
        continue;
      }
      const file=new URL('../../../database/migrations/'+step+'.sql',import.meta.url);
      const sql=await readFile(file,'utf8');
      if (preview) {
        console.log('Pending',step);
        continue;
      }
      await db.query(sql);
      if (!await applied(step)) throw Error('Missing migration history for '+step);
      console.log('Applied',step);
    }
  } finally {
    // Destroy this dedicated connection to release its session lock even on SQL errors.
    db.release(true);
  }
}
export const cleanup = () =>
  transaction(async (q) => {
    await q("DELETE FROM otp_codes WHERE expires_at<now()-interval '1 day'");
    await q('DELETE FROM visitor_sessions WHERE expires_at<now() OR revoked_at IS NOT NULL');
    await q('DELETE FROM admin_sessions WHERE expires_at<now()');
    await q("DELETE FROM received_messages WHERE received_at<now()-interval '1 day'");
  });
