import { one, all, transaction } from './database.repo.js';

const columns = 'source_sheet_id, hospital_id, google_sheet_id, spreadsheet_id, tab_name, is_active, last_imported_at';
export const list = () => all('SELECT ' + columns + ' FROM source_sheets ORDER BY source_sheet_id');
export const find = (id) =>
  one('SELECT ' + columns + ' FROM source_sheets WHERE source_sheet_id=$1', [id]);

export function create({ hospitalId, googleSheetId, spreadsheetId, tabName }) {
  return one(
    `INSERT INTO source_sheets(hospital_id,google_sheet_id,spreadsheet_id,tab_name)
    SELECT hospital_id,$2,$3,$4 FROM hospitals WHERE hospital_id=$1 AND is_active
    RETURNING ${columns}`,
    [hospitalId, googleSheetId, spreadsheetId, tabName],
  );
}

export function setActive(id, active) {
  return one(
    `UPDATE source_sheets SET is_active=$2 WHERE source_sheet_id=$1
    RETURNING ${columns}`,
    [id, active],
  );
}

export function connect(code, doc, {sheetId, title}, actor) {
  return transaction(async q => {
    const hospital = await q(
      `INSERT INTO hospitals(hospital_code,hospital_name) VALUES($1,$2)
       RETURNING hospital_id`, [code,title.trim()]);
    const source = await q(
      `INSERT INTO source_sheets(hospital_id,spreadsheet_id,google_sheet_id,tab_name)
       VALUES($1,$2,$3,$4) RETURNING source_sheet_id, tab_name`,
      [hospital.hospital_id,doc,sheetId,title]);
    await q(`INSERT INTO admin_audit_logs(actor_id,action,target_type,target_id)
             VALUES($1,'connect','source_sheet',$2)`, [actor,source.source_sheet_id]);
    return source;
  });
}
