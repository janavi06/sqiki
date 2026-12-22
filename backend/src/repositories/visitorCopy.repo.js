import {pool} from '../db/pool.js';

async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally { client.release(); }
}

// Serialize snapshot creation. Version by snapshot, not by queue sequence:
// two transactions can commit queue entries out of order.
export function prepare(mask) {
  return transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(716404)');
    const retry = await client.query(`
      SELECT copy_batch_id AS id, visitor_copy_run_id AS version, pending_payload AS items
      FROM visitor_copy_runs WHERE pending_payload IS NOT NULL
      ORDER BY visitor_copy_run_id LIMIT 1`);
    if (retry.rowCount) return retry.rows[0];

    const {rows} = await client.query(`
      SELECT queue_id, visitor_id FROM visitor_copy_queue
      WHERE copied_at IS NULL AND copy_batch_id IS NULL
      ORDER BY queue_id LIMIT 50 FOR UPDATE`);
    if (!rows.length) return null;
    const snapshots = await client.query(`
      SELECT v.visitor_id,v.full_name,v.email,v.phone_number,v.is_active,v.is_verified,
        COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'spreadsheet',s.spreadsheet_id,'tab',s.google_sheet_id::text,'serial',d.sheet_sr_no)
          ORDER BY d.doctor_id)
          FROM shortlists l JOIN doctors d USING(doctor_id)
          JOIN source_sheets s USING(source_sheet_id)
          WHERE l.visitor_id=v.visitor_id),'[]'::jsonb) AS shortlist
      FROM visitors v WHERE v.visitor_id=ANY($1::bigint[])`,[rows.map(r=>r.visitor_id)]);
    const items = snapshots.rows.map(mask);
    const {rows:[batch]} = await client.query(`
      INSERT INTO visitor_copy_runs(status,started_at,pending_payload)
      VALUES('processing',now(),$1) RETURNING copy_batch_id AS id,visitor_copy_run_id AS version`,
      [JSON.stringify(items)]);
    await client.query(`UPDATE visitor_copy_queue SET copy_batch_id=$1
      WHERE queue_id=ANY($2::bigint[])`,[batch.id,rows.map(r=>r.queue_id)]);
    return {...batch,items};
  });
}

export const finish = batch => transaction(async client => {
  await client.query('UPDATE visitor_copy_queue SET copied_at=now() WHERE copy_batch_id=$1 AND copied_at IS NULL',[batch.id]);
  await client.query(`UPDATE visitor_copy_runs SET status='completed',pending_payload=NULL,
    completed_at=now(),records_copied=$2,error_message=NULL WHERE copy_batch_id=$1`,[batch.id,batch.items.length]);
});

export const fail = batch => pool.query(`UPDATE visitor_copy_runs SET status='failed',
  error_message='Transfer failed. Retry pending.' WHERE copy_batch_id=$1 AND pending_payload IS NOT NULL`,[batch.id]);

export const receive = batch => transaction(async client => {
  for (const item of batch.items) {
    await client.query(`INSERT INTO restricted_copies(visitor_key,copy_batch_id,snapshot_version,payload)
      VALUES($1,$2,$3,$4) ON CONFLICT(visitor_key) DO UPDATE
      SET payload=EXCLUDED.payload,copy_batch_id=EXCLUDED.copy_batch_id,
          snapshot_version=EXCLUDED.snapshot_version,received_at=now()
      WHERE restricted_copies.snapshot_version < EXCLUDED.snapshot_version`,
      [item.key,batch.id,batch.version,item]);
  }
});
