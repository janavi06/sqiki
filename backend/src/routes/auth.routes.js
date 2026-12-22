import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { form, challenge } from '../validators/auth.model.js';
import { validate } from '../middleware/validate.js';
import { limit } from '../middleware/rateLimit.js';
import * as c from '../controllers/auth.controller.js';
export default Router()
  .post(['/send-otp', '/resend-otp'], limit(15), validate(form), handle(c.requestCode))
  .post('/verify-otp', limit(40), validate(challenge), handle(c.checkCode))
  .get('/session', handle(c.status))
  .delete('/session', handle(c.logout))
  .post('/logout', handle(c.logout));
