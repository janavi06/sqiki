import copyRouter from './routes/visitorCopy.routes.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookies from 'cookie-parser';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { requireThat } from './lib/errors.js';
import { adminAuth } from './middleware/adminAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { system, events } from './routes/system.routes.js';
import sources from './routes/sources.routes.js';
import doctors from './routes/doctors.routes.js';
import auth from './routes/auth.routes.js';
import visitors from './routes/visitors.routes.js';
import admins from './routes/adminAuth.routes.js';
import changes from './routes/changes.routes.js';
import sync from './routes/imports.routes.js';
import releases from './routes/releases.routes.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet(), (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.on('finish', () => logger.info(req.method + ' ' + res.statusCode));
  next();
});
app.use(system);
if (env.APP_ENV === 'staging') app.use('/internal',copyRouter);
app.use(
  '/api',
  cors({ origin: env.WEB_ORIGIN, credentials: true }),
  cookies(),
  express.json({ limit: '128kb' }),
  (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      requireThat(req.get('origin') === env.WEB_ORIGIN, 'Origin denied', 403);
      requireThat(req.get('x-sqiki') === '1', 'Supply X-Sqiki header', 403);
    }
    next();
  },
);
app.use('/api', doctors);
app.use('/api/auth', auth);
app.use('/api/visitors/me', visitors);
app.use('/api/events', events);
if (env.APP_ENV !== 'production') {
  app.use('/api/admin/auth', admins);
  app.use('/api/admin', adminAuth);
  app.use('/api/admin/staging/sync-sheets', sync);
  app.use('/api/admin/staging/change-requests', changes);
  app.use('/api/admin/sources', sources);
  app.use('/api/admin/imports', sync);
  app.use('/api/admin/change-requests', changes);
  app.use('/api/admin/releases', releases);
}
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);
export default app;
