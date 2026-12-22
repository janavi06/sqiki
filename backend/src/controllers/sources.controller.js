import * as service from '../services/sources.service.js';
import { id } from '../middleware/validate.js';

export const list = async (req, res) => res.json(await service.list());
export const get = async (req, res) => res.json(await service.find(id.parse(req.params.id)));
export const discover = async (req, res) => res.json(await service.discover());
export async function connect(req, res) {
  const row = await service.connect(req.input.sheetId, req.admin.admin_id);
  res.status(201).json(row);
}

import * as workflow from '../repositories/workflow.repo.js';
import {env} from '../config/env.js';
export const overview = async (req,res) => res.json({
  environment:env.APP_ENV, hospitals:await workflow.hospitals()
});
export const activity = async (req,res) => res.json(await workflow.activity());
export const hospital = async (req,res) => res.json(await workflow.hospitalDecision(
  id.parse(req.params.id),req.input,req.admin.admin_id));
