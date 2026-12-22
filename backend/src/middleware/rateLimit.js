import { rateLimit } from 'express-rate-limit';
export const limit = (n) =>
  rateLimit({ windowMs: 900000, limit: n, standardHeaders: true, legacyHeaders: false,
    handler: (_req, res) => {
      const seconds = Number(res.getHeader('Retry-After')) || 900;
      res.status(429).json({ message: 'Try again in ' + seconds + ' seconds.' });
    } });
