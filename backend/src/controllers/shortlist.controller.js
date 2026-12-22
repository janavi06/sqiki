import * as service from '../services/shortlist.service.js';
import { id } from '../middleware/validate.js';
const who = (req) => req.visitor.visitor_id;
export const list = async (req, res) => res.json(await service.list(who(req)));
export const merge = async (req, res) => res.json(await service.merge(who(req), req.input.doctorIds));
export async function add(req, res) {
  const doctorId = id.parse(req.params.doctorId ?? req.input?.doctorId);
  const created = await service.add(who(req), doctorId);
  res.status(created ? 201 : 200).json({ doctorId, created });
}
export async function remove(req, res) {
  await service.drop(who(req), id.parse(req.params.doctorId));
  res.status(204).end();
}
