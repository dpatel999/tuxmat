import { getCatalog } from './api.js';
import { createSelector } from './selector.js';
import { renderResult } from './result.js';

const $ = (id) => document.getElementById(id);
const live = $('live');

async function main() {
  let catalog;
  try {
    catalog = await getCatalog();
  } catch {
    $('fields').textContent = 'Could not load vehicles. Please refresh.';
    return;
  }

  const selector = createSelector({
    catalog,
    fieldsRoot: $('fields'),
    optionsRoot: $('options'),
    announce: (msg) => { live.textContent = msg; },
    onResult: (fit) => {
      renderResult($('result'), fit);
      if (fit?.status === 'covered') live.textContent = `Found ${fit.products.length} products for your ${fit.vehicle.year} ${fit.vehicle.make} ${fit.vehicle.model}.`;
      if (fit?.status === 'not_covered') live.textContent = 'Not covered yet.';
    },
  });

  $('start-over').addEventListener('click', () => selector.clear());
}

main();
