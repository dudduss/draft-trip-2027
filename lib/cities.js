import raw from '../data/cities.js';
import { REGION_OF } from './regions.js';

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

export const normalize = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/\bsaint\b/g, 'st');

// Rows are already sorted with the best-known places first.
const cities = raw.split('\n').map((line) => {
  const [id, name, state, code, lat, lng, hours, ok] = line.split('|');
  return { id, name, state, code, lat: +lat, lng: +lng, hours: +hours, ok: ok === '1', key: normalize(name) };
});
const byId = new Map(cities.map((c) => [c.id, c]));
const placeKeys = new Map(); // country or state name -> searchable form
const placeKey = (label) => {
  if (!placeKeys.has(label)) placeKeys.set(label, normalize(label));
  return placeKeys.get(label);
};

const ALIASES = { vegas: 'las vegas', cabo: 'cabo san lucas', nyc: 'new york city', dc: 'washington', nola: 'new orleans', la: 'los angeles', sf: 'san francisco', aruba: 'oranjestad', curacao: 'willemstad', 'grand cayman': 'george town', 'ambergris caye': 'san pedro belize', marrakech: 'marrakesh', 'turks and caicos': 'providenciales' };

const present = (c) => ({
  id: c.id,
  name: c.name,
  country: c.code === 'US' ? c.state || 'United States' : c.state ? `${c.state}, ${countryNames.of(c.code)}` : countryNames.of(c.code),
  region: REGION_OF[c.code] ?? null,
  lat: c.lat,
  lng: c.lng,
  hours: c.hours,
  ok: c.ok,
});

export const findCity = (id) => {
  const c = byId.get(String(id));
  return c ? present(c) : null;
};

export function searchCities(query, limit = 12) {
  let q = normalize(String(query).slice(0, 80));
  if (q.length < 2) return [];
  q = ALIASES[q] ?? q;
  const words = q.split(' ');
  const tiers = [[], [], [], []];
  for (const c of cities) {
    if (c.key === q) tiers[0].push(c);
    else if (tiers[1].length < limit && c.key.startsWith(q)) tiers[1].push(c);
    else if (tiers[2].length < limit || tiers[3].length < limit) {
      const own = ` ${c.key}`;
      if (own.includes(` ${q}`)) {
        if (tiers[2].length < limit) tiers[2].push(c);
      } else if (tiers[3].length < limit) {
        const all = `${own} ${placeKey(countryNames.of(c.code))} ${c.state ? placeKey(c.state) : ''}`;
        if (words.every((w) => all.includes(` ${w}`))) tiers[3].push(c);
      }
    }
  }
  // Best-known places first within a tier, since rows are pre-sorted.
  return tiers.flat().slice(0, limit).map(present);
}
