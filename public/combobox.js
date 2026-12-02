import { h } from './dom.js';

let uid = 0;

/**
 * Accessible editable combobox (ARIA 1.2 "list autocomplete" pattern).
 * Type to filter, Arrow keys to move, Enter to choose, Escape to close.
 */
export function createCombobox({ label, placeholder, inputmode, getItems, onSelect }) {
  const id = `cb${++uid}`;
  let value = null;
  let open = false;
  let dirty = false; // true once the user typed since opening
  let shown = [];
  let active = -1;

  const input = h('input', {
    id,
    class: 'combo-input',
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    inputmode,
    enterkeyhint: 'next',
    placeholder,
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': `${id}-list`,
  });
  const list = h('ul', { id: `${id}-list`, class: 'combo-list', role: 'listbox', 'aria-label': label, hidden: true });
  const toggle = h('button', { type: 'button', class: 'combo-toggle', tabindex: '-1', 'aria-label': `Show ${label} options` }, '▾');
  const status = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const el = h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'combo' }, input, toggle, list), status);

  function filtered() {
    const all = getItems();
    const q = dirty ? input.value.trim().toLowerCase() : '';
    if (!q) return all;
    const starts = all.filter((i) => i.toLowerCase().startsWith(q));
    const contains = all.filter((i) => !i.toLowerCase().startsWith(q) && i.toLowerCase().includes(q));
    return [...starts, ...contains];
  }

  function render() {
    list.replaceChildren(
      ...(shown.length
        ? shown.map((item, i) =>
            h('li', { id: `${id}-o${i}`, role: 'option', class: i === active ? 'active' : '', 'aria-selected': String(item === value) }, item),
          )
        : [h('li', { class: 'empty', role: 'presentation' }, 'No matches')]),
    );
    input.setAttribute('aria-activedescendant', active >= 0 ? `${id}-o${active}` : '');
    status.textContent = shown.length ? `${shown.length} ${shown.length === 1 ? 'option' : 'options'} available` : 'No matches';
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function show() {
    shown = filtered();
    active = dirty ? (shown.length ? 0 : -1) : Math.max(0, shown.indexOf(value));
    if (!shown.length) active = -1;
    open = true;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    render();
  }

  function close() {
    open = false;
    dirty = false;
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    status.textContent = '';
  }

  function choose(item, advance = true) {
    value = item;
    input.value = item;
    close();
    onSelect(item, { advance });
  }

  function move(delta) {
    if (!open) return show();
    if (!shown.length) return;
    active = (active + delta + shown.length) % shown.length;
    render();
  }

  input.addEventListener('focus', () => {
    input.select();
    show();
  });
  input.addEventListener('input', () => {
    dirty = true;
    show();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') {
      if (open && active >= 0) { e.preventDefault(); choose(shown[active]); }
    } else if (e.key === 'Escape') {
      if (open) { e.preventDefault(); input.value = value ?? ''; close(); }
    }
  });
  input.addEventListener('blur', () => {
    const text = input.value.trim();
    if (!text) {
      if (value !== null) { value = null; onSelect(null, { advance: false }); }
    } else {
      const exact = getItems().find((i) => i.toLowerCase() === text.toLowerCase());
      if (exact && exact !== value) choose(exact, false);
      else input.value = value ?? '';
    }
    close();
  });

  // mousedown (not click) so the input keeps focus and blur does not fire first.
  list.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const li = e.target.closest('li[role="option"]');
    if (li) choose(shown[Number(li.id.split('-o')[1])]);
  });
  toggle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (document.activeElement !== input) input.focus();
    else if (open) close();
    else show();
  });

  return {
    el,
    input,
    getValue: () => value,
    setValue(v) {
      value = v;
      input.value = v ?? '';
    },
  };
}
