import { one } from './database.repo.js';
export const create = (name, email, password) =>
  one("INSERT INTO admin_users(full_name,email,password_hash,role) VALUES($1,$2,$3,'super_admin')", [
    name,
    email,
    password,
  ]);
export const find = (email) => one('SELECT * FROM admin_users WHERE email=$1 AND is_active', [email]);
export const save = (id, key) =>
  one("INSERT INTO admin_sessions VALUES($1,$2,now()+interval '8 hours')", [key, id]);
export const session = (key) =>
  one(
    `SELECT a.admin_id,a.email,a.full_name,a.role FROM admin_sessions s
  JOIN admin_users a USING(admin_id) WHERE token_hash=$1 AND expires_at>now() AND is_active`,
    [key],
  );
export const logout = (key) => one('DELETE FROM admin_sessions WHERE token_hash=$1', [key]);
