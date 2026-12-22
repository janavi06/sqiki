import { z } from 'zod';
import { id } from '../middleware/validate.js';

export const source = z
  .object({
    hospitalId: id,
    googleSheetId:z.number().int().nonnegative(),
    spreadsheetId: z.string().regex(/^[a-zA-Z0-9_-]{1,255}$/),
    tabName: z
      .string()
      .min(1)
      .max(255)
      .refine((v) => !!v.trim()),
  })
  .strict();

// Keep sheet identity immutable once registered.
export const activation = z.object({ active: z.boolean() }).strict();
