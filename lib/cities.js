import raw from '../data/cities.js';
import rawCountries from '../data/countries.js';
import rawStates from '../data/states.js';
import rawParks from '../data/parks.js';
import { REGION_OF } from './regions.js';
import { isPastCity, PAST_COUNTRIES } from './past.js';

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

export const normalize = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ı/g, 'i').replace(/þ/g, 'th').replace(/ð/g, 'd').replace(/[ʻʼ’‘'`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/\bsaint\b/g, 'st');

// Rows are already sorted with the best-known places first.
const cities = raw.split('\n').map((line) => {
  const [id, name, state, code, lat, lng, hours, ok] = line.split('|');
  const city = { id, name, state, code, lat: +lat, lng: +lng, hours: +hours, ok: ok === '1', key: normalize(name) };
  if (isPastCity(city)) Object.assign(city, { ok: false, past: true });
  return city;
});
const byId = new Map(cities.map((c) => [c.id, c]));
const placeKeys = new Map(); // country or state name -> searchable form
const placeKey = (label) => {
  if (!placeKeys.has(label)) placeKeys.set(label, normalize(label));
  return placeKeys.get(label);
};

const ALIASES = { 'washington dc': 'washington d c', vegas: 'las vegas', cabo: 'cabo san lucas', nyc: 'new york city', dc: 'washington d c', nola: 'new orleans', la: 'los angeles', sf: 'san francisco', aruba: 'oranjestad', curacao: 'willemstad', 'grand cayman': 'george town', 'ambergris caye': 'san pedro belize', marrakech: 'marrakesh', 'turks and caicos': 'providenciales' };

const present = (c) => ({
  id: c.id,
  name: c.name,
  country: c.code === 'US' ? c.state || 'United States' : c.state ? `${c.state}, ${countryNames.of(c.code)}` : countryNames.of(c.code),
  region: REGION_OF[c.code] ?? null,
  lat: c.lat,
  lng: c.lng,
  hours: c.hours,
  ok: c.ok,
  past: c.past,
});

// Bigger areas, for people who haven't picked a city: countries, US states, national parks.
// Ids look like "c-PT", "s-hawaii" and "p-zion".
const slug = (name) => normalize(name).replace(/ /g, '-');
const areas = [
  ...rawCountries.split('\n').map((line) => {
    const [code, lat, lng, hours, hoursMax, ok] = line.split('|');
    const past = PAST_COUNTRIES.has(code) || undefined;
    return { id: `c-${code}`, kind: 'country', name: countryNames.of(code), where: 'Anywhere', code, lat, lng, hours, hoursMax, ok: ok === '1' && !past, past };
  }),
  // Not in the country list, but people will search for it.
  { id: 'c-GB-SCT', kind: 'country', name: 'Scotland', where: 'United Kingdom', code: 'GB', lat: 56.8, lng: -4.2, hours: 8, hoursMax: 8, ok: false, past: true },
  ...rawStates.split('\n').map((line) => {
    const [name, lat, lng, hours, hoursMax] = line.split('|');
    return { id: `s-${slug(name)}`, kind: 'state', name, where: 'Anywhere in the state', code: 'US', lat, lng, hours, hoursMax, ok: true };
  }),
  ...rawParks.split('\n').map((line) => {
    const [name, where, code, lat, lng, hours] = line.split('|');
    return { id: `p-${slug(name)}`, kind: 'park', name, where, code, lat, lng, hours, hoursMax: hours, ok: true };
  }),
].map((a) => ({ ...a, lat: +a.lat, lng: +a.lng, hours: +a.hours, hoursMax: +a.hoursMax, key: normalize(a.name) }));
const areaById = new Map(areas.map((a) => [a.id, a]));
const parks = areas.filter((a) => a.kind === 'park');
const AREA_ALIASES = { usa: 'c-US', us: 'c-US', america: 'c-US', uk: 'c-GB', england: 'c-GB', wales: 'c-GB', britain: 'c-GB', 'great britain': 'c-GB', holland: 'c-NL', 'czech republic': 'c-CZ', turkey: 'c-TR', 'ivory coast': 'c-CI', 'dr congo': 'c-CD', drc: 'c-CD', 'the bahamas': 'c-BS', 'st barts': 'c-BL', smokies: 'p-great-smoky-mountains', iguacu: 'p-iguazu-falls', thingvellir: 'p-thingvellir' };

const presentArea = ({ id, kind, name, where, code, lat, lng, hours, hoursMax, ok, past }) => ({
  id, kind, name, country: kind === 'park' ? `National park, ${where}` : where, region: REGION_OF[code] ?? null, lat, lng, hours, hoursMax, ok, past,
});

const allowedFirst = (list) => [...list.filter((a) => a.ok), ...list.filter((a) => !a.ok)];
const parksIn = (area) => parks.filter((p) => (area.id === 'c-US' ? p.code === 'US' : area.kind === 'country' ? p.code === area.code : p.code === 'US' && p.where.includes(area.name)));

function searchAreas(q) {
  const exact = allowedFirst(areas.filter((a) => a.key === q || a.id === AREA_ALIASES[q]));
  const starts = allowedFirst(areas.filter((a) => !exact.includes(a) && a.key.startsWith(q)));
  const within = q.length > 3 ? allowedFirst(areas.filter((a) => !exact.includes(a) && !starts.includes(a) && ` ${a.key}`.includes(` ${q}`))) : [];
  return { exact, near: [...starts, ...within].slice(0, 5) };
}

/** Finds a city, country, state or park by id. */
export const findPlace = (id) => {
  if (areaById.has(String(id))) return presentArea(areaById.get(String(id)));
  const c = byId.get(String(id));
  return c ? present(c) : null;
};

/** Countries, states and parks first, then cities. */
export function searchPlaces(query, limit = 14) {
  let q = normalize(String(query).slice(0, 80));
  if (q.length < 2) return [];
  // "national parks", "utah national parks", "zion national park"
  const parkSearch = /\bnational parks?\b/.test(q);
  if (parkSearch) {
    const rest = q.replace(/\bnational parks?\b/, '').replace(/\b(in|the|us|usa)\b/g, '').trim().replace(/ +/g, ' ');
    const hits = parks.filter((p) => ` ${p.key} ${normalize(p.where)}`.includes(` ${rest}`));
    if (hits.length) return hits.map(presentArea);
    q = rest;
    if (q.length < 2) return [];
  }
  const { exact, near } = searchAreas(q);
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
  // Typing the full name of a country or state lists its own parks and cities first
  // (not for places that are off limits).
  const home = exact.find((a) => a.kind !== 'park' && a.ok);
  const mine = (c) => c.code === home.code && (home.kind === 'country' || c.state === home.name);
  const matches = tiers.flat();
  const hits = home ? [...cities.filter(mine).slice(0, limit), ...matches.filter((c) => !mine(c))] : matches;
  const nearby = home ? parksIn(home).filter((p) => !exact.includes(p)).slice(0, 5) : [];
  const more = near.filter((a) => !nearby.includes(a));
  // An exact city name ("Lima") outranks areas that merely start the same way.
  const named = home ? tiers[0].filter((c) => c.ok && !mine(c)).slice(0, 2) : tiers[0].slice(0, 5);
  const rows = [
    ...exact.map(presentArea), ...nearby.map(presentArea), ...named.map(present),
    ...more.map(presentArea), ...hits.filter((c) => !named.includes(c)).map(present),
  ];
  return rows.slice(0, limit);
}
