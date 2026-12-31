// All state is one Redis hash: city id -> place. HSETNX makes duplicates impossible,
// even when two people add the same city at the same moment.
const KEY = 'places';
const env = process.env;
const pick = (...suffixes) => {
  for (const s of suffixes) {
    if (env[s]) return env[s];
    const prefixed = Object.keys(env).find((k) => k.endsWith(`_${s}`) && env[k]);
    if (prefixed) return env[prefixed];
  }
};

export class NotConnected extends Error {}

const memory = new Map();
const useMemory = env.STORE === 'memory'; // local preview only, see dev.js

async function redis(...commands) {
  const url = pick('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
  const token = pick('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
  if (!url || !token) throw new NotConnected();
  const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Redis answered ${res.status}`);
  return (await res.json()).map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

export async function listPlaces() {
  let values;
  if (useMemory) values = [...memory.values()];
  else [values] = await redis(['HVALS', KEY]);
  return values.map((v) => JSON.parse(v)).sort((a, b) => a.addedAt - b.addedAt);
}

/** Returns true if added, false if the city was already there. */
export async function addPlace(place) {
  const value = JSON.stringify(place);
  if (useMemory) {
    if (memory.has(place.id)) return false;
    memory.set(place.id, value);
    return true;
  }
  const [added] = await redis(['HSETNX', KEY, place.id, value]);
  return added === 1;
}

/** Allows 40 adds per hour from one address, so a leaked link can't flood the map. */
export async function underLimit(address) {
  if (useMemory) return true;
  const key = `limit:${address}:${Math.floor(Date.now() / 3600000)}`;
  const [count] = await redis(['INCR', key], ['EXPIRE', key, 3600]);
  return count <= 40;
}
