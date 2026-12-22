import * as repo from '../repositories/adminAuth.repo.js';
import { verify } from '../lib/hash.js';
import { token, digest } from '../lib/token.js';
import { requireThat } from '../lib/errors.js';
export async function authenticate({ email, password }) {
  const admin = await repo.find(email.toLowerCase());
  requireThat(await verify(password, admin?.password_hash ?? ('scrypt-v1:'+'0'.repeat(32)+':'+'0'.repeat(128))) && admin, 'Invalid credentials', 401);
  const key = token();
  await repo.save(admin.admin_id, digest(key));
  return key;
}
export { logout } from '../repositories/adminAuth.repo.js';
