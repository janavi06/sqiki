import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { item, merge } from '../validators/shortlist.model.js';
import * as c from '../controllers/shortlist.controller.js';
export default Router()
  .get('/', handle(c.list))
  .post('/', validate(item), handle(c.add))
  .post('/merge', validate(merge), handle(c.merge))
  .put('/:doctorId', handle(c.add))
  .delete('/:doctorId', handle(c.remove));
