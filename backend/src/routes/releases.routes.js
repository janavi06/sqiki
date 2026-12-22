import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { publish } from '../validators/releases.model.js';
import * as c from '../controllers/releases.controller.js';
export default Router()
  .get('/', handle(c.list))
  .get('/preview', handle(c.preview))
  .get('/:id', handle(c.get))
  .use(authorize('super_admin'))
  .post('/', handle(c.create))
  .post('/:id/rollbacks', handle(c.create))
  .post('/:id/check',validate(publish),handle(c.check))
  .post('/:id/publications', validate(publish), handle(c.publish));
