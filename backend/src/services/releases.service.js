import { env } from '../config/env.js';
import { requireThat } from '../lib/errors.js';
import * as repo from '../repositories/releases.repo.js';
import { send } from '../lib/transport.js';
export const { history, preview, prepare } = repo;
export async function get(id) {
  const row = await repo.find(id);
  requireThat(row, 'Release not found', 404);
  return row;
}
export async function publish(id, checksum, admin) {
  requireThat(env.APP_ENV === 'staging', 'Staging only', 403);
  return repo.publish(id, checksum, admin, row=>send('RELEASE',{...row,emptyApproved:row.snapshot.length===0}));
}
export const check=repo.check;
