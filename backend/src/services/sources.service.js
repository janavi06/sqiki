import * as repo from '../repositories/sources.repo.js';
import { requireThat } from '../lib/errors.js';

async function required(result, message = 'Source not found') {
  const row = await result;
  requireThat(row, message, 404);
  return row;
}
export const list = repo.list;
export const find = (id) => required(repo.find(id));

import { createHash } from 'node:crypto';
import { AppError } from '../lib/errors.js';
import { getAvailableSheets } from '../lib/sheetReader.js';
import { getSheetsClient, getSpreadsheetId } from '../config/sheets.js';
import { createColumnMap } from '../integrations/googleSheets/columnMapper.js';

async function readGoogle(fn) {
  try { return await fn(); }
  catch { throw new AppError('Cannot read Master Record. Check the spreadsheet ID and service account access.', 502); }
}
export async function discover() {
  const tabs = await readGoogle(getAvailableSheets);
  const sources = await repo.list();
  return tabs.map(({sheetId,title}) => ({
    sheetId, title, connected: sources.some(s =>
      s.spreadsheet_id === getSpreadsheetId() && Number(s.google_sheet_id) === sheetId)
  }));
}
export async function connect(sheetId, actor) {
  const tab = (await discover()).find(t => t.sheetId === sheetId);
  requireThat(tab, 'Tab unavailable. Discover sheets again.', 404);
  requireThat(!tab.connected, 'Hospital already registered.', 409);
  const doc = getSpreadsheetId();
  const {data} = await readGoogle(() => getSheetsClient().spreadsheets.get({
    spreadsheetId: doc,
    ranges: ["'" + tab.title.replaceAll("'", "''") + "'!A1:AZ1"],
    fields: 'sheets(properties(sheetId,title),data(rowData(values(formattedValue))))'
  }));
  const sheet = data.sheets?.[0];
  requireThat(sheet?.properties.sheetId === sheetId && sheet.properties.title === tab.title,
    'Tab changed. Discover sheets again.', 409);
  const cells = sheet.data?.[0]?.rowData?.[0]?.values ?? [];
  createColumnMap(cells.map(cell => cell.formattedValue ?? ''));
  const code = 'S' + createHash('sha256').update(doc + ':' + sheetId).digest('hex').slice(0,24);
  try { return await repo.connect(code, doc, tab, actor); }
  catch (err) {
    if (err.code === '23505') throw new AppError('Source conflict. Refresh Hospitals.',409);
    if (err.code === '42P01') throw new AppError('Check migration 002_admin_workflow.',503);
    throw err;
  }
}
