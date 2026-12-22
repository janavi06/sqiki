import { session } from '../repositories/adminAuth.repo.js';
import { digest } from '../lib/token.js';
import { requireThat } from '../lib/errors.js';
export async function adminAuth(req, res, next) {
  req.admin = await session(digest(String(req.cookies.sq_admin || '')));
  requireThat(req.admin, 'Admin login required', 401);
  next();
}
