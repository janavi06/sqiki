import express from 'express';
import { env } from '../config/env.js';
import { limit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { handle } from '../middleware/asyncHandler.js';
import { prompt } from '../validators/auth.model.js';
import * as c from '../controllers/system.controller.js';

export const system = express.Router().get('/health', handle(c.health));
if (env.APP_ENV === 'production') {
  const path = '/internal/releases';
  system.post(path, limit(30), express.json({ limit: '32mb' }), handle(c.receive));
}
export const events = express
  .Router()
  .post('/registration-prompt', limit(120), validate(prompt), handle(c.record));
