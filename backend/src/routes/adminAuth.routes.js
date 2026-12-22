import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { credentials } from '../validators/auth.model.js';
import { validate } from '../middleware/validate.js';
import { limit } from '../middleware/rateLimit.js';
import { adminAuth } from '../middleware/adminAuth.js';
import * as c from '../controllers/adminAuth.controller.js';
export default Router()
  .post('/login', limit(8), validate(credentials), handle(c.signIn))
  .get('/me', adminAuth, handle(c.me))
  .delete('/session', adminAuth, handle(c.signOut))
  .post('/logout', adminAuth, handle(c.signOut));
