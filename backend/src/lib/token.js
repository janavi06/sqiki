import { randomBytes, createHash } from 'node:crypto';
import { local } from '../config/env.js';
export const token = () => randomBytes(32).toString('hex');
export const digest = (s) => createHash('sha256').update(s).digest('hex');
export const options = { httpOnly: true, sameSite: 'lax', secure: !local, path: '/api' };
export function login(res, name, value, hours) {
  res.cookie(name, value, { ...options, maxAge: hours * 3600000 });
}
