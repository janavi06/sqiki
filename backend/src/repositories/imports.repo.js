import {lock,log,bump} from './workflow.repo.js';
import {requireThat} from '../lib/errors.js';
import { pool } from '../db/pool.js';
import { rowHash } from '../lib/rowHash.js';
import { compareDoctor } from '../lib/comparison.js';

export async function getSource(id) {
  const result = await pool.query('SELECT * FROM source_sheets WHERE source_sheet_id=$1 AND is_active', [
    id,
  ]);
  if (!result.rowCount) throw Error('Unknown or inactive source');
  return result.rows[0];
}

// One transaction per sheet. No writes to approved doctor or visitor tables.
export async function stageBatch(source, batch, actor) {
  const client = await pool.connect();
  const query = (sql, args) => client.query(sql, args);
  const one = async (sql, args) => (await query(sql, args)).rows[0];
  const sid = source.source_sheet_id;
  try {
    await query('BEGIN');
    await lock(one);
    requireThat(await one('SELECT 1 FROM hospitals WHERE hospital_id=$1 AND is_active',[source.hospital_id]),'Inactive hospital',409);
    const locked = await one(
      `SELECT * FROM source_sheets
      WHERE source_sheet_id=$1 AND is_active FOR UPDATE`,
      [sid],
    );
    if (
      !locked ||
      locked.tab_name !== source.tab_name ||
      locked.spreadsheet_id !== source.spreadsheet_id ||
      locked.hospital_id !== source.hospital_id ||
      String(locked.last_imported_at?.getTime()) !== String(source.last_imported_at?.getTime())
    )
      throw Error('Source changed during read. Refresh and retry.');

    const { import_run_id: run } = await one(
      'INSERT INTO import_runs(triggered_by,total_sheets) VALUES ($1,1) RETURNING import_run_id',
      [actor],
    );
    const { import_run_sheet_id: sheet } = await one(
      `INSERT INTO import_run_sheets
      (import_run_id,source_sheet_id,status,rows_read,doctors_grouped,started_at)
      VALUES ($1,$2,'processing',$3,$4,now()) RETURNING import_run_sheet_id`,
      [run, sid, batch.rows.length, batch.doctors.length],
    );

    for (const r of batch.rows) {
      await query(
        `INSERT INTO source_rows
        (import_run_sheet_id,sheet_row_number,sheet_sr_no,raw_data,hyperlinks,row_hash)
        VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          sheet,
          r.rowNumber,
          r.serialNumber?.length <= 100 ? r.serialNumber : null,
          r.rawData,
          r.hyperlinks,
          rowHash([r.rawData, r.hyperlinks]),
        ],
      );
    }

    const issues = [...batch.issues];
    const catalog = (await query('SELECT * FROM doctors WHERE source_sheet_id=$1', [sid])).rows;
    const bySerial = new Map(catalog.map((d) => [d.sheet_sr_no, d]));
    const pending = (
      await query(
        `SELECT * FROM change_requests
      WHERE source_sheet_id=$1 AND review_status='pending' FOR UPDATE`,
        [sid],
      )
    ).rows;
    const waiting = new Map(pending.map((p) => [p.sheet_sr_no, p]));
    const approved = (
      await query(
        `SELECT DISTINCT ON (sheet_sr_no) sheet_sr_no,new_data
      FROM change_requests WHERE source_sheet_id=$1 AND review_status='approved'
      ORDER BY sheet_sr_no, reviewed_at DESC NULLS LAST, change_request_id DESC`,
        [sid],
      )
    ).rows;
    const baseline = new Map(approved.map((a) => [a.sheet_sr_no, a.new_data]));
    const seen = new Set();
    const counts = {};
    const states = new Map((await query('SELECT * FROM doctor_review_state WHERE source_sheet_id=$1',[sid])).rows.map(r=>[r.sheet_sr_no,r]));
    // Archive obsolete proposals inside this sync transaction, including blocked groups.
    const incoming = new Map(batch.doctors.map(d=>[d.serialNumber,rowHash(d)]));
    for (const [serial,p] of waiting) {
      if(incoming.get(serial)===rowHash(p.new_data)) continue;
      await query(`UPDATE change_requests SET review_status='rejected',reviewed_at=now(),
        review_comments='Superseded by sync '||$2::text WHERE change_request_id=$1`,[p.change_request_id,run]);
      waiting.delete(serial);
    }
    for (const doctor of batch.doctors) {
      const sr = doctor.serialNumber;
      seen.add(sr);
      const state=states.get(sr);
      const fingerprint=incoming.get(sr);
      if(state?.observed_fingerprint===fingerprint && state.rejected_at){
        counts.suppressed=(counts.suppressed||0)+1;
        continue;
      }
      if(state?.observed_fingerprint!==fingerprint)
        await query(`INSERT INTO doctor_review_state(source_sheet_id,sheet_sr_no,observed_fingerprint)
          VALUES($1,$2,$3) ON CONFLICT(source_sheet_id,sheet_sr_no) DO UPDATE SET
          observed_fingerprint=excluded.observed_fingerprint,rejected_at=NULL`,[sid,sr,fingerprint]);
      const current = bySerial.get(sr),
        old = baseline.get(sr);
      const action = compareDoctor(doctor, { current, approved: old, pending: waiting.get(sr) });
      if (action === 'already_pending')
        await query('UPDATE change_requests SET import_run_sheet_id=$1 WHERE change_request_id=$2', [
          sheet,
          waiting.get(sr).change_request_id,
        ]);
      counts[action] = (counts[action] ?? 0) + 1;
      if (action === 'unchanged' || action === 'already_pending') continue;
      if (!['new', 'update'].includes(action)) {
        issues.push({ serial: sr, message: action });
        continue;
      }
      await query(
        `INSERT INTO change_requests
        (source_sheet_id,import_run_sheet_id,doctor_id,sheet_sr_no,action_type,old_data,new_data)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [sid, sheet, current?.doctor_id ?? null, sr, action, old ?? null, doctor],
      );
    }
    for (const serial of new Set([...bySerial.keys(), ...waiting.keys()])) {
      if (!seen.has(serial))
        issues.push({ serial, message: 'Missing or invalid group. Review before approval.' });
    }
    for (const issue of issues) {
      await query(
        `INSERT INTO import_errors
        (import_run_sheet_id,sheet_row_number,error_type,error_message,raw_data)
        VALUES ($1,$2,'review_required',$3,$4)`,
        [sheet, issue.rowNumber ?? issue.row ?? null, issue.message ?? 'Validation warning', issue],
      );
    }
    await query(
      `UPDATE import_run_sheets SET status='completed',errors_count=$2,
      completed_at=clock_timestamp() WHERE import_run_sheet_id=$1`,
      [sheet, issues.length],
    );
    await query(
      `UPDATE import_runs SET status=$2,successful_sheets=1,
      completed_at=clock_timestamp() WHERE import_run_id=$1`,
      [run, issues.length ? 'completed_with_errors' : 'completed'],
    );
    await query('UPDATE source_sheets SET last_imported_at=clock_timestamp() WHERE source_sheet_id=$1', [
      sid,
    ]);
    await bump(one);
    if (/^[0-9]+$/.test(actor)) await log(one,actor,'sync','import',run,source.tab_name.trim()+' · '+batch.doctors.length+' candidates');
    await query('COMMIT');
    return { run, sheet, counts, reviewItems: issues.length };
  } catch (error) {
    await query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

import { all, transaction } from './database.repo.js';
export const history = () => all(`SELECT r.*,s.tab_name,i.rows_read,i.doctors_grouped,i.source_sheet_id,
   x.warnings,x.errors FROM import_runs r LEFT JOIN import_run_sheets i USING(import_run_id)
   LEFT JOIN source_sheets s USING(source_sheet_id)
   LEFT JOIN LATERAL (SELECT count(*) FILTER(WHERE raw_data->>'level'='warning') warnings,
     count(*) FILTER(WHERE raw_data->>'level' IS DISTINCT FROM 'warning') errors
     FROM import_errors WHERE import_run_sheet_id=i.import_run_sheet_id) x ON true
   ORDER BY r.import_run_id DESC LIMIT 100`);
export const sources = () =>
  all('SELECT source_sheet_id,tab_name,last_imported_at FROM source_sheets WHERE is_active');
export const errors = (id) =>
  all(
    'SELECT e.* FROM import_errors e JOIN import_run_sheets USING(import_run_sheet_id) WHERE import_run_id=$1',
    [id],
  );
export const register = (code, name, doc, tab,sheetId) =>
  transaction(async (q) => {
    const h = await q(
      `INSERT INTO hospitals(hospital_name,hospital_code) VALUES($1,$2)
    ON CONFLICT(hospital_code) DO UPDATE SET hospital_code=excluded.hospital_code RETURNING hospital_id`,
      [name, code],
    );
    return q(
      `INSERT INTO source_sheets(hospital_id,spreadsheet_id,tab_name,google_sheet_id) VALUES($1,$2,$3,$4)
    ON CONFLICT(spreadsheet_id,tab_name) DO NOTHING RETURNING source_sheet_id`,
      [h.hospital_id, doc, tab,sheetId],
    );
  });
import { one } from './database.repo.js';
export const find = (id) => one('SELECT * FROM import_runs WHERE import_run_id=$1', [id]);

export const failed = (source,actor,reason) => transaction(async q=>{
 const r=await q(`INSERT INTO import_runs(status,triggered_by,total_sheets,failed_sheets,completed_at,error_message)
   VALUES('failed',$1,1,1,now(),$2) RETURNING import_run_id`,[actor,reason]);
 await q(`INSERT INTO import_run_sheets(import_run_id,source_sheet_id,status,completed_at,error_message)
   VALUES($1,$2,'failed',now(),$3)`,[r.import_run_id,source.source_sheet_id,reason]);
 await log(q,actor,'sync failed','import',r.import_run_id,reason);
});
