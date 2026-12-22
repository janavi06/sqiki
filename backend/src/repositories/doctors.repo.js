import {all} from './database.repo.js';
export const catalog=(id=null,visitor=null,limit=null)=>all(`
 SELECT d.doctor_id AS "doctorId",h.hospital_name hospital,d.doctor_name AS "doctorName",
 d.experience_years::float AS "experienceYears",d.experience_display AS "experienceDisplay",
 d.photo_url AS "photoUrl",d.expertise,d.awards,
 (SELECT jsonb_agg(jsonb_build_object('course',qualification,'institution',institution,'year',passing_year)
 ORDER BY qualification_order) FROM doctor_qualifications WHERE doctor_id=d.doctor_id) qualifications,
 jsonb_agg(jsonb_build_object('branchId',b.branch_id::text,'branchName',b.branch_name,
 'branchArea',b.branch_area,'city',b.city,'state',b.state,'department',p.department,
 'designation',p.designation,'speciality',p.speciality,'workingAt',p.working_at,
 'domesticContact',p.appointment_contact_domestic,'internationalContact',p.appointment_contact_international,
 'profileUrl',l.profile_url,'sourceName',p.source_name,'sourceUrl',p.source_url) ORDER BY p.practice_id) practices
 FROM doctors d JOIN hospitals h USING(hospital_id)
 JOIN doctor_practices p ON p.doctor_id=d.doctor_id JOIN branches b ON b.branch_id=p.branch_id
 LEFT JOIN doctor_profile_links l ON l.profile_link_id=p.profile_link_id
 WHERE d.is_active AND h.is_active AND p.is_active AND b.is_active
 AND ($1::bigint IS NULL OR d.doctor_id=$1)
 AND ($2::bigint IS NULL OR EXISTS(SELECT FROM shortlists s WHERE s.doctor_id=d.doctor_id AND s.visitor_id=$2))
 GROUP BY d.doctor_id,h.hospital_name ORDER BY d.doctor_id LIMIT $3::integer`,[id,visitor,limit]);
