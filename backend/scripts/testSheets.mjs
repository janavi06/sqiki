import { getAvailableSheets } from '../src/lib/sheetReader.js';
try {
  console.table(await getAvailableSheets());
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
