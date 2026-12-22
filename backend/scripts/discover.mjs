import { createHash } from 'node:crypto';
import { adminOnly } from '../src/config/env.js';
import { getSpreadsheetId } from '../src/config/sheets.js';
import { getAvailableSheets, readSheetData } from '../src/lib/sheetReader.js';
import {createColumnMap as validateHeaders} from '../src/integrations/googleSheets/columnMapper.js';
import { list } from '../src/repositories/sources.repo.js';
import { register } from '../src/repositories/imports.repo.js';
import { pool } from '../src/db/pool.js';

adminOnly();
try {
  const doc = getSpreadsheetId(),
    known = (await list()).filter((r) => r.spreadsheet_id === doc);
  const write = process.argv.includes('--register');
  for (const { title, sheetId } of await getAvailableSheets()) {
    const existing = known.find((r) => Number(r.google_sheet_id) === sheetId);
    if (existing) {
      console.log(
        JSON.stringify(title),
        existing.source_sheet_id,
        existing.is_active ? 'registered' : 'inactive',
      );
      continue;
    }
    try {
      const { headers } = await readSheetData(title, doc);
      validateHeaders(headers);
    } catch (err) {
      console.warn(JSON.stringify(title), 'Skipped', err.message);
      continue;
    }
    const code =
      'S' +
      createHash('sha256')
        .update(doc + ':' + sheetId)
        .digest('hex')
        .slice(0, 24);
    if (!write) {
      console.log(JSON.stringify(title), 'eligible');
      continue;
    }
    console.log(JSON.stringify(title), await register(code, title.trim(), doc, title,sheetId));
  }
} finally {
  await pool.end();
}
