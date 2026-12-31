// One-time load of the league's shortlist. Skips anything already on the map.
import { findPlace } from '../lib/cities.js';
import { addPlace } from '../lib/store.js';
const ids = ["6167865","p-banff","3522507","5391811","4671654","p-rocky-mountain","5419384","p-glacier","p-yellowstone","p-grand-teton","s-hawaii","5263045","4152872","4164138","4644585","4453066","4574324","4221552","4887398","3435910","3674962","3451190","c-UY","3871336","c-BZ","c-PA","c-NI","c-DO","c-BS","c-JM","c-BB","c-PR","2267057","x-madeira","2643743","2988507","c-IS","c-IE","x-tenerife","c-MA","2673730","c-NO","2618425","2759794","3173435","2950159","2800866","2761369","3054643","3067696","756135"];
const notes = { 4152872: 'NASCAR, Florida', 4671654: 'Lake Travis, Texas' };
if (process.env.VERCEL_ENV === 'production' || process.env.STORE === 'memory') {
  let added = 0, total = 0;
  for (const id of ids) {
    const { ok, past, ...place } = findPlace(id);
    if (!ok) throw new Error('Not allowed: ' + id);
    if (notes[id]) place.country = notes[id];
    const r = await addPlace({ ...place, addedAt: Date.now() });
    added += r.added ? 1 : 0;
    total = r.places.length;
  }
  console.log('Added ' + added + ', now ' + total + ' places');
}
