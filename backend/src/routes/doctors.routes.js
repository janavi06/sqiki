import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import * as c from '../controllers/doctors.controller.js';
export default Router()
  .get('/doctors', handle(c.list))
  .get('/doctors/catalog', handle(c.directory))
  .get('/doctors/filters', handle(c.filters))
  .get('/doctors/:doctorId', handle(c.get))
  .get('/branches/:branchId/doctors/:doctorId', handle(c.get));
