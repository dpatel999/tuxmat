import { h } from './dom.js';
import { createCombobox } from './combobox.js';
import { getFit } from './api.js';

const FIELDS = [
  { key: 'year', label: 'Year', placeholder: 'e.g. 2024', inputmode: 'numeric' },
  { key: 'make', label: 'Make', placeholder: 'e.g. Toyota' },
  { key: 'model', label: 'Model', placeholder: 'e.g. Camry' },
];

const matches = (v, key, val) => (key === 'year' ? val >= v.years[0] && val <= v.years[1] : v[key] === val);

/**
 * The selector. Fields can be filled in ANY order: each list only shows values that still
 * lead to a real vehicle, and a make or model that has only one possibility fills itself in.
 */
export function createSelector({ catalog, fieldsRoot, optionsRoot, announce, onResult }) {
  const state = { year: null, make: null, model: null };
  let options = {}; // answered fit options, e.g. { fuel: 'hybrid' }
  let questions = []; // option definitions shown so far, in order
  let token = 0;
  let abort = null;

  const combos = {};

  function itemsFor(field) {
    const pool = catalog.filter((v) => FIELDS.every((f) => f.key === field || state[f.key] == null || matches(v, f.key, state[f.key])));
    if (field === 'year') {
      const years = new Set();
      for (const v of pool) for (let y = v.years[0]; y <= v.years[1]; y++) years.add(y);
      return [...years].sort((a, b) => b - a).map(String);
    }
    return [...new Set(pool.map((v) => v[field]))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }

  for (const f of FIELDS) {
    combos[f.key] = createCombobox({
      label: f.label,
      placeholder: f.placeholder,
      inputmode: f.inputmode,
      getItems: () => itemsFor(f.key),
      onSelect: (val, { advance }) => change(f.key, val === null ? null : f.key === 'year' ? Number(val) : val, advance),
    });
    fieldsRoot.append(combos[f.key].el);
  }

  function sync() {
    for (const f of FIELDS) combos[f.key].setValue(state[f.key] == null ? null : String(state[f.key]));
  }

  function change(key, val, advance) {
    state[key] = val;
    // Drop anything the new value rules out.
    for (const f of FIELDS) {
      if (f.key !== key && state[f.key] != null && !itemsFor(f.key).includes(String(state[f.key]))) state[f.key] = null;
    }
    // Fill in make/model when only one choice is left (but not the field the user just cleared).
    for (const f of FIELDS) {
      if (f.key === key || f.key === 'year' || state[f.key] != null) continue;
      const items = itemsFor(f.key);
      if (items.length === 1) state[f.key] = items[0];
    }
    sync();
    reset();

    const empty = FIELDS.find((f) => state[f.key] == null);
    if (empty) {
      onResult(null);
      if (advance) combos[empty.key].input.focus();
      return;
    }
    resolve({ focusQuestion: advance });
  }

  function reset() {
    options = {};
    questions = [];
    renderQuestions();
  }

  async function resolve({ focusQuestion = false, quiet = false } = {}) {
    abort?.abort();
    abort = new AbortController();
    const mine = ++token;
    let fit;
    try {
      fit = await getFit(state, options, abort.signal);
    } catch (err) {
      if (err.name === 'AbortError') return;
      onResult({ status: 'error' }, vehicleInfo(), { quiet });
      return;
    }
    if (mine !== token) return;

    if (fit.status === 'needs_option') {
      if (!questions.some((q) => q.key === fit.option.key)) questions.push(fit.option);
      renderQuestions(focusQuestion ? fit.option.key : null);
      onResult(null);
      announce(fit.option.question);
    } else {
      onResult(fit, vehicleInfo(), { quiet });
    }
  }

  /** What the result screens need to know about the current selection. */
  function vehicleInfo() {
    const optionLabels = questions.map((q) => q.choices.find((c) => c.value === options[q.key])?.label).filter(Boolean);
    return { year: state.year, make: state.make, model: state.model, options: { ...options }, optionLabels };
  }

  function renderQuestions(focusKey) {
    optionsRoot.replaceChildren(
      ...questions.map((q) =>
        h(
          'fieldset',
          { class: 'question', 'data-key': q.key },
          h('legend', {}, q.question),
          h('p', { class: 'why', id: `why-${q.key}` }, q.why),
          h(
            'div',
            { class: 'choices' },
            q.choices.map((c) =>
              h(
                'label',
                { class: 'choice' },
                h('input', {
                  type: 'radio',
                  name: q.key,
                  value: c.value,
                  checked: options[q.key] === c.value,
                  'aria-describedby': `why-${q.key}`,
                  onChange: () => answer(q.key, c.value),
                }),
                h('span', {}, c.label),
              ),
            ),
          ),
        ),
      ),
    );
    if (focusKey) optionsRoot.querySelector(`[data-key="${focusKey}"] input`)?.focus();
  }

  function answer(key, value) {
    const idx = questions.findIndex((q) => q.key === key);
    // Changing an earlier answer invalidates the later ones.
    for (const q of questions.slice(idx + 1)) delete options[q.key];
    questions = questions.slice(0, idx + 1);
    options[key] = value;
    onResult(null);
    resolve({ focusQuestion: true });
    // Re-render keeps the later questions out immediately.
    renderQuestions();
    optionsRoot.querySelector(`[data-key="${key}"] input:checked`)?.focus();
  }

  /** Apply a suggestion from the smart search. Any field may be missing. */
  function setVehicle({ year, make, model, options: hinted = {} }, { advance = true, quiet = false } = {}) {
    state.year = year ?? null;
    state.make = make ?? null;
    state.model = model ?? null;
    options = { ...hinted };
    questions = [];
    sync();

    const empty = FIELDS.find((f) => state[f.key] == null);
    if (empty) {
      renderQuestions();
      onResult(null);
      if (advance) combos[empty.key].input.focus();
      return;
    }
    // Show the questions already answered by the search, plus the first one still open.
    const vehicle = catalog.find((v) => v.make === state.make && v.model === state.model);
    const applicable = (vehicle?.options ?? []).filter((o) => !o.years || (state.year >= o.years[0] && state.year <= o.years[1]));
    const firstOpen = applicable.findIndex((o) => options[o.key] === undefined);
    questions = applicable.filter((o, i) => options[o.key] !== undefined || i === firstOpen);
    renderQuestions();
    onResult(null);
    resolve({ focusQuestion: advance, quiet });
  }

  /** Show the "not covered" screen for a vehicle that is not in the catalogue at all. */
  function requestVehicle({ year, make, model }) {
    for (const f of FIELDS) state[f.key] = null;
    sync();
    reset();
    onResult({ status: 'not_covered', reason: 'not_listed' }, { year, make, model, options: {}, optionLabels: [] });
  }

  return {
    current: () => ({ year: state.year, make: state.make, model: state.model }),
    setVehicle,
    requestVehicle,
    clear() {
      for (const f of FIELDS) state[f.key] = null;
      sync();
      reset();
      onResult(null);
      combos.year.input.focus();
    },
  };
}
