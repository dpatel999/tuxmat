async function json(url, init) {
  const res = await fetch(url, init);
  if (!res.ok && res.status !== 400) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export const getCatalog = () => json('/api/catalog'); // { vehicles, aliases }

export function getFit({ year, make, model }, options = {}, signal) {
  const params = new URLSearchParams({ year, make, model, ...options });
  return json(`/api/fit?${params}`, { signal });
}

export function postRequest(body) {
  return fetch('/api/requests', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then(async (res) => ({ ok: res.ok, ...(await res.json()) }));
}
