import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makes, makeAliases } from '../data/vehicles.js';
import { products } from '../data/products.js';

const allModels = makes.flatMap((make) => make.models.map((m) => ({ make: make.name, ...m })));

test('every make and model name is unique', () => {
  const makeNames = makes.map((m) => m.name);
  assert.equal(new Set(makeNames).size, makeNames.length);
  for (const make of makes) {
    const names = make.models.map((m) => m.name);
    assert.equal(new Set(names).size, names.length, `duplicate model in ${make.name}`);
  }
});

test('year ranges are valid and options fall inside the model years', () => {
  for (const m of allModels) {
    const [from, to] = m.years;
    assert.ok(from <= to, `${m.make} ${m.name} has an inverted range`);
    for (const o of m.options) {
      if (!o.years) continue;
      assert.ok(o.years[0] >= from && o.years[1] <= to, `${m.make} ${m.name} option ${o.key} outside model years`);
    }
  }
});

test('options have at least two distinct choices and unique keys', () => {
  for (const m of allModels) {
    const keys = m.options.map((o) => o.key);
    assert.equal(new Set(keys).size, keys.length, `${m.make} ${m.name} repeats an option key`);
    for (const o of m.options) {
      assert.ok(o.choices.length >= 2, `${m.make} ${m.name} ${o.key} needs 2+ choices`);
      const values = o.choices.map((c) => c.value);
      assert.equal(new Set(values).size, values.length);
      assert.ok(o.question && o.why, `${m.make} ${m.name} ${o.key} needs a question and a reason`);
    }
  }
});

test('make aliases point at real makes', () => {
  const names = new Set(makes.map((m) => m.name));
  for (const target of Object.values(makeAliases)) assert.ok(names.has(target), target);
});

test('products reference known body styles and option values', () => {
  const bodies = new Set(allModels.map((m) => m.body));
  const optionValues = new Map();
  for (const m of allModels) for (const o of m.options) {
    optionValues.set(o.key, new Set([...(optionValues.get(o.key) ?? []), ...o.choices.map((c) => c.value)]));
  }
  for (const p of products) {
    for (const b of p.bodies ?? []) assert.ok(bodies.has(b), `${p.id}: unknown body ${b}`);
    for (const [key, accepted] of Object.entries(p.requires ?? {})) {
      assert.ok(optionValues.has(key), `${p.id}: unknown option ${key}`);
      for (const v of accepted) assert.ok(optionValues.get(key).has(v), `${p.id}: ${key}=${v} never occurs`);
    }
  }
});

test('every model gets at least one product', () => {
  for (const m of allModels) {
    const hit = products.some((p) => !p.requires && (!p.bodies || p.bodies.includes(m.body)));
    assert.ok(hit, `${m.make} ${m.name} has no always-available product`);
  }
});
