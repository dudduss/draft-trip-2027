import raw from '../data/cities.js';
import rawCountries from '../data/countries.js';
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

// Whole countries, for people who haven't picked a city. Ids look like "c-PT".
const countries = rawCountries.split('\n').map((line) => {
  const [code, lat, lng, hours, hoursMax, ok] = line.split('|');
  const name = countryNames.of(code);
  return { id: `c-${code}`, name, code, lat: +lat, lng: +lng, hours: +hours, hoursMax: +hoursMax, ok: ok === '1', key: normalize(name) };
});
const countryById = new Map(countries.map((c) => [c.id, c]));
const COUNTRY_ALIASES = { usa: 'US', us: 'US', america: 'US', uk: 'GB', england: 'GB', scotland: 'GB', wales: 'GB', britain: 'GB', 'great britain': 'GB', holland: 'NL', 'czech republic': 'CZ', turkey: 'TR', 'ivory coast': 'CI', 'dr congo': 'CD', drc: 'CD', 'the bahamas': 'BS', 'st barts': 'BL', 'virgin islands': 'VI' };

const presentCountry = ({ id, name, code, lat, lng, hours, hoursMax, ok }) => ({
  id, kind: 'country', name, country: 'Anywhere', region: REGION_OF[code] ?? null, lat, lng, hours, hoursMax, ok,
});

function searchCountries(q) {
  const exact = countries.filter((c) => c.key === q || c.code === COUNTRY_ALIASES[q]);
  const starts = countries.filter((c) => !exact.includes(c) && c.key.startsWith(q));
  const within = q.length > 3 ? countries.filter((c) => !exact.includes(c) && !starts.includes(c) && ` ${c.key}`.includes(` ${q}`)) : [];
  const allowedFirst = (list) => [...list.filter((c) => c.ok), ...list.filter((c) => !c.ok)];
  return [...exact, ...allowedFirst(starts), ...allowedFirst(within)].slice(0, 4).map(presentCountry);
}

/** Finds a city or a whole country by id. */
export const findPlace = (id) => {
  if (countryById.has(String(id))) return presentCountry(countryById.get(String(id)));
  const c = byId.get(String(id));
  return c ? present(c) : null;
};

/** Countries first, then cities. */
export function searchPlaces(query, limit = 14) {
  let q = normalize(String(query).slice(0, 80));
  if (q.length < 2) return [];
  const typed = q;
  const found = searchCountries(q);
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
  // Typing a country's full name lists that country's own cities first
  // (not for ones that are too far, so "georgia" still finds Atlanta).
  const first = found[0]?.id.slice(2);
  const home = first && found[0].ok && (COUNTRY_ALIASES[typed] === first || normalize(found[0].name) === typed) ? first : null;
  const hits = home
    ? [...cities.filter((c) => c.code === home).slice(0, limit), ...tiers.flat().filter((c) => c.code !== home)]
    : tiers.flat();
  return [...found, ...hits.map(present)].slice(0, limit);
}
