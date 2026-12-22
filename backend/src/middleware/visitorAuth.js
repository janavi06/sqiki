import { session } from '../repositories/auth.repo.js';
import { digest } from '../lib/token.js';
import { requireThat } from '../lib/errors.js';
export async function visitorAuth(req, res, next) {
  req.visitor = await session(digest(String(req.cookies.sq_visitor || '')));
  requireThat(req.visitor, 'Login required', 401);
  next();
}
