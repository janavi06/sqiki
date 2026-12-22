import { one } from './database.repo.js';
export const rename = (id, name) =>
  one(
    `UPDATE visitors SET full_name=$2, updated_at=now()
  WHERE visitor_id=$1 AND is_active AND is_verified RETURNING visitor_id,full_name,phone_number`,
    [id, name],
  );
