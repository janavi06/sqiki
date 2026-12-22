import * as service from '../services/changes.service.js';
import { id } from '../middleware/validate.js';
export const list = async (req, res) => res.json(await service.list());
export const get = async (req, res) => res.json(await service.get(id.parse(req.params.id)));
export async function decide(req, res) {
  const ids = req.input.ids ?? [id.parse(req.params.id)];
  res.json(await service.decide(ids, req.input, req.admin.admin_id));
}

export const action = (status) => async (req,res) => {
  req.input=decisionSchema.parse({...req.body,status});
  return decide(req,res);
};
import {decision as decisionSchema} from '../validators/changes.model.js';
