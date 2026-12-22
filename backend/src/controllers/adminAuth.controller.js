import { login, digest, options } from '../lib/token.js';
import { authenticate } from '../services/adminAuth.service.js';
import { logout } from '../services/adminAuth.service.js';
export async function signIn(req, res) {
  login(res, 'sq_admin', await authenticate(req.input), 8);
  res.json({ success: true });
}
export async function signOut(req, res) {
  await logout(digest(req.cookies.sq_admin));
  res.clearCookie('sq_admin', options).sendStatus(204);
}
export const me = (req, res) => res.json(req.admin);
