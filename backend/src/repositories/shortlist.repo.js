import { all, one } from './database.repo.js';
export const save = (visitor, ids) =>
  all(
    `INSERT INTO shortlists(visitor_id,doctor_id)
 SELECT $1,doctor_id FROM doctors WHERE doctor_id=ANY($2::bigint[]) AND is_active
 ON CONFLICT DO NOTHING RETURNING doctor_id`,
    [visitor, ids],
  );
export const remove = (visitor, id) =>
  one('DELETE FROM shortlists WHERE visitor_id=$1 AND doctor_id=$2', [visitor, id]);
