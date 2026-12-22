import { doctors } from './doctors.service.js';
import { save, remove } from '../repositories/shortlist.repo.js';
import { requireThat } from '../lib/errors.js';
export const list = (visitor) => doctors(null, visitor);
export const drop = remove;
export const merge = (visitor, ids) => save(visitor, [...new Set(ids)]);
export async function add(visitor, id) {
  const [doctor] = await doctors(id);
  requireThat(doctor, 'Doctor not found', 404);
  return (await save(visitor, [id])).length > 0;
}
