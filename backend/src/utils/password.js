import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await deriveKey(password, salt, 64, options);
  return ['scrypt-v1', salt.toString('hex'), hash.toString('hex')].join(':');
}

export async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' ||
      !/^scrypt-v1:[0-9a-f]{32}:[0-9a-f]{128}$/.test(storedHash)) return false;
  const [, salt, hash] = storedHash.split(':');
  const actual = await deriveKey(password, Buffer.from(salt, 'hex'), 64, options);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}
