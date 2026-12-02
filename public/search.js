import { h } from './dom.js';
import { suggest } from './parse.js';

/**
 * Smart search box. Type "24 camry hybrid" and pick a suggestion to fill the whole selector.
 * Press "/" anywhere on the page to jump here.
 */
export function createSearch({ data, onPick }) {
  let shown = [];
  let active = -1;

  const input = h('input', {
    id: 'smart-search',
    class: 'search-input',
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    enterkeyhint: 'go',
    placeholder: 'e.g. “24 camry hybrid”',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': 'smart-search-list',
  });
  const list = h('ul', { id: 'smart-search-list', class: 'combo-list', role: 'listbox', 'aria-label': 'Matching vehicles', hidden: true });
  const status = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const el = h(
    'div',
    { class: 'search' },
    h('label', { for: 'smart-search' }, 'Search for your vehicle ', h('kbd', { 'aria-hidden': 'true' }, '/')),
    h('div', { class: 'combo' }, input, list),
    status,
  );

  // Last row of the list, so a vehicle we do not list still has somewhere to go.
  function withRequestRow(found) {
    const q = input.value.trim();
    if (q.length < 2) return found;
    return [...found, { request: true, query: q, label: `Not listed? Request “${q}”`, detail: 'We’ll email you when it’s added' }];
  }

  function render() {
    const query = input.value.trim();
    list.hidden = !query;
    input.setAttribute('aria-expanded', String(!!query));
    list.replaceChildren(
      ...(shown.length
        ? shown.map((s, i) =>
            h('li', { id: `ss-o${i}`, role: 'option', 'aria-selected': String(i === active), class: `${i === active ? 'active' : ''}${s.request ? ' request-row' : ''}` }, h('span', { class: 'sug-label' }, s.label), h('span', { class: 'sug-detail' }, s.detail)),
          )
        : []),
    );
    const found = shown.filter((s) => !s.request).length;
    status.textContent = query ? (found ? `${found} ${found === 1 ? 'suggestion' : 'suggestions'}. Use up and down arrows, then Enter.` : 'No matching vehicles. You can request this one.') : '';
    if (active >= 0) input.setAttribute('aria-activedescendant', `ss-o${active}`);
    else input.removeAttribute('aria-activedescendant');
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function pick(s) {
    input.value = '';
    shown = [];
    active = -1;
    render();
    onPick(s);
  }

  input.addEventListener('input', () => {
    shown = withRequestRow(suggest(input.value, data));
    active = shown.length ? 0 : -1;
    render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && shown.length) { e.preventDefault(); active = (active + 1) % shown.length; render(); }
    else if (e.key === 'ArrowUp' && shown.length) { e.preventDefault(); active = (active - 1 + shown.length) % shown.length; render(); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(shown[active]); }
    else if (e.key === 'Escape') { input.value = ''; shown = []; active = -1; render(); }
  });
  input.addEventListener('blur', () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); });
  input.addEventListener('focus', () => { if (input.value.trim()) render(); });
  list.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const li = e.target.closest('li[role="option"]');
    if (li) pick(shown[Number(li.id.slice(5))]);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
    e.preventDefault();
    input.focus();
  });

  return { el, input };
}
