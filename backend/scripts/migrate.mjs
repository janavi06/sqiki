import { migrate } from '../src/repositories/database.repo.js';
import { pool } from '../src/db/pool.js';
try {
  const args=process.argv.slice(2);
  if(args.length && (args.length!==1 || args[0]!=='--preview')) throw Error('Expected --preview or no arguments');
  await migrate({preview:args.includes('--preview')});
  console.log(args.length?'Preview complete. No writes.':'Schema ready');
} catch(error) {
  console.error('Migration failed:',error.message);
  process.exitCode=1;
} finally {
  await pool.end();
}
