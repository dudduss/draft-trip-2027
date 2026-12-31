// Places the league has already been. Edit this list to add next year's.
// If you add a country or region, its grey area on the map lives in public/map.json ("past").
export const PAST_COUNTRIES = new Set(['GT', 'CR']);
export const PAST_STATES = new Set(['GB|Scotland']);
// Cities cover everything within 25 km, so a suburb doesn't sneak in as a repeat.
const PAST_CITIES = [
  { name: 'Montréal', lat: 45.509, lng: -73.588 },
  { name: 'Lima', lat: -12.043, lng: -77.028 },
];
// Marked on the map with an x.
export const PAST_MARKS = [
  { name: 'Guatemala', lat: 15.6, lng: -90.3 },
  { name: 'Costa Rica', lat: 9.97, lng: -84.1 },
  { name: 'Scotland', lat: 56.8, lng: -4.2 },
  ...PAST_CITIES,
];

const near = (a, b) => {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6371 < 25;
};
export const isPastCity = (c) =>
  PAST_COUNTRIES.has(c.code) || PAST_STATES.has(`${c.code}|${c.state}`) || PAST_CITIES.some((p) => near(p, c));
