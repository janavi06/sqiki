import { requireThat } from '../lib/errors.js';
export const authorize = (role) => (req, res, next) => {
  requireThat(req.admin?.role === role, 'Insufficient permissions', 403);
  next();
};
