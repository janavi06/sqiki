import { cleanup } from '../repositories/database.repo.js';
import { pool } from '../db/pool.js';
try {
  await cleanup();
} finally {
  await pool.end();
}
