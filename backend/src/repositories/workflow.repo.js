import { all, transaction } from './database.repo.js';
import { requireThat } from '../lib/errors.js';
export const lock = q => q('SELECT pg_advisory_xact_lock(815216)');
export const bump = q => q('UPDATE publishing_state SET revision=revision+1 WHERE singleton');
export const log = (q,actor,action,type,id,reason=null) =>
  q('INSERT INTO admin_audit_logs(actor_id,action,target_type,target_id,reason) VALUES($1,$2,$3,$4,$5)',
    [actor,action,type,String(id),reason]);
export const activity = () => all(`SELECT l.*,a.full_name FROM admin_audit_logs l
 JOIN admin_users a ON a.admin_id=l.actor_id ORDER BY audit_id DESC LIMIT 250`);
export const hospitals = () => all(`SELECT s.*,h.hospital_name,h.is_active hospital_active,
 (SELECT count(*) FROM doctors d WHERE d.source_sheet_id=s.source_sheet_id AND d.is_active) doctors,
 (SELECT count(*) FROM change_requests c WHERE c.source_sheet_id=s.source_sheet_id AND review_status='pending') pending,
 r.request_id,r.reason,r.action FROM source_sheets s JOIN hospitals h USING(hospital_id)
 LEFT JOIN hospital_change_requests r ON r.hospital_id=h.hospital_id AND r.status='pending'
 ORDER BY h.hospital_name`);
export function hospitalDecision(id,{action,reason,requestId},actor){
 return transaction(async q=>{
  await lock(q);
  const h=await q('SELECT * FROM hospitals WHERE hospital_id=$1 FOR UPDATE',[id]);
  requireThat(h,'Hospital unavailable',404);
  if(action==='request'){
   const change=h.is_active?'deactivate':'reactivate';
   await q('INSERT INTO hospital_change_requests(hospital_id,action,reason,requested_by) VALUES($1,$2,$3,$4)',[id,change,reason,actor]);
   await log(q,actor,'request '+change,'hospital',id,reason);
  }else{
   const r=await q(`UPDATE hospital_change_requests SET status=$1,reviewed_at=now(),reviewed_by=$2
     WHERE request_id=$3 AND hospital_id=$4 AND status='pending' RETURNING *`,[action,actor,requestId,id]);
   requireThat(r,'Request no longer pending',409);
   if(action==='approved'){
    await q('UPDATE hospitals SET is_active=$1 WHERE hospital_id=$2',[r.action==='reactivate',id]);
    await bump(q);
   }
   await log(q,actor,action+' '+r.action,'hospital',id,r.reason);
  }
  return {ok:true};
 });
}
