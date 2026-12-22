import { rename } from '../repositories/visitors.repo.js';
import { requireThat } from '../lib/errors.js';
export async function update(visitor, name) {
  const row = await rename(visitor.visitor_id, name);
  requireThat(row, 'Inactive account', 403);
  return row;
}
