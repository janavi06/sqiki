import { z } from 'zod';
import { id } from '../middleware/validate.js';
export const decision = z
  .object({
    status: z.enum(['approved', 'rejected']),
    comment: z.string().max(2000).optional(),
  })
  .strict();
export const bulk = decision.extend({ ids: z.array(id).min(1).max(200) });
