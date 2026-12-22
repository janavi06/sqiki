import { AppError, requireThat } from '../lib/errors.js';

export function smsSettings(phone) {
  requireThat(/^\+91[6-9]\d{9}$/.test(phone), 'Enter a valid Indian mobile number');
  const authkey = process.env.MSG91_AUTH_KEY?.trim();
  const templateId = process.env.MSG91_SMS_TEMPLATE_ID?.trim();
  requireThat(authkey && /^[a-f0-9]{24}$/i.test(templateId || ''), 'Configure MSG91 SMS', 503);
  return { authkey, templateId };
}

export async function deliver(phone, code, settings = smsSettings(phone)) {
  requireThat(/^\d{6}$/.test(code), 'Invalid SMS code', 500);
  try {
    const result = await fetch('https://control.msg91.com/api/v5/flow', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { authkey: settings.authkey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        template_id: settings.templateId,
        recipients: [{ mobiles: phone.slice(1), var1: code }]
      })
    });
    const response = await result.json();
    if (!result.ok || response?.type !== 'success') throw Error();
  } catch {
    throw new AppError('SMS request failed. Wait 60 seconds before retrying.', 503);
  }
}
