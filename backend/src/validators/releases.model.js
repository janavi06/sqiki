import { z } from 'zod';
export const releaseId = z.uuid();
export const publish = z.object({ checksum: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
