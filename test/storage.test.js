import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanSaved } from '../public/storage.js';
import { catalog } from '../server/fit.js';

const vehicles = catalog();

test('a valid saved vehicle is returned as is', () => {
  const saved = { year: 2025, make: 'Toyota', model: 'Camry', options: { fuel: 'hybrid', drive: 'awd' } };
  assert.deepEqual(cleanSaved(saved, vehicles), saved);
});

test('options that do not apply or are invalid are dropped', () => {
  const saved = { year: 2024, make: 'Toyota', model: 'Camry', options: { fuel: 'gas', drive: 'awd', bogus: 'x' } };
  assert.deepEqual(cleanSaved(saved, vehicles).options, { fuel: 'gas' }); // drive only applies in 2025
  assert.deepEqual(cleanSaved({ ...saved, options: { fuel: 'diesel' } }, vehicles).options, {});
});

test('unknown, out-of-range or malformed data is rejected', () => {
  assert.equal(cleanSaved({ year: 1999, make: 'Toyota', model: 'Camry' }, vehicles), null);
  assert.equal(cleanSaved({ year: 2024, make: 'Lada', model: 'Niva' }, vehicles), null);
  assert.equal(cleanSaved({ year: '2024', make: 'Toyota', model: 'Camry' }, vehicles), null);
  assert.equal(cleanSaved(null, vehicles), null);
  assert.equal(cleanSaved('nope', vehicles), null);
});
