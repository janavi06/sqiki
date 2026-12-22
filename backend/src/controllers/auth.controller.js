import { send, verify } from '../services/auth.service.js';
import { session, revoke } from '../services/auth.service.js';
import { digest, login, options } from '../lib/token.js';
export const requestCode = async (req, res) => res.json(await send(req.input));
export async function checkCode(req, res) {
  const { visitor, key } = await verify(req.input);
  login(res, 'sq_visitor', key, 720);
  res.json({ visitor });
}
const cookie = (req) => digest(String(req.cookies.sq_visitor || ''));
export const status = async (req, res) => res.json({ authenticated: !!(await session(cookie(req))) });
export async function logout(req, res) {
  await revoke(cookie(req));
  res.clearCookie('sq_visitor', options).sendStatus(204);
}
