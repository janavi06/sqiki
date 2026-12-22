import * as service from '../services/releases.service.js';
import { releaseId } from '../validators/releases.model.js';
export const list = async (req, res) => res.json(await service.history());
export const get = async (req, res) => res.json(await service.get(releaseId.parse(req.params.id)));
export const preview = async (req, res) => res.json(await service.preview());
export async function create(req, res) {
  const prior = releaseId.optional().parse(req.params.id);
  const row = await service.prepare(req.admin.admin_id, prior);
  res
    .location('/api/admin/releases/' + row.release_id)
    .status(201)
    .json(row);
}
export async function publish(req, res) {
  const id = releaseId.parse(req.params.id);
  res.json(await service.publish(id, req.input.checksum, req.admin.admin_id));
}
export const check=async(req,res)=>res.json(await service.check(releaseId.parse(req.params.id),req.input.checksum,req.admin.admin_id));
