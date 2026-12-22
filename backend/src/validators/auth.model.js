import { z } from 'zod';
export const credentials = z.object({ email: z.email(), password: z.string().max(256) });
export const form = z.object({

  purpose: z.enum(['signup', 'login']),
  phoneNumber: z.string().regex(/^\+[1-9]\d{7,14}$/),
  consent: z.literal(true),
});
export const challenge = z.object({ challengeId: z.uuid(), otp: z.string().regex(/^\d{6}$/) });
export const prompt = z.object({ event: z.enum(['impression', 'dismissal']) });
