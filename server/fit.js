import { makes, makeAliases } from '../data/vehicles.js';
import { products } from '../data/products.js';

const norm = (s) => String(s ?? '').trim().toLowerCase();
const inRange = (year, [from, to]) => year >= from && year <= to;

export function findMake(name) {
  return makes.find((m) => norm(m.name) === norm(name));
}

export function findModel(makeName, modelName) {
  return findMake(makeName)?.models.find((m) => norm(m.name) === norm(modelName));
}

/** Options that apply to this model in this year. */
export function optionsFor(model, year) {
  return model.options.filter((o) => !o.years || inRange(year, o.years));
}

export function listYears() {
  const years = new Set();
  for (const make of makes) for (const m of make.models) {
    for (let y = m.years[0]; y <= m.years[1]; y++) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

export function listMakes(year) {
  return makes
    .filter((make) => !year || make.models.some((m) => inRange(year, m.years)))
    .map((m) => m.name);
}

export function listModels(makeName, year) {
  const make = findMake(makeName);
  if (!make) return [];
  return make.models
    .filter((m) => !year || inRange(year, m.years))
    .map((m) => m.name);
}

/** Flat list used by the client for fast any-order filtering and search. */
export function catalog() {
  return makes.flatMap((make) =>
    make.models.map((m) => ({ make: make.name, model: m.name, years: m.years, body: m.body, options: m.options })),
  );
}

export const aliases = makeAliases;

export function productsFor(model, chosen) {
  return products.filter((p) => {
    if (p.bodies && !p.bodies.includes(model.body)) return false;
    return Object.entries(p.requires ?? {}).every(([key, accepted]) => accepted.includes(chosen[key]));
  });
}

/**
 * Resolve a vehicle selection.
 * status: 'not_covered' | 'needs_option' | 'covered' | 'invalid'
 */
export function resolveFit({ year, make, model, options = {} }) {
  const y = Number(year);
  if (!Number.isInteger(y)) return { status: 'invalid', error: 'year must be a number' };

  const makeEntry = findMake(make);
  if (!makeEntry) return { status: 'not_covered', reason: 'unknown_make' };
  const modelEntry = makeEntry.models.find((m) => norm(m.name) === norm(model));
  if (!modelEntry) return { status: 'not_covered', reason: 'unknown_model' };
  if (!inRange(y, modelEntry.years)) {
    return { status: 'not_covered', reason: 'year_not_covered', years: modelEntry.years };
  }

  const vehicle = { year: y, make: makeEntry.name, model: modelEntry.name };
  const applicable = optionsFor(modelEntry, y);
  const chosen = {};

  for (const opt of applicable) {
    const value = options[opt.key];
    if (value === undefined || value === '') {
      return { status: 'needs_option', vehicle, chosen, option: opt };
    }
    if (!opt.choices.some((c) => c.value === String(value))) {
      return { status: 'invalid', error: `invalid value for ${opt.key}` };
    }
    chosen[opt.key] = String(value);
  }

  return { status: 'covered', vehicle, chosen, products: productsFor(modelEntry, chosen) };
}
