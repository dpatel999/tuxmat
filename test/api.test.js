import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';

let server, base, dir, file;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tuxmat-'));
  file = path.join(dir, 'requests.json');
  server = createApp({ requestsFile: file }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await fs.rm(dir, { recursive: true, force: true });
});

const get = async (p) => {
  const res = await fetch(base + p);
  return { status: res.status, body: await res.json() };
};
const post = async (p, body) => {
  const res = await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};

test('years, makes and models filter by year', async () => {
  const years = (await get('/years')).body.years;
  assert.ok(years.includes(2024) && years[0] > years.at(-1));
  assert.ok((await get('/makes?year=2024')).body.makes.includes('Toyota'));
  assert.deepEqual((await get('/models?make=Tesla&year=2017')).body.models, ['Model 3', 'Model S', 'Model X']);
  assert.deepEqual((await get('/models?make=Nope')).body.models, []);
});

test('fit asks for the next option until the vehicle is fully specified', async () => {
  let r = (await get('/fit?year=2024&make=Toyota&model=Camry')).body;
  assert.equal(r.status, 'needs_option');
  assert.equal(r.option.key, 'fuel');

  r = (await get('/fit?year=2025&make=Toyota&model=Camry&fuel=hybrid')).body;
  assert.equal(r.status, 'needs_option');
  assert.equal(r.option.key, 'drive');

  r = (await get('/fit?year=2025&make=Toyota&model=Camry&fuel=hybrid&drive=awd')).body;
  assert.equal(r.status, 'covered');
  assert.ok(r.products.length > 0);
});

test('option that only applies to some years is skipped for others', async () => {
  const r = (await get('/fit?year=2024&make=Toyota&model=Camry&fuel=gas')).body;
  assert.equal(r.status, 'covered');
});

test('seat count decides whether third-row mats are offered', async () => {
  const seven = (await get('/fit?year=2023&make=Tesla&model=Model Y&seats=7')).body;
  const five = (await get('/fit?year=2023&make=Tesla&model=Model Y&seats=5')).body;
  assert.ok(seven.products.some((p) => p.id === 'third-row'));
  assert.ok(!five.products.some((p) => p.id === 'third-row'));
});

test('matching is case-insensitive and returns canonical names', async () => {
  const r = (await get('/fit?year=2022&make=honda&model=CIVIC')).body;
  assert.equal(r.status, 'covered');
  assert.deepEqual(r.vehicle, { year: 2022, make: 'Honda', model: 'Civic' });
});

test('uncovered vehicles say why', async () => {
  assert.equal((await get('/fit?year=2024&make=Lada&model=Niva')).body.reason, 'unknown_make');
  assert.equal((await get('/fit?year=2024&make=Toyota&model=Supra')).body.reason, 'unknown_model');
  assert.equal((await get('/fit?year=1999&make=Toyota&model=Camry')).body.reason, 'year_not_covered');
});

test('bad input gets a 400', async () => {
  assert.equal((await get('/fit?year=abc&make=Toyota&model=Camry')).status, 400);
  assert.equal((await get('/fit?year=2024&make=Toyota&model=Camry&fuel=diesel')).status, 400);
});

test('POST /requests saves a request and de-duplicates', async () => {
  const payload = { email: 'Sam@Example.com', year: 1999, make: 'Toyota', model: 'Camry' };
  const first = await post('/requests', payload);
  assert.equal(first.status, 201);
  const again = await post('/requests', payload);
  assert.equal(again.status, 200);
  assert.equal(again.body.duplicate, true);

  const saved = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].email, 'sam@example.com');
});

test('POST /requests rejects invalid input', async () => {
  const r = await post('/requests', { email: 'nope', year: 'x', make: '', model: 'Camry' });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.body.errors).sort(), ['email', 'make', 'year']);
});

test('malformed JSON gets a JSON 400', async () => {
  const res = await fetch(base + '/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'Bad request');
});
