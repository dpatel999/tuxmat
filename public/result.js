import { h } from './dom.js';
import { postRequest } from './api.js';

const money = (n) => `$${n}`;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Static, trusted artwork: simple top-down mat shapes (no user data goes in here).
const MAT = 'fill="currentColor"';
const ART = {
  'front-row': `<rect ${MAT} x="6" y="10" width="26" height="40" rx="5"/><rect ${MAT} x="38" y="10" width="26" height="40" rx="5" opacity=".6"/>`,
  'full-interior-set': `<rect ${MAT} x="6" y="4" width="26" height="24" rx="4"/><rect ${MAT} x="38" y="4" width="26" height="24" rx="4" opacity=".6"/><rect ${MAT} x="6" y="34" width="26" height="22" rx="4" opacity=".8"/><rect ${MAT} x="38" y="34" width="26" height="22" rx="4" opacity=".45"/>`,
  'third-row': `<rect ${MAT} x="6" y="18" width="58" height="26" rx="5"/>`,
  'trunk-mat': `<rect ${MAT} x="6" y="12" width="58" height="36" rx="6"/><rect x="12" y="18" width="46" height="24" rx="3" fill="none" stroke="var(--card)" stroke-width="2"/>`,
  'back-seat-protector': `<rect ${MAT} x="14" y="4" width="42" height="52" rx="6"/><path d="M24 4v52M46 4v52" stroke="var(--card)" stroke-width="2"/>`,
  'truck-bed-mat': `<rect ${MAT} x="4" y="16" width="62" height="28" rx="3"/><path d="M14 16v28M26 16v28M38 16v28M50 16v28" stroke="var(--card)" stroke-width="2"/>`,
};
function art(id) {
  const span = h('span', { class: 'art', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 70 60" width="70" height="60">${ART[id] ?? ART['front-row']}</svg>`;
  return span;
}

const REASONS = {
  unknown_make: (v) => `We don’t make mats for ${v.make || 'that make'} yet.`,
  unknown_model: (v) => `We don’t cover the ${v.make} ${v.model} yet.`,
  year_not_covered: (v) => `We don’t cover the ${v.year} ${v.make} ${v.model} yet.`,
  not_listed: () => 'That vehicle isn’t in our catalogue yet.',
};

function title(root, text) {
  const heading = h('h2', { tabindex: '-1' }, text);
  return heading;
}

function reveal(heading, root, ctx) {
  if (ctx.quiet) return; // restoring a saved vehicle on page load: do not steal scroll or focus
  root.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  heading.focus({ preventScroll: true });
}

export function renderResult(root, fit, ctx = {}) {
  root.replaceChildren();
  if (!fit) return;

  if (fit.status === 'error') {
    root.append(h('p', { class: 'notice', role: 'alert' }, 'Something went wrong. Please try again.'));
    return;
  }
  if (fit.status === 'not_covered') return renderNotCovered(root, fit, ctx);

  const v = fit.vehicle;
  const heading = title(root, `Fits your ${v.year} ${v.make} ${v.model}`);
  // Native append() would print null as the text "null", so optional parts are filtered out.
  const parts = [
    h('div', { class: 'result-head' }, heading, ctx.vehicle?.optionLabels?.length ? h('p', { class: 'chips' }, ctx.vehicle.optionLabels.map((l) => h('span', { class: 'chip' }, l))) : null),
    ctx.quiet ? h('p', { class: 'saved-note' }, 'Remembered from your last visit. Not your vehicle? Use “Start over”.') : null,
    h('p', { class: 'result-sub' }, `${fit.products.length} products made for this exact vehicle. Sample selection:`),
    h(
      'ul',
      { class: 'products' },
      fit.products.map((p) =>
        h('li', { class: 'product' }, art(p.id), h('div', {}, h('h3', {}, p.name), h('p', {}, p.description), h('p', { class: 'price' }, `From ${money(p.price)}`))),
      ),
    ),
  ];
  root.append(...parts.filter(Boolean));
  reveal(heading, root, ctx);
}

function renderNotCovered(root, fit, ctx) {
  const v = ctx.vehicle ?? {};
  const reason = (REASONS[fit.reason] ?? REASONS.not_listed)(v);
  const heading = title(root, 'Not covered yet');
  root.append(heading, h('p', { class: 'result-sub' }, reason));

  if (fit.reason === 'year_not_covered' && fit.years) {
    const [from, to] = fit.years;
    root.append(
      h('p', {}, `We do cover the ${v.make} ${v.model} from ${from} to ${to}.`),
      h(
        'p',
        { class: 'year-fix' },
        [to, from].map((y) => h('button', { type: 'button', class: 'btn secondary', onClick: () => ctx.onPickYear?.(y) }, `Use ${y} instead`)),
      ),
    );
  }

  root.append(h('p', {}, 'Tell us what you drive and we’ll email you as soon as a fit is ready. No spam, just that one email.'), requestForm(v));
  reveal(heading, root, ctx);
}

function requestForm(v) {
  const fields = {
    year: input('rq-year', 'Year', { type: 'text', inputmode: 'numeric', value: v.year ?? '', autocomplete: 'off' }),
    make: input('rq-make', 'Make', { value: v.make ?? '', autocomplete: 'off' }),
    model: input('rq-model', 'Model', { value: v.model ?? '', autocomplete: 'off' }),
    email: input('rq-email', 'Your email', { type: 'email', autocomplete: 'email', inputmode: 'email' }),
  };
  const status = h('p', { class: 'form-status', role: 'status' });
  const submit = h('button', { type: 'submit', class: 'btn' }, 'Email me when it’s ready');

  const form = h(
    'form',
    { class: 'request-form', novalidate: true },
    h('div', { class: 'request-grid' }, ...Object.values(fields).map((f) => f.row)),
    submit,
    status,
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    for (const f of Object.values(fields)) setError(f, '');
    status.textContent = '';
    submit.disabled = true;
    submit.textContent = 'Sending…';
    try {
      const res = await postRequest({
        email: fields.email.el.value,
        year: Number(fields.year.el.value),
        make: fields.make.el.value,
        model: fields.model.el.value,
        options: v.options ?? {},
      });
      if (res.ok) {
        const done = h(
          'div',
          { class: 'success', role: 'status', tabindex: '-1' },
          h('h3', {}, res.duplicate ? 'You’re already on the list' : 'Thanks, you’re on the list'),
          h('p', {}, `We’ll email ${fields.email.el.value.trim()} when the ${fields.year.el.value} ${fields.make.el.value} ${fields.model.el.value} is covered.`),
        );
        form.replaceWith(done);
        done.focus();
        return;
      }
      let first = null;
      for (const [key, msg] of Object.entries(res.errors ?? {})) {
        if (fields[key]) {
          setError(fields[key], friendly(key, msg));
          first ??= fields[key];
        }
      }
      if (first) first.el.focus();
      else status.textContent = 'Something went wrong. Please try again.';
    } catch {
      status.textContent = 'Could not reach the server. Please try again.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Email me when it’s ready';
    }
  });
  return form;
}

const friendly = (key, msg) =>
  ({ email: 'Enter a valid email address.', year: 'Enter a 4-digit year.', make: 'Enter the make.', model: 'Enter the model.' })[key] ?? msg;

function input(id, label, attrs) {
  const el = h('input', { id, name: id, class: 'text-input', required: true, 'aria-describedby': `${id}-err`, ...attrs });
  const err = h('span', { id: `${id}-err`, class: 'field-error' });
  return { el, err, row: h('div', { class: 'field' }, h('label', { for: id }, label), el, err) };
}

function setError(f, msg) {
  f.err.textContent = msg;
  if (msg) f.el.setAttribute('aria-invalid', 'true');
  else f.el.removeAttribute('aria-invalid');
}
