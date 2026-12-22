import * as service from '../services/imports.service.js';
import { id } from '../middleware/validate.js';
export async function create(req, res) {
  const batch = await service.syncSheet(req.input.sourceSheetId, {
    stage: true,
    actor: req.admin.admin_id,
  });
  res
    .location('/api/admin/imports/' + batch.run)
    .status(201)
    .json(batch);
}
export const list = async (req, res) => res.json(await service.history());
export const get = async (req, res) => res.json(await service.get(id.parse(req.params.id)));
export const errors = async (req, res) => res.json(await service.errors(id.parse(req.params.id)));
