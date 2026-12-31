import { searchPlaces } from '../lib/cities.js';
import { send } from '../lib/http.js';

export default function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams.get('q') ?? '';
  send(res, 200, { results: searchPlaces(q) }, 'public, max-age=300, s-maxage=3600');
}
