import { env } from '../config/env.js';
import { authenticate } from '../lib/transport.js';
import { install } from '../repositories/internal.repo.js';
export { event } from '../repositories/auth.repo.js';
export { checkDatabaseConnection as check } from '../repositories/database.repo.js';
export async function receive(req) {
  const production = env.APP_ENV === 'production';
  const msg = authenticate(production ? 'RELEASE' : 'COPY', req);
  await install(msg);
  return msg.id;
}
