import { z } from 'zod';
import { id } from '../middleware/validate.js';
export const item = z.object({ doctorId: id }).strict();
export const merge = z.object({ doctorIds: z.array(id).min(1).max(100) }).strict();
