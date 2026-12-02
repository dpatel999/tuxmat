// Smart search: turns free text like "24 camry hybrid" or "7 seat tesla model y 2023"
// into vehicle suggestions. Pure functions, no DOM, so it is unit-tested from Node.

const compact = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const FUEL = { hybrid: 'hybrid', gas: 'gas', gasoline: 'gas' };
const DRIVE = { awd: 'awd', fwd: 'fwd' };

/** Pull year, option words and numbers like "7 seats" out of the text. */
function extractHints(query) {
  let text = ` ${query.toLowerCase().replace(/[’‘]/g, "'")} `;
  const hints = {};
  let year = null;

  text = text.replace(/\s(?:'(\d{2})|((?:19|20)\d{2})|([012]\d))(?=\s)/, (m, apos, full, two) => {
    if (year !== null) return m;
    if (full) year = Number(full);
    else if (apos) year = Number(apos) >= 30 ? 1900 + Number(apos) : 2000 + Number(apos);
    else year = 2000 + Number(two);
    return ' ';
  });

  text = text.replace(/(\d)\s*-?\s*(?:seats?|seater|passengers?)\b/, (m, n) => ((hints.seats = n), ' '));
  text = text.replace(/(\d)\s*-?\s*(?:doors?|dr)\b/, (m, n) => ((hints.doors = n), ' '));
  text = text.replace(/\bunlimited\b/, () => ((hints.doors = '4'), ' '));
  text = text.replace(/\b(regular|super ?cab|super ?crew|double|crew)(?:\s*cab)?\b/, (m, c) => ((hints.cab = c.replace(' ', '')), ' '));

  const kept = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (FUEL[word]) hints.fuel = FUEL[word];
    else if (DRIVE[word]) hints.drive = DRIVE[word];
    else kept.push(word);
  }
  return { year, hints, tokens: kept };
}

/** Names a customer might type for a model: the full name, or without its first word ("mach e"). */
function modelKeys(model) {
  const words = model.split(/[\s-]+/);
  const keys = [compact(model)];
  if (words.length > 1) {
    const tail = compact(words.slice(1).join(''));
    if (tail.length >= 4) keys.push(tail);
  }
  return keys;
}

function describe(v, year, hints) {
  const applicable = v.options.filter((o) => year == null || !o.years || (year >= o.years[0] && year <= o.years[1]));
  const options = {};
  const labels = [];
  for (const o of applicable) {
    const choice = o.choices.find((c) => c.value === hints[o.key]);
    if (choice) {
      options[o.key] = choice.value;
      labels.push(choice.label);
    }
  }
  const unanswered = applicable.length - labels.length;
  let detail = '';
  if (year != null && (year < v.years[0] || year > v.years[1])) detail = `Not covered for ${year} yet`;
  else if (year == null) detail = 'Pick a year next';
  else if (unanswered) detail = unanswered === 1 ? '1 quick question' : `${unanswered} quick questions`;
  else detail = 'Ready to go';

  return {
    year,
    make: v.make,
    model: v.model,
    options,
    label: [year, v.make, v.model, ...labels].filter(Boolean).join(' '),
    detail,
  };
}

export function suggest(query, { vehicles, aliases = {} }, limit = 6) {
  if (!query.trim()) return [];
  const { year, hints, tokens } = extractHints(query);
  const makes = [...new Set(vehicles.map((v) => v.make))];

  let make = null;
  const rest = [];
  for (const t of tokens) {
    const c = compact(t);
    const hit = aliases[c] ?? makes.find((m) => compact(m) === c);
    if (hit && (!make || make === hit)) make = hit;
    else rest.push(c);
  }
  const r = rest.join('');
  const pool = make ? vehicles.filter((v) => v.make === make) : vehicles;
  const out = [];

  if (r) {
    const hitLength = (v) => Math.max(0, ...modelKeys(v.model).filter((k) => r.includes(k)).map((k) => k.length));
    const longest = Math.max(0, ...pool.map(hitLength));
    const exact = longest ? pool.filter((v) => hitLength(v) === longest) : [];
    const partial = exact.length || (r.length < 2 && !make) ? [] : pool.filter((v) => compact(v.model).startsWith(r));
    for (const v of [...exact, ...partial]) out.push(describe(v, year, hints));
    if (!out.length && !make && r.length >= 2) {
      for (const m of makes.filter((m) => compact(m).startsWith(r))) {
        out.push({ year, make: m, model: null, options: {}, label: [year, m].filter(Boolean).join(' '), detail: 'Pick a model next' });
      }
    }
  } else if (make) {
    out.push({ year, make, model: null, options: {}, label: [year, make].filter(Boolean).join(' '), detail: 'Pick a model next' });
    for (const v of pool) out.push(describe(v, year, hints));
  }
  return out.slice(0, limit);
}

const cap = (w) => (w.length <= 3 && /\d/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1));

/**
 * For vehicles we do not list: best-effort split of "1999 lada niva" into year, make and model,
 * used to pre-fill the "request my vehicle" form. The customer can still edit every field.
 */
export function parseFreeText(query, { vehicles, aliases = {} }) {
  const { year, tokens } = extractHints(query);
  const makes = [...new Set(vehicles.map((v) => v.make))];
  const words = tokens.map((t) => t.replace(/[^\p{L}\p{N}.\- ]/gu, '')).filter(Boolean);
  const idx = words.findIndex((t) => aliases[compact(t)] || makes.some((m) => compact(m) === compact(t)));
  let make = '';
  let rest = words;
  if (idx >= 0) {
    make = aliases[compact(words[idx])] ?? makes.find((m) => compact(m) === compact(words[idx]));
    rest = words.filter((_, i) => i !== idx);
  } else if (words.length > 1) {
    make = cap(words[0]);
    rest = words.slice(1);
  }
  return { year, make, model: rest.map(cap).join(' ') };
}
