import { doctors } from '../services/doctors.service.js';
import * as service from '../services/doctors.service.js';
import { schema } from '../validators/doctors.model.js';
import { id } from '../middleware/validate.js';
export const list = async (req, res) => res.json(await service.list(schema.parse(req.query)));
export const filters = async (req, res) => res.json(await service.filters());
export const get = async (req, res) =>
  res.json(
    await service.detail(id.parse(req.params.doctorId), id.optional().parse(req.params.branchId)),
  );
export async function directory(req, res) {
  const limit = req.query.limit === undefined ? null : schema.shape.limit.parse(req.query.limit);
  res.json(await doctors(null, null, limit));
}
