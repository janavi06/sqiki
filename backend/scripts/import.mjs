import { pool } from '../src/db/pool.js';
import { syncSheet } from '../src/services/imports.service.js';
try {
  if (!process.argv[2]) throw Error('Supply source_sheet_id');
  const result = await syncSheet(process.argv[2], {
    stage: process.argv.includes('--stage'),
    actor: 'local CLI',
  });
  console.log(
    result.doctors
      ? { rows: result.rows, groups: result.doctors.length, issues: result.issues }
      : result,
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
