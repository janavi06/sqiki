import { createHash } from 'node:crypto';

// JSONB key order can differ from JavaScript insertion order.
export function canonical(value) {
  return JSON.stringify(value, (_, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.keys(item)
        .sort()
        .map((k) => [k, item[k]]),
    );
  });
}

export function rowHash(value) {
  return createHash('sha256').update(canonical(value)).digest('hex');
}
