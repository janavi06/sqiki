import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import shortlist from './shortlist.routes.js';
import { visitorAuth } from '../middleware/visitorAuth.js';
import { validate } from '../middleware/validate.js';
import { profile } from '../validators/visitors.model.js';
import * as c from '../controllers/visitors.controller.js';
export default Router()
  .use(visitorAuth)
  .get('/', handle(c.me))
  .patch('/', validate(profile), handle(c.edit))
  .use('/shortlist', shortlist);
