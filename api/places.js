import { findCity } from '../lib/cities.js';
import { addPlace, listPlaces, underLimit, NotConnected } from '../lib/store.js';
import { send } from '../lib/http.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') return send(res, 200, { places: await listPlaces() });
    if (req.method !== 'POST') return send(res, 405, { error: 'Not allowed.' });

    const city = findCity(new URL(req.url, 'http://x').searchParams.get('id'));
    if (!city) return send(res, 400, { error: 'Pick a place from the search results.' });
    if (!city.ok) return send(res, 422, { error: `${city.name} is too far: ${city.hours} hours ahead of PST.` });

    const address = String(req.headers['x-forwarded-for'] ?? 'local').split(',')[0].trim();
    if (!(await underLimit(address))) return send(res, 429, { error: 'That is a lot of places. Try again in an hour.' });

    const { ok, ...place } = city;
    const added = await addPlace({ ...place, addedAt: Date.now() });
    return send(res, added ? 201 : 409, { added, id: city.id, places: await listPlaces() });
  } catch (err) {
    if (err instanceof NotConnected) {
      return send(res, 503, { error: 'Storage is not connected yet. Add Upstash Redis to this project in Vercel, then redeploy.' });
    }
    console.error(err);
    return send(res, 500, { error: "Can't reach the saved places right now. Try again in a minute." });
  }
}
