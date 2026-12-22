import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { requireThat } from './errors.js';
import { canonical } from './rowHash.js';
function sign(kind, msg) {
  const secret = process.env[kind + '_SECRET'];
  requireThat(secret?.length >= 32, 'Integration secret missing', 503);
  return createHmac('sha256', secret)
    .update(kind + canonical(msg))
    .digest('hex');
}
export function authenticate(kind, req) {
  const msg = req.body;
  const given = req.get('x-sqiki-signature') || '';
  requireThat(
    msg &&
      Number.isSafeInteger(msg.time) &&
      Math.abs(Date.now() - msg.time) < 120000 &&
      /^[0-9a-f]{64}$/.test(given) &&
      timingSafeEqual(Buffer.from(given), Buffer.from(sign(kind, msg))),
    'Invalid internal message',
    401,
  );
  return msg;
}
export async function send(kind, payload) {
  const release = kind === 'RELEASE';
  const base = release ? process.env.PRODUCTION_URL : process.env.STAGING_URL;
  requireThat(base?.startsWith('https://'), 'Set target HTTPS URL', 503);
  const msg = { time: Date.now(), id: randomUUID(), payload };
  const result = await fetch(new URL(release ? '/internal/releases' : '/internal/visitor-copy', base), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
    body: JSON.stringify(msg),
    headers: { 'content-type': 'application/json', 'x-sqiki-signature': sign(kind, msg) },
  });
  requireThat(result.ok, 'Transfer failed. Check receiver before retrying.', 502);
  requireThat((await result.json()).id === msg.id, 'Missing acknowledgement', 502);
}
