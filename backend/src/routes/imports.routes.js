import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { batch } from '../validators/imports.model.js';
import * as c from '../controllers/imports.controller.js';
export default Router()
  .get('/', handle(c.list))
  .get('/:id', handle(c.get))
  .get('/:id/errors', handle(c.errors))
  .post('/', validate(batch), handle(c.create));
