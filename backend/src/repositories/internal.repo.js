import { transaction, one } from './database.repo.js';
import { apply } from './changes.repo.js';
import { rowHash } from '../lib/rowHash.js';
import { requireThat } from '../lib/errors.js';
const record = (q, id) => q('INSERT INTO received_messages(message_id) VALUES($1)', [id]);
export const install = ({ id, payload }) =>
  transaction(async (q) => {
    const { release_id, release_number, snapshot, checksum } = payload;
    requireThat((snapshot.length || payload.emptyApproved===true) && rowHash(snapshot) === checksum, 'Invalid catalog');
    await q('SELECT pg_advisory_xact_lock(815216)');
    await record(q, id);
    const last = await q(
      "SELECT * FROM releases WHERE status='published' ORDER BY release_number DESC LIMIT 1",
    );
    if (last?.release_id === release_id && last.checksum === checksum) return;
    requireThat(!last || BigInt(last.release_number) < BigInt(release_number), 'Stale release', 409);
    requireThat(
      last || !(await q('SELECT 1 FROM doctors LIMIT 1')),
      'Unmanaged records',
      409,
    );
    if(payload.rollback_of_release_id) requireThat(last?.release_id===payload.rollback_of_release_id,'Stale rollback',409);
    await q('UPDATE doctors SET is_active=false WHERE is_active');
    for (const r of snapshot) {
      requireThat(r.hospital_code, 'Missing hospital code');
      const h = await q(
        `INSERT INTO hospitals(hospital_name,hospital_code) VALUES($1,$2)
     ON CONFLICT(hospital_code) DO UPDATE SET hospital_name=excluded.hospital_name RETURNING hospital_id`,
        [r.hospital_name, r.hospital_code],
      );
      const src = await q(
        `INSERT INTO source_sheets(hospital_id,spreadsheet_id,tab_name,google_sheet_id) VALUES($1,$2,$3,$4)
     ON CONFLICT(spreadsheet_id,google_sheet_id) DO UPDATE SET tab_name=excluded.tab_name RETURNING *`,
        [h.hospital_id, r.spreadsheet_id, r.tab_name,r.google_sheet_id],
      );
      requireThat(src.hospital_id === h.hospital_id, 'Hospital mismatch');
      await apply(q, src, r.data.serialNumber, r.data);
    }
    await q(
      `INSERT INTO releases(release_id,release_number,snapshot,checksum,status,published_at,rollback_of_release_id,restored_from_release_id,rollback_reason)
    OVERRIDING SYSTEM VALUE VALUES($1,$2,$3,$4,'published',now(),$5,$6,$7)`,
      [release_id, release_number, JSON.stringify(snapshot), checksum,payload.rollback_of_release_id,payload.restored_from_release_id,payload.rollback_reason],
    );
  });
