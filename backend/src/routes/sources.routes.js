import { handle } from '../middleware/asyncHandler.js';
import { Router } from 'express';
import { authorize } from '../middleware/authorize.js';
import { validate, id } from '../middleware/validate.js';
import { z } from "zod";
import * as c from '../controllers/sources.controller.js';

export default Router()
  .get('/', handle(c.list))
  .get('/discover', authorize('super_admin'), handle(c.discover))
  .get('/overview',handle(c.overview))
  .get('/activity',handle(c.activity))
  .post('/hospital/:id',authorize('super_admin'),validate(z.union([
     z.object({action:z.literal('request'),reason:z.string().trim().min(1).max(500)}).strict(),
     z.object({action:z.enum(['approved','rejected']),requestId:id}).strict()
  ])),handle(c.hospital))
  .get('/:id', handle(c.get))
  .post('/connect', authorize('super_admin'),
    validate(z.object({ sheetId: z.number().int().min(0).max(2147483647) }).strict()),
    handle(c.connect));
