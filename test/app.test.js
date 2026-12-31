import test from 'node:test';
import assert from 'node:assert/strict';
process.env.STORE = 'memory';
const { searchPlaces } = await import('../lib/cities.js');
const { default: places } = await import('../api/places.js');

const call = async (method, id) => {
  let out = '';
  const res = { setHeader() {}, end(b) { out = b; } };
  await places({ method, url: `/api/places${id ? `?id=${id}` : ''}`, headers: {} }, res);
  return { status: res.statusCode, ...JSON.parse(out) };
};
const top = (q) => searchPlaces(q).find((p) => !p.kind);
const country = (q) => searchPlaces(q).find((p) => p.kind === 'country');

test('search finds the obvious place first', () => {
  for (const [q, name, region] of [
    ['cabo', 'Cabo San Lucas', 'North America'], ['vegas', 'Las Vegas', 'North America'], ['cancun', 'Cancún', 'North America'],
    ['roatan', 'Roatán', 'Central America'], ['san pedro belize', 'San Pedro', 'Central America'],
    ['punta cana', 'Punta Cana', 'Caribbean'], ['aruba', 'Oranjestad', 'Caribbean'], ['medellin', 'Medellín', 'South America'],
    ['lisbon', 'Lisbon', 'Europe'], ['marrakech', 'Marrakesh', 'Africa'],
  ]) assert.deepEqual([top(q)?.name, top(q)?.region], [name, region], q);
});

test('9 hours is allowed, 10 is not', () => {
  assert.equal(top('barcelona').ok, true);
  assert.equal(top('barcelona').hours, 9);
  assert.equal(top('kinshasa').ok, true);
  for (const q of ['cairo', 'cape town', 'santorini', 'helsinki', 'kyiv', 'tokyo']) assert.equal(top(q).ok, false, q);
});

test('adding, duplicates and rejects', async () => {
  const id = top('lisbon').id;
  assert.equal((await call('POST', id)).status, 201);
  assert.equal((await call('POST', id)).status, 409);
  assert.equal((await call('POST', top('tokyo').id)).status, 422);
  assert.equal((await call('POST', 'nope')).status, 400);
  assert.equal((await call('DELETE', id)).status, 405);
  assert.equal((await call('GET')).places.length, 1);
});

test('two people adding the same city at once makes one pin', async () => {
  const id = top('nashville').id;
  const s = (await Promise.all([call('POST', id), call('POST', id)])).map((r) => r.status).sort();
  assert.deepEqual(s, [201, 409]);
});

test('twelve people adding different cities at once all get saved', async () => {
  const before = (await call('GET')).places.length;
  const ids = ['austin', 'miami', 'medellin', 'nassau', 'dublin', 'rome', 'paris', 'accra', 'dakar', 'quito', 'cusco', 'oslo'].map((q) => top(q).id);
  const s = await Promise.all(ids.map((id) => call('POST', id)));
  assert.ok(s.filter((r) => r.status === 201).length >= 8);
  assert.equal((await call('GET')).places.length, before + s.filter((r) => r.status === 201).length);
});

test('whole countries can be added once, under the same time rule', async () => {
  for (const [q, name, region] of [
    ['portugal', 'Portugal', 'Europe'], ['panama', 'Panama', 'Central America'], ['usa', 'United States', 'North America'],
    ['aruba', 'Aruba', 'Caribbean'], ['morocco', 'Morocco', 'Africa'], ['brazil', 'Brazil', 'South America'],
  ]) {
    assert.deepEqual([searchPlaces(q)[0].name, country(q).region, country(q).ok], [name, region, true], q);
  }
  for (const q of ['greece', 'egypt', 'south africa', 'turkey', 'japan']) assert.equal(country(q).ok, false, q);
  assert.equal((await call('POST', 'c-PT')).status, 201);
  assert.equal((await call('POST', 'c-PT')).status, 409);
  assert.equal((await call('POST', 'c-GR')).status, 422);
  assert.ok((await call('GET')).places.some((p) => p.id === 'c-PT' && p.kind === 'country'));
});

test('places the league has already been are off limits', async () => {
  for (const q of ['guatemala', 'costa rica', 'scotland']) assert.equal(country(q).past, true, q);
  for (const q of ['montreal', 'lima, peru', 'tamarindo', 'edinburgh', 'st andrews', 'antigua guatemala', 'laval', 'callao']) {
    const hit = searchPlaces(q).find((p) => p.past);
    assert.ok(hit && !hit.ok, q);
    assert.equal((await call('POST', hit.id)).status, 422, q);
  }
  for (const q of ['peru', 'canada', 'england']) assert.equal(country(q).ok, true, q);
  for (const q of ['toronto', 'cusco', 'london', 'quebec', 'belfast']) assert.equal(top(q).ok, true, q);
});

test('US states and national parks', async () => {
  const first = (q) => { const { name, kind, ok } = searchPlaces(q)[0]; return [name, kind, ok]; };
  assert.deepEqual(first('hawaii'), ['Hawaii', 'state', true]);
  assert.deepEqual(first('florida'), ['Florida', 'state', true]);
  assert.deepEqual(first('georgia'), ['Georgia', 'state', true]);
  assert.deepEqual(first('yosemite'), ['Yosemite', 'park', true]);
  assert.deepEqual(first('zion national park'), ['Zion', 'park', true]);
  assert.deepEqual(first('grand can'), ['Grand Canyon', 'park', true]);
  assert.deepEqual(first('thingvellir'), ['Þingvellir', 'park', true]);
  assert.deepEqual(first('hawaii volcanoes'), ['Hawaiʻi Volcanoes', 'park', true]);
  assert.ok(searchPlaces('washington dc').some((p) => p.country === 'District of Columbia'));
  assert.equal(searchPlaces('utah').filter((p) => p.kind === 'park').length, 5);
  assert.equal(searchPlaces('utah national parks').length, 5);
  assert.ok(searchPlaces('national parks').length >= 100);
  assert.equal((await call('POST', 's-hawaii')).status, 201);
  assert.equal((await call('POST', 'p-zion')).status, 201);
  assert.equal((await call('POST', 'p-zion')).status, 409);
});
