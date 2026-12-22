import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { bulk, decision } from '../validators/changes.model.js';
import * as c from '../controllers/changes.controller.js';
export default Router()
  .get('/', handle(c.list))
  .get('/:id', handle(c.get))
  .post('/:id/approve',handle(c.action('approved')))
  .post('/:id/reject',handle(c.action('rejected')))
  .patch('/', validate(bulk), handle(c.decide))
  .patch('/:id', validate(decision), handle(c.decide));
