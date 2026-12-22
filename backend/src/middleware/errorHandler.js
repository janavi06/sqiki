import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = 500;
  let message = 'Internal server error';
  if (error instanceof AppError) {
    status = error.statusCode;
    message = error.message;
  } else if (error.name === 'ZodError') {
    status = 400;
    message = 'Invalid request';
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON';
  } else if (error.status === 413) {
    status = 413;
    message = 'Request too large';
  } else if (['23505', '23503'].includes(error.code)) {
    status = 409;
    message = 'Conflicting record';
  } else if (['ECONNREFUSED', '57P03', '08006'].includes(error.code)) {
    status = 503;
    message = 'Database unavailable';
  }
  logger.error(req.method + ' ' + status);
  res.status(status).json({ success: false, message });
}
