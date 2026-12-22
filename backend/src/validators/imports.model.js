import { z } from 'zod';
import { id } from '../middleware/validate.js';
export const batch = z.object({ sourceSheetId: id }).strict();
