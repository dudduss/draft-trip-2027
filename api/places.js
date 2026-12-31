import { findPlace } from '../lib/cities.js';
import { addPlace, listPlaces, Full, NotConnected } from '../lib/store.js';
import { PAST_MARKS } from '../lib/past.js';
import { send } from '../lib/http.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') return send(res, 200, { places: await listPlaces(), past: PAST_MARKS });
    if (req.method !== 'POST') return send(res, 405, { error: 'Not allowed.' });

    const found = findPlace(new URL(req.url, 'http://x').searchParams.get('id'));
    if (!found) return send(res, 400, { error: 'Pick a place from the search results.' });
    if (found.past) return send(res, 422, { error: `The league has already been to ${found.name}.` });
    if (!found.ok) return send(res, 422, { error: `${found.name} is too far: ${found.hours} hours ahead of PST.` });

    const { ok, past, ...place } = found;
    const { added, places } = await addPlace({ ...place, addedAt: Date.now() });
    return send(res, added ? 201 : 409, { added, id: found.id, places });
  } catch (err) {
    if (err instanceof NotConnected) {
      return send(res, 503, { error: 'Storage is not connected yet. Connect a Blob store to this project in Vercel, then redeploy.' });
    }
    if (err instanceof Full) return send(res, 422, { error: 'The map is full.' });
    console.error(err);
    return send(res, 500, { error: "Can't reach the saved places right now. Try again in a minute." });
  }
}
