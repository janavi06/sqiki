import { randomUUID, randomInt, createHmac, timingSafeEqual } from 'node:crypto';
import '../config/env.js';
import { deliver, smsSettings } from '../config/otpProvider.js';
import { requireThat } from '../lib/errors.js';
import { token, digest } from '../lib/token.js';
import * as repo from '../repositories/auth.repo.js';
const secret = process.env.OTP_SECRET || '';
function hash(id, code) {
  requireThat(secret.length >= 32, 'Configure OTP_SECRET', 503);
  return createHmac('sha256', secret)
    .update(id + ':' + code)
    .digest('hex');
}
export async function send({ phoneNumber, purpose }) {
  const settings = smsSettings(phoneNumber);
  const challengeId = randomUUID();
  const code = String(randomInt(100000, 1000000));
  await repo.issue(phoneNumber, purpose, challengeId, hash(challengeId, code));
  try {
    await deliver(phoneNumber, code, settings);
  } catch (error) {
    await repo.expire(challengeId);
    throw error;
  }
  return { challengeId, expiresIn: repo.validitySeconds, resendAfter: 60 };
}
export async function verify({ challengeId, otp }) {
  const key = token(),
    expected = hash(challengeId, otp);
  const visitor = await repo.redeem(
    challengeId,
    (h) => h.length === 64 && timingSafeEqual(Buffer.from(h), Buffer.from(expected)),
    digest(key),
  );
  requireThat(visitor, 'Invalid or expired challenge', 401);
  return { visitor, key };
}
export { revoke, session } from '../repositories/auth.repo.js';
