import { env } from '../config/env.js';
import { readSheetData } from '../lib/sheetReader.js';
import { processSheet } from './doctorProcessing.service.js';
import { getSource,stageBatch,failed } from '../repositories/imports.repo.js';
import {createColumnMap,mapDoctorRow} from '../integrations/googleSheets/columnMapper.js';

export function prepareSheet(data,source) {
  if (!data.records.length || Number(source.google_sheet_id)!==data.sheetId)
    throw Error('Empty or mismatched tab');
  const result=processSheet({spreadsheetId:source.spreadsheet_id,sheetId:data.sheetId,title:source.tab_name},data);
  const columns=createColumnMap(data.headers);
  const rows=data.records.map(record=>{
    const r=mapDoctorRow(record,columns);
    return {...r,serialNumber:r.serialNumber?.trim()};
  });
  return {...result,rows};
}

export async function syncSheet(sourceId, { stage = false, actor } = {}) {
  const mode = process.env.APP_ENV;
  if (!['development', 'staging'].includes(mode) || mode !== env.APP_ENV)
    throw Error('Explicit development or staging environment required');
  const source = await getSource(sourceId);
  try {
  const data = await readSheetData(source.tab_name, source.spreadsheet_id);
  const batch = prepareSheet(data,source);
  if (!stage) return { rows: batch.rows.length, doctors: batch.doctors, issues: batch.issues };
  if (!actor) throw Error('Missing import actor');
  return await stageBatch(source, batch, String(actor));
  } catch(err) {
    if(!stage || !/^[0-9]+$/.test(actor)) throw err;
    const problem=err instanceof AppError ? err : new AppError('Sync failed. Check sheet access, tab name, columns and database connection.',422);
    await failed(source,actor,problem.message);
    throw problem;
  }
}
import { find } from '../repositories/imports.repo.js';
import { requireThat, AppError } from '../lib/errors.js';
export { history, errors } from '../repositories/imports.repo.js';
export async function get(id) {
  const row = await find(id);
  requireThat(row, 'Import not found', 404);
  return row;
}
