const base = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api';
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(base + path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Sqiki': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw Error('Unexpected server response. Check your API address.');
  }
  if (!response.ok) throw Error(data?.message || 'Request failed (' + response.status + ')');
  return data;
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Please try again.');
