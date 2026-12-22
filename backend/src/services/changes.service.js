import { review, pending, find } from '../repositories/changes.repo.js';
import { requireThat } from '../lib/errors.js';
export const list = pending;
export async function get(id) {
  const change = await find(id);
  requireThat(change, 'Change not found', 404);
  return change;
}
export function decide(ids, input, actor) {
  return review([...new Set(ids)], input.status === 'approved', actor, input.comment);
}
