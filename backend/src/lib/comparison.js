import { rowHash } from './rowHash.js';

// Compare with the last approved payload, retaining branch URLs absent in the legacy schema.
export function compareDoctor(doctor, { current, approved, pending }) {
  const same = (value) => value && rowHash(value) === rowHash(doctor);
  if (pending) {
    return same(pending.new_data) ? 'already_pending' : 'pending_conflict';
  }
  if (!current) return approved ? 'missing_catalog_record' : 'new';
  if (current.doctor_name.trim().toLowerCase() !== doctor.doctorName.trim().toLowerCase())
    return 'identity_review';
  if(current.registration_id && doctor.registrationId && current.registration_id!==doctor.registrationId) return 'identity_review';
  if (!approved) return 'baseline_review';
  return same(approved) ? 'unchanged' : 'update';
}
