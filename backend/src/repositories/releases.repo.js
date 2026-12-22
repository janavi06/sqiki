import { all, one, transaction } from './database.repo.js';
import { rowHash } from '../lib/rowHash.js';
import { requireThat } from '../lib/errors.js';
const sql = `SELECT c.new_data AS data,s.spreadsheet_id,s.google_sheet_id,s.tab_name,h.hospital_name,h.hospital_code
 FROM doctors d JOIN source_sheets s USING(source_sheet_id) JOIN hospitals h ON h.hospital_id=d.hospital_id
 JOIN LATERAL (SELECT new_data FROM change_requests WHERE doctor_id=d.doctor_id AND review_status='approved'
 ORDER BY reviewed_at DESC,change_request_id DESC LIMIT 1) c ON true
 WHERE d.is_active AND h.is_active AND c.new_data IS NOT NULL ORDER BY d.doctor_id`;
export const preview = () => all(sql);
import {lock,log} from './workflow.repo.js';
export const history = () => all(`SELECT r.release_id,release_number,status,r.created_at,published_at,
 rollback_of_release_id,restored_from_release_id,rollback_reason,r.checksum,
 jsonb_array_length(snapshot) doctors, p.locked_by_rollback,
 CASE WHEN c.revision=p.revision AND c.checksum=r.checksum THEN c.checked_at END checked_at
 FROM releases r LEFT JOIN staging_checks c ON c.release_id=r.release_id
 CROSS JOIN publishing_state p ORDER BY release_number DESC`);
export const find = id => one('SELECT * FROM releases WHERE release_id=$1',[id]);
const latest = q=>q("SELECT * FROM releases WHERE status='published' ORDER BY release_number DESC LIMIT 1");
const state = q=>q('SELECT * FROM publishing_state WHERE singleton FOR UPDATE');
async function current(q,list,p){
  const rows=await list(sql);
  const total=await q('SELECT count(*) n FROM doctors JOIN hospitals USING(hospital_id) WHERE doctors.is_active AND hospitals.is_active');
  requireThat(rows.length===Number(total.n),'Resolve untracked doctors first.',409);
  const active=await q('SELECT 1 FROM hospitals WHERE is_active LIMIT 1');
  requireThat(rows.length || (!active && await latest(q) && await q("SELECT 1 FROM hospital_change_requests WHERE status='approved' AND action='deactivate'")), 'No approved doctors yet.',409);
  if(p.locked_by_rollback){
    const recovery=await q(`SELECT 1 FROM change_requests c JOIN import_run_sheets s USING(import_run_sheet_id)
      JOIN import_runs i USING(import_run_id) WHERE c.review_status='approved' AND c.reviewed_at>$1 AND i.started_at>$1 LIMIT 1`,[p.locked_at]);
    requireThat(recovery && BigInt(p.revision)>BigInt(p.locked_revision),
      'Rollback lock. Correct the sheet, sync again and approve the correction.',409);
    const bad=await q(`SELECT b.snapshot FROM releases a JOIN releases b ON b.release_id=a.rollback_of_release_id WHERE a.release_id=$1`,[p.locked_by_rollback]);
    const good=await q('SELECT snapshot FROM releases WHERE release_id=$1',[p.locked_by_rollback]);
    const key=r=>JSON.stringify([r.spreadsheet_id,r.google_sheet_id,r.data.serialNumber]);
    const map=rs=>new Map(rs.map(r=>[key(r),rowHash(r)]));
    const before=map(bad.snapshot),restored=map(good.snapshot),now=map(rows);
    for(const k of new Set([...before.keys(),...restored.keys()])){
      requireThat(before.get(k)===restored.get(k) || now.get(k)!==before.get(k),
        'Rollback lock. A reverted record still matches the withdrawn release.',409);
    }
  }
  return rows;
}
export const prepare=(actor,prior)=>transaction(async(q,list)=>{
  await lock(q);
  const p=await state(q);
  const last=await latest(q);
  let snapshot;
  if(prior){
    const target=await q("SELECT * FROM releases WHERE release_id=$1 AND status='published'",[prior]);
    requireThat(target && last && BigInt(target.release_number)<BigInt(last.release_number),'Choose an earlier published release.',409);
    requireThat(!p.locked_by_rollback,'Resolve the current rollback before another rollback.',409);
    snapshot=target.snapshot;
  }else snapshot=await current(q,list,p);
  const r=await q(`INSERT INTO releases(snapshot,checksum,created_by,rollback_of_release_id,restored_from_release_id,rollback_reason)
    VALUES($1,$2,$3,$4,$5,$6) RETURNING release_id,release_number,checksum`,
    [JSON.stringify(snapshot),rowHash(snapshot),actor,prior?last.release_id:null,prior||null,prior?'Restore '+prior:null]);
  await log(q,actor,prior?'prepare rollback':'prepare','release',r.release_id);
  return r;
});
async function verify(q,list,id,checksum){
  await lock(q);
  const p=await state(q);
  const r=await q("SELECT * FROM releases WHERE release_id=$1 AND status='prepared' FOR UPDATE",[id]);
  const last=await latest(q);
  requireThat(r && r.checksum===checksum && rowHash(r.snapshot)===checksum &&
    (!last || BigInt(r.release_number)>BigInt(last.release_number)), 'Release is stale. Prepare again.',409);
  if(r.rollback_of_release_id){
    requireThat(!p.locked_by_rollback && last?.release_id===r.rollback_of_release_id,'Rollback no longer available.',409);
  }else{
    requireThat(rowHash(await current(q,list,p))===checksum,'Catalogue changed. Prepare again.',409);
  }
  return {r,p};
}
export const check=(id,checksum,actor)=>transaction(async(q,list)=>{
  const {p,r}=await verify(q,list,id,checksum);
  await q(`INSERT INTO staging_checks(release_id,revision,checksum,checked_by) VALUES($1,$2,$3,$4)
    ON CONFLICT(release_id) DO UPDATE SET revision=excluded.revision,checksum=excluded.checksum,
    checked_by=excluded.checked_by,checked_at=clock_timestamp()`,[id,p.revision,checksum,actor]);
  await log(q,actor,r.rollback_of_release_id?'check rollback':'check website','release',id);
  return {ok:true};
});
export const publish=(id,checksum,actor,deliver)=>transaction(async(q,list)=>{
  const {r,p}=await verify(q,list,id,checksum);
  requireThat(await q('SELECT 1 FROM staging_checks WHERE release_id=$1 AND revision=$2 AND checksum=$3',
    [id,p.revision,checksum]),'Check the website or rollback snapshot first.',409);
  await deliver(r);
  await q("UPDATE releases SET status='published',published_at=now(),approved_at=now(),approved_by=$2 WHERE release_id=$1",[id,actor]);
  if(r.rollback_of_release_id)
    await q('UPDATE publishing_state SET locked_by_rollback=$1,locked_at=clock_timestamp(),locked_revision=revision,revision=revision+1',[id]);
  else await q('UPDATE publishing_state SET locked_by_rollback=NULL,locked_at=NULL,locked_revision=NULL,revision=revision+1');
  await log(q,actor,r.rollback_of_release_id?'rollback':'publish','release',id);
  return {release_id:id,status:'published'};
});
