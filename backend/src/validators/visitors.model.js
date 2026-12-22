import { z } from 'zod';
export const profile = z.object({ fullName: z.string().trim().min(1).max(255) }).strict();
