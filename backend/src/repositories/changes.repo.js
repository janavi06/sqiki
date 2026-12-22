import {log,bump} from './workflow.repo.js';
import {rowHash} from '../lib/rowHash.js';
import { all, transaction } from './database.repo.js';
import { requireThat } from '../lib/errors.js';
import { canonical } from '../lib/rowHash.js';

export const pending = () =>
  all(`SELECT c.change_request_id,c.action_type,c.sheet_sr_no,c.source_sheet_id,
 c.new_data->>'doctorName' doctor_name,c.new_data->'practices'->0->>'department' department,
 jsonb_array_length(c.new_data->'branches') branches,t.tab_name,
 coalesce(w.warnings,0) warnings,
 (t.is_active AND h.is_active AND c.import_run_sheet_id=(SELECT max(s.import_run_sheet_id)
 FROM import_run_sheets s WHERE s.source_sheet_id=c.source_sheet_id AND s.status='completed')) AS current_batch
 FROM change_requests c JOIN source_sheets t USING(source_sheet_id) JOIN hospitals h USING(hospital_id) LEFT JOIN (SELECT import_run_sheet_id,raw_data->>'serial' serial,count(*) warnings FROM import_errors WHERE raw_data->>'level'='warning' GROUP BY 1,2) w ON w.import_run_sheet_id=c.import_run_sheet_id AND w.serial=c.sheet_sr_no WHERE review_status='pending' ORDER BY change_request_id`);

// Used by staging approvals and authenticated production snapshot installation.
export async function apply(q, source, sr, data) {
  const { source_sheet_id: s, hospital_id: h } = source;
  const {doctor_id:id}=await q(`
    INSERT INTO doctors(hospital_id,source_sheet_id,sheet_sr_no,doctor_name,experience_years,
      experience_display,registration_id,photo_url,expertise,awards)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT(source_sheet_id,sheet_sr_no) DO UPDATE SET
      doctor_name=excluded.doctor_name,experience_years=excluded.experience_years,
      experience_display=excluded.experience_display,registration_id=excluded.registration_id,
      photo_url=excluded.photo_url,expertise=excluded.expertise,awards=excluded.awards,
      is_active=true,updated_at=now() RETURNING doctor_id`,
    [h,s,sr,data.doctorName,data.experienceYears,data.experienceDisplay,data.registrationId,
      data.photoUrl,data.expertise,data.awards]);
  // Replace only child rows in the surrounding transaction. Doctor IDs remain stable.
  await q('DELETE FROM doctor_practices WHERE doctor_id=$1',[id]);
  await q('DELETE FROM doctor_profile_links WHERE doctor_id=$1',[id]);
  const branches=new Map(), links=new Map();
  for(const b of data.branches){
    const row=await q(`INSERT INTO branches(hospital_id,branch_name,branch_area,city,state)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(hospital_id,branch_name,branch_area,city,state)
      DO UPDATE SET is_active=true RETURNING branch_id`,[h,b.branchName,b.branchArea??'',b.city,b.state]);
    branches.set(b.branchKey,row.branch_id);
  }
  for(const l of data.profileLinks){
    const row=await q('INSERT INTO doctor_profile_links(doctor_id,profile_url) VALUES($1,$2) RETURNING profile_link_id',[id,l.url]);
    links.set(l.url,row.profile_link_id);
  }
  for(const r of data.practices){
    const m=r.source;
    await q(`INSERT INTO doctor_practices(doctor_id,hospital_id,branch_id,profile_link_id,
      department,speciality,designation,working_at,appointment_contact_domestic,
      appointment_contact_international,emergency_contact,url_type,source_name,source_url,
      source_updated_at,last_checked) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [id,h,branches.get(r.branchKey),links.get(r.profileUrl),r.department,r.speciality,r.designation,
       r.workingAt,r.domesticContact,r.internationalContact,r.emergencyContact,m.urlType,
       m.sourceName,m.sourceUrl,m.updatedDate,m.lastChecked]);
  }
  await q('DELETE FROM doctor_qualifications WHERE doctor_id=$1', [id]);
  for (const [i, item] of data.qualifications.entries())
    await q(
      'INSERT INTO doctor_qualifications(doctor_id,qualification,institution,passing_year,qualification_order) VALUES($1,$2,$3,$4,$5)',
      [id, item.course, item.institution, item.year, i + 1],
    );
  return id;
}

export const review = (ids, approve, admin, comment) =>
  transaction(async (q) => {
    await q('SELECT pg_advisory_xact_lock(815216)');
    for (const id of ids) {
      const source = await q(
        `SELECT s.* FROM source_sheets s JOIN change_requests c USING(source_sheet_id)
      WHERE c.change_request_id=$1 FOR UPDATE OF s`,
        [id],
      );
      const c = await q(
        "SELECT * FROM change_requests WHERE change_request_id=$1 AND review_status='pending' FOR UPDATE",
        [id],
      );
      requireThat(c, 'Pending change missing', 409);
      let doctor = c.doctor_id;
      if(!approve) await q(`INSERT INTO doctor_review_state(source_sheet_id,sheet_sr_no,observed_fingerprint,rejected_at)
        VALUES($1,$2,$3,now()) ON CONFLICT(source_sheet_id,sheet_sr_no) DO UPDATE SET
        observed_fingerprint=excluded.observed_fingerprint,rejected_at=now()`,[c.source_sheet_id,c.sheet_sr_no,rowHash(c.new_data)]);
      await log(q,admin,approve?'approve':'reject','change',id,comment);
      if (approve) {
        const latest = await q(
          'SELECT max(import_run_sheet_id) AS id FROM import_run_sheets WHERE source_sheet_id=$1 AND status=\'completed\'',
          [source.source_sheet_id],
        );
        requireThat(
          source.is_active && await q('SELECT 1 FROM hospitals WHERE hospital_id=$1 AND is_active',[source.hospital_id]) &&
            latest.id === c.import_run_sheet_id &&
            ['new', 'update'].includes(c.action_type),
          'Stale or unsupported proposal',
          409,
        );
        const existing = await q(
          `SELECT (SELECT new_data FROM change_requests a WHERE a.doctor_id=doctors.doctor_id AND a.review_status='approved' ORDER BY reviewed_at DESC,change_request_id DESC LIMIT 1) AS baseline FROM doctors WHERE source_sheet_id=$1 AND sheet_sr_no=$2 FOR UPDATE`,
          [source.source_sheet_id, c.sheet_sr_no],
        );
        requireThat(
          c.action_type === 'new'
            ? !existing
            : existing && canonical(existing.baseline) === canonical(c.old_data),
          'Baseline changed',
          409,
        );
        doctor = await apply(q, source, c.sheet_sr_no, c.new_data);
      }
      await q(
        `UPDATE change_requests SET review_status=$2,reviewed_by=$3,review_comments=$4,
      reviewed_at=now(),doctor_id=$5 WHERE change_request_id=$1`,
        [id, approve ? 'approved' : 'rejected', admin, comment, doctor],
      );
    }
    if(approve) await bump(q);
    return { processed: ids.length };
  });
import { one } from './database.repo.js';
export const find = (id) => one('SELECT * FROM change_requests WHERE change_request_id=$1', [id]);
