export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(path, { method, ...(method !== 'GET' && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }) });
  } catch {
    throw Object.assign(new Error('The tutor is not running. Start it again with "npm start", then retry.'), { status: 0 });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || 'Something went wrong.'), { status: res.status });
  return data;
}
