import { stat } from 'node:fs/promises';
import 'dotenv/config';
const file = await stat(process.env.BACKUP_FILE);
if (!file.isFile() || !file.size || Date.now() - file.mtimeMs > 86400000)
  throw Error('Backup missing, empty or stale');
console.log('Backup file present and recent. Restore verification is separate.');
