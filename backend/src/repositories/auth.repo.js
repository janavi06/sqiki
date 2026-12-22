import { one, transaction } from './database.repo.js';
import { requireThat } from '../lib/errors.js';
export const validitySeconds = 600;
export const expire = challenge =>
  one('UPDATE otp_codes SET expires_at=now() FROM otp_requests r WHERE r.otp_id=otp_codes.otp_id AND r.challenge=$1', [challenge]);

export const issue = (phone, purpose, challenge, hash) =>
  transaction(async (q) => {
    await q('SELECT pg_advisory_xact_lock(hashtext($1))', [phone]);
    const existing = await q('SELECT visitor_id FROM visitors WHERE phone_number=$1',[phone]);
    if (purpose === 'signup') {
      requireThat(!existing, 'User already exists. Please log in to continue.', 409);
    } else {
      requireThat(existing, 'No account found. Please sign up to continue.', 404);
    }
    const stats = await q(
      `SELECT ceil(extract(epoch from greatest(max(created_at)+interval '60 seconds',
      (array_agg(created_at ORDER BY created_at DESC))[3]+interval '15 minutes')-now())) AS retry
    FROM otp_codes WHERE phone_number=$1 AND verified_at IS NULL AND created_at>now()-interval '15 minutes'`,
      [phone],
    );
    requireThat(!(Number(stats.retry)>0), 'Try again in ' + stats.retry + ' seconds.', 429);
    await q('UPDATE otp_codes SET expires_at=now() WHERE phone_number=$1 AND expires_at>now()', [phone]);
    const row = await q(
      "INSERT INTO otp_codes(phone_number,otp_hash,purpose,expires_at) VALUES($1,$2,$4,now()+make_interval(secs => $3)) RETURNING otp_id",
      [phone, hash, validitySeconds, purpose],
    );
    await q('INSERT INTO otp_requests(challenge,otp_id,full_name) VALUES($1,$2,$3)', [
      challenge,
      row.otp_id,
      null,
    ]);
  });
export const redeem = (challenge, valid, key) =>
  transaction(async (q) => {
    const row = await q(
      `SELECT * FROM otp_requests JOIN otp_codes USING(otp_id)
   WHERE challenge=$1 AND verified_at IS NULL AND expires_at>now() AND attempts<5 FOR UPDATE`,
      [challenge],
    );
    if (!row) return null;
    if (!valid(row.otp_hash)) {
      await q('UPDATE otp_codes SET attempts=attempts+1 WHERE otp_id=$1', [row.otp_id]);
      return null;
    }
    await q('UPDATE otp_codes SET verified_at=now() WHERE otp_id=$1', [row.otp_id]);
    let user = await q('SELECT * FROM visitors WHERE phone_number=$1', [row.phone_number]);

    if (row.purpose === 'login' && !user) return null;
    if (row.purpose === 'signup' && user) return null;
    if (row.purpose === 'signup')
      user = await q(
        'INSERT INTO visitors(phone_number,full_name,is_verified,consent_at) VALUES($1,$2,true,$3) RETURNING *',
        [row.phone_number, null,row.consent_at],
      );
    if (!user?.is_active) return null;
    await q('UPDATE visitors SET is_verified=true WHERE visitor_id=$1', [user.visitor_id]);
    await q(
      "INSERT INTO visitor_sessions(visitor_id,token_hash,expires_at) VALUES($1,$2,now()+interval '30 days')",
      [user.visitor_id, key],
    );
    return { visitorId: user.visitor_id, fullName: user.full_name };
  });
export const session = (key) =>
  one(
    `SELECT v.visitor_id,v.full_name,v.phone_number FROM visitor_sessions s
 JOIN visitors v USING(visitor_id) WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now() AND is_active AND is_verified`,
    [key],
  );
export const revoke = (key) =>
  one('UPDATE visitor_sessions SET revoked_at=now() WHERE token_hash=$1', [key]);
export const event = (value) => one('INSERT INTO visitor_events(event) VALUES($1)', [value]);
