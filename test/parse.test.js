import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggest, parseFreeText } from '../public/parse.js';
import { catalog, aliases } from '../server/fit.js';

const data = { vehicles: catalog(), aliases };
const first = (q) => suggest(q, data)[0];

test('year, make, model and option in one go', () => {
  const s = first('2025 toyota camry hybrid awd');
  assert.deepEqual([s.year, s.make, s.model, s.options], [2025, 'Toyota', 'Camry', { fuel: 'hybrid', drive: 'awd' }]);
  assert.equal(s.detail, 'Ready to go');
});

test('two-digit and apostrophe years, order does not matter', () => {
  assert.equal(first("24 camry").year, 2024);
  assert.equal(first("camry '19").year, 2019);
  assert.equal(first('hybrid camry 2023').options.fuel, 'hybrid');
});

test('model alone finds the make', () => {
  const s = first('camry');
  assert.deepEqual([s.make, s.model, s.year], ['Toyota', 'Camry', null]);
});

test('punctuation and spacing in model names are forgiven', () => {
  assert.equal(first('f150').model, 'F-150');
  assert.equal(first('model 3').model, 'Model 3');
  assert.equal(first('3 series').model, '3 Series');
  assert.equal(first('id 4 vw').model, 'ID.4');
  assert.equal(first('mach e').model, 'Mustang Mach-E');
});

test('make aliases work', () => {
  assert.equal(first('chevy tahoe').make, 'Chevrolet');
  assert.equal(first('vw atlas').make, 'Volkswagen');
  assert.equal(first('merc glc').make, 'Mercedes-Benz');
});

test('seats, doors and cab styles become options', () => {
  assert.equal(first('7 seat tesla model y 2023').options.seats, '7');
  assert.equal(first('wrangler 4 door').options.doors, '4');
  assert.equal(first('2022 f-150 supercrew').options.cab, 'supercrew');
  assert.equal(first('silverado crew cab').options.cab, 'crew');
});

test('partial typing gives suggestions as you go', () => {
  assert.ok(suggest('cam', data).some((s) => s.model === 'Camry'));
  assert.ok(suggest('toy', data).some((s) => s.make === 'Toyota' && s.model === null));
  const toyota = suggest('toyota', data);
  assert.equal(toyota[0].model, null);
  assert.ok(toyota.length > 1);
});

test('options that do not apply to the model are ignored', () => {
  assert.deepEqual(first('civic hybrid').options, {});
});

test('years we do not cover are flagged, not hidden', () => {
  assert.match(first('1999 camry').detail, /Not covered/);
});

test('nonsense and empty input give nothing', () => {
  assert.deepEqual(suggest('', data), []);
  assert.deepEqual(suggest('zzzzqq', data), []);
});

test('unlisted vehicles are split into year, make and model for the request form', () => {
  assert.deepEqual(parseFreeText('1999 lada niva', data), { year: 1999, make: 'Lada', model: 'Niva' });
  assert.deepEqual(parseFreeText('toyota supra 2020', data), { year: 2020, make: 'Toyota', model: 'Supra' });
  assert.deepEqual(parseFreeText('delorean', data), { year: null, make: '', model: 'Delorean' });
});
