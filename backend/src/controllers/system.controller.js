import * as service from '../services/system.service.js';
export async function receive(req, res) {
  const id = await service.receive(req);
  res.json({ id });
}
export async function record(req, res) {
  await service.event(req.input.event);
  res.status(204).end();
}
export async function health(req, res) {
  try {
    await service.check();
    res.json({ success: true, database: 'Connected' });
  } catch {
    res.status(503).json({ success: false, database: 'Unavailable' });
  }
}
