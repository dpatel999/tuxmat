import { h } from './dom.js';

const money = (n) => `$${n}`;

const REASONS = {
  unknown_make: "We don't cover that make yet.",
  unknown_model: "We don't cover that model yet.",
  year_not_covered: "We don't cover that year yet.",
};

/** Basic result panel. Replaced by the full result and request screens in step 7. */
export function renderResult(root, fit) {
  root.replaceChildren();
  if (!fit) return;

  if (fit.status === 'error') {
    root.append(h('p', { class: 'notice', role: 'alert' }, 'Something went wrong. Please try again.'));
    return;
  }
  if (fit.status === 'not_covered') {
    root.append(h('h2', {}, 'Not covered yet'), h('p', {}, REASONS[fit.reason] ?? 'Not covered yet.'));
    return;
  }
  const v = fit.vehicle;
  root.append(
    h('h2', {}, `Fits your ${v.year} ${v.make} ${v.model}`),
    h('ul', { class: 'product-list' }, fit.products.map((p) => h('li', {}, h('strong', {}, p.name), ` ${money(p.price)}`))),
  );
}
