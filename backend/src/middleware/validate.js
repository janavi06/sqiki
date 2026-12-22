import { z } from 'zod';
export const id = z
  .string()
  .regex(/^[1-9]\d{0,18}$/)
  .refine((v) => BigInt(v) <= 9223372036854775807n);
export const validate = (schema) => (req, res, next) => {
  req.input = schema.parse(req.body);
  next();
};
