import app from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { logger } from './lib/logger.js';
import { checkDatabaseConnection } from './repositories/database.repo.js';
try {
  await checkDatabaseConnection();
  const server = app.listen(env.PORT, '127.0.0.1', () => logger.info('http://127.0.0.1:' + env.PORT));
  server.on('error', async (err) => {
    logger.error(err.code);
    process.exitCode = 1;
    await pool.end();
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => pool.end()));
} catch (err) {
  logger.error('Database startup failed ' + (err.code || ''));
  process.exitCode = 1;
  await pool.end();
}
