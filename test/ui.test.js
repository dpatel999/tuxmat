// Front-end integration tests: the real server + the real browser code running in jsdom.
// They drive the page the way a keyboard user would (focus, type, arrows, Enter, Space).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { createApp } from '../server/app.js';

let server, base, dir, requestsFile, html, dom, imports = 0;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tuxmat-ui-'));
  requestsFile = path.join(dir, 'requests.json');
  server = createApp({ requestsFile }).listen(0);
  base = `http://localhost:${server.address().port}`;
  html = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');

  dom = new JSDOM(html, { url: base + '/' });
  const { window } = dom;
  window.Element.prototype.scrollIntoView = () => {};
  window.matchMedia = () => ({ matches: false });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, matchMedia: window.matchMedia });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, init) => realFetch(new URL(url, base), init);
});

after(async () => {
  server.close();
  await fs.rm(dir, { recursive: true, force: true });
});

/** Fresh page, like a new visit. Pass `saved` to simulate a returning visitor. */
async function boot({ saved } = {}) {
  document.body.innerHTML = new JSDOM(html).window.document.body.innerHTML;
  localStorage.clear();
  if (saved) localStorage.setItem('tuxmat.vehicle.v1', JSON.stringify(saved));
  await import(`../public/app.js?visit=${++imports}`);
  await waitFor(() => document.getElementById('smart-search'));
}

async function waitFor(fn, ms = 3000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`waitFor timed out: ${fn}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const key = (el, k) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
function type(el, text) {
  el.focus();
  el.value = text;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}
const field = (label) => $$('.field').find((f) => f.querySelector('label')?.textContent === label).querySelector('input');
const heading = () => $('#result h2')?.textContent;
const choose = (input) => {
  input.checked = true;
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
};

test('page loads the catalogue and replaces the loading placeholder with the working search', async () => {
  await boot();
  assert.equal($('#smart-search').disabled, false);
  assert.equal($('#fields').getAttribute('aria-busy'), null);
  assert.deepEqual($$('.field label').map((l) => l.textContent).slice(0, 3), ['Year', 'Make', 'Model']);
});

test('fields work in any order: typing a model fills the make and jumps to the year', async () => {
  await boot();
  const model = field('Model');
  type(model, 'camr');
  assert.equal(model.getAttribute('aria-expanded'), 'true');
  key(model, 'Enter');

  assert.equal(model.value, 'Camry');
  assert.equal(field('Make').value, 'Toyota');
  assert.equal(document.activeElement, field('Year'));
  // The year list only offers Camry years.
  const years = $$('#' + field('Year').getAttribute('aria-controls') + ' li').map((li) => li.textContent.replace(' ✓', ''));
  assert.ok(years.includes('2025') && years.includes('2018') && !years.includes('2017'));
});

test('arrow keys move through options and Escape closes the list without choosing', async () => {
  await boot();
  const make = field('Make');
  make.focus();
  key(make, 'ArrowDown');
  key(make, 'ArrowDown');
  const active = $(`#${make.getAttribute('aria-controls')} li.active`);
  assert.equal(make.getAttribute('aria-activedescendant'), active.id);
  key(make, 'Escape');
  assert.equal(make.getAttribute('aria-expanded'), 'false');
  assert.equal(make.value, '');
});

test('keyboard-only journey: fields, then option questions, then the result', async () => {
  await boot();
  type(field('Model'), 'camry');
  key(field('Model'), 'Enter');
  type(field('Year'), '2025');
  key(field('Year'), 'Enter');

  const fuel = await waitFor(() => $('[data-key="fuel"] input'));
  assert.equal(document.activeElement, fuel, 'focus moves to the first question');
  choose(fuel);

  const drive = await waitFor(() => $('[data-key="drive"] input'));
  choose(drive);

  await waitFor(() => heading());
  assert.equal(heading(), 'Fits your 2025 Toyota Camry');
  assert.equal(document.activeElement.tagName, 'H2', 'focus lands on the result');
  assert.ok($$('.product').length >= 3);
});

test('smart search fills everything and pre-answers the questions', async () => {
  await boot();
  const search = $('#smart-search');
  type(search, '7 seat tesla model y 2023');
  assert.match($('#smart-search-list li').textContent, /2023 Tesla Model Y 7 seats/);
  key(search, 'Enter');

  await waitFor(() => heading());
  assert.equal(heading(), 'Fits your 2023 Tesla Model Y');
  assert.deepEqual(['Year', 'Make', 'Model'].map((l) => field(l).value), ['2023', 'Tesla', 'Model Y']);
  assert.equal($('[data-key="seats"] input:checked').value, '7');
  assert.ok($$('.product h3').some((h3) => h3.textContent === 'Third Row Mats'));
  assert.doesNotMatch($('#result').textContent, /null|undefined/, 'no stray "null" text on the result screen');
});

test('the "/" shortcut jumps to search', async () => {
  await boot();
  document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, $('#smart-search'));
});

test('uncovered year: explains why and offers the covered range', async () => {
  await boot();
  type($('#smart-search'), '1999 camry');
  key($('#smart-search'), 'Enter');
  await waitFor(() => heading() === 'Not covered yet');
  const text = $('#result').textContent;
  assert.match(text, /We don’t cover the 1999 Toyota Camry yet/);
  assert.match(text, /from 2018 to 2025/);
  assert.deepEqual($$('.year-fix button').map((b) => b.textContent), ['Use 2025 instead', 'Use 2018 instead']);

  $$('.year-fix button')[0].click();
  await waitFor(() => heading() === 'Fits your 2025 Toyota Camry' || $('[data-key="fuel"]'));
  assert.equal(field('Year').value, '2025');
});

test('request flow: unlisted vehicle, email validation, then it is saved by the API', async () => {
  await boot();
  type($('#smart-search'), '1999 lada niva');
  key($('#smart-search'), 'Enter'); // the "Not listed? Request" row is the only item
  await waitFor(() => heading() === 'Not covered yet');

  assert.deepEqual(['rq-year', 'rq-make', 'rq-model'].map((id) => document.getElementById(id).value), ['1999', 'Lada', 'Niva']);

  const form = $('.request-form');
  const email = document.getElementById('rq-email');
  email.value = 'nope';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await waitFor(() => document.getElementById('rq-email-err').textContent);
  assert.equal(email.getAttribute('aria-invalid'), 'true');
  assert.equal(document.activeElement, email);

  email.value = 'Driver@Example.com';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await waitFor(() => $('.success'));
  assert.match($('.success').textContent, /driver@example\.com/i);

  const saved = JSON.parse(await fs.readFile(requestsFile, 'utf8'));
  assert.deepEqual(saved.map((r) => [r.email, r.year, r.make, r.model]), [['driver@example.com', 1999, 'Lada', 'Niva']]);
});

test('the selected vehicle is remembered: a returning visitor sees it without clicking', async () => {
  await boot();
  type($('#smart-search'), '2022 f150 supercrew');
  key($('#smart-search'), 'Enter');
  await waitFor(() => heading());
  assert.ok(localStorage.getItem('tuxmat.vehicle.v1'));
  const remembered = JSON.parse(localStorage.getItem('tuxmat.vehicle.v1'));

  await boot({ saved: remembered }); // "reload"
  await waitFor(() => heading());
  assert.equal(heading(), 'Fits your 2022 Ford F-150');
  assert.equal(field('Make').value, 'Ford');
  assert.equal($('[data-key="cab"] input:checked').value, 'supercrew');
  assert.match($('.saved-note').textContent, /Remembered/);
  assert.notEqual(document.activeElement.tagName, 'H2', 'restoring must not steal focus');
});

test('Start over forgets the vehicle', async () => {
  await boot({ saved: { year: 2024, make: 'Honda', model: 'Civic', options: {} } });
  await waitFor(() => heading());
  document.getElementById('start-over').click();
  assert.equal(localStorage.getItem('tuxmat.vehicle.v1'), null);
  assert.equal(field('Make').value, '');
  assert.equal(heading(), undefined);
});

test('a corrupted or outdated saved vehicle is ignored', async () => {
  await boot({ saved: { year: 1980, make: 'Toyota', model: 'Camry', options: {} } });
  assert.equal(heading(), undefined);
  assert.equal(field('Make').value, '');
});

test('"Vehicle not listed?" button sits next to Start over and opens the request form prefilled', async () => {
  await boot();
  const actions = $('.form-actions');
  assert.ok(actions.contains(document.getElementById('start-over')) && actions.contains(document.getElementById('not-listed')));

  // From what is selected so far...
  type(field('Make'), 'tesla');
  key(field('Make'), 'Enter');
  document.getElementById('not-listed').click();
  await waitFor(() => heading() === 'Not covered yet');
  assert.equal(document.getElementById('rq-make').value, 'Tesla');
  assert.equal(document.getElementById('rq-year').value, '');

  // ...or from whatever is typed in the search box.
  type($('#smart-search'), '2019 saab 9-3');
  document.getElementById('not-listed').click();
  await waitFor(() => document.getElementById('rq-make').value === 'Saab');
  assert.deepEqual(['rq-year', 'rq-make', 'rq-model'].map((id) => document.getElementById(id).value), ['2019', 'Saab', '9-3']);
});
