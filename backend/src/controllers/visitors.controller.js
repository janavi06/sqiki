import { update } from '../services/visitors.service.js';
export const me = (req, res) => res.json(req.visitor);
export const edit = async (req, res) => res.json(await update(req.visitor, req.input.fullName));
