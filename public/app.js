import { getCatalog } from './api.js';
import { createSelector } from './selector.js';
import { renderResult } from './result.js';
import { createSearch } from './search.js';
import { parseFreeText } from './parse.js';
import { loadVehicle, saveVehicle, forgetVehicle } from './storage.js';

const $ = (id) => document.getElementById(id);
const live = $('live');

async function main() {
  let data;
  try {
    data = await getCatalog();
  } catch {
    $('fields').removeAttribute('aria-busy');
    $('smart-search-loading').placeholder = 'Unavailable';
    $('fields').setAttribute('role', 'alert');
    $('fields').textContent = 'Could not load vehicles. Please refresh the page.';
    return;
  }

  const selector = createSelector({
    catalog: data.vehicles,
    fieldsRoot: $('fields'),
    optionsRoot: $('options'),
    announce: (msg) => { live.textContent = msg; },
    onResult: (fit, vehicle, { quiet = false } = {}) => {
      if (fit?.status === 'covered') saveVehicle({ ...fit.vehicle, options: fit.chosen });
      renderResult($('result'), fit, {
        vehicle,
        quiet,
        onPickYear: (year) => selector.setVehicle({ year, make: vehicle.make, model: vehicle.model }),
      });
      if (fit?.status === 'covered') live.textContent = `Found ${fit.products.length} products for your ${fit.vehicle.year} ${fit.vehicle.make} ${fit.vehicle.model}.`;
      if (fit?.status === 'not_covered') live.textContent = 'Not covered yet.';
    },
  });

  $('fields').removeAttribute('aria-busy');
  const onPick = (s) => (s.request ? selector.requestVehicle(parseFreeText(s.query, data)) : selector.setVehicle(s));
  $('search-root').replaceChildren(createSearch({ data, onPick }).el);

  // Always-visible way to request a vehicle: uses what is typed in search, else what is selected so far.
  $('not-listed').addEventListener('click', () => {
    const typed = document.getElementById('smart-search')?.value.trim();
    selector.requestVehicle(typed ? parseFreeText(typed, data) : selector.current());
  });

  $('start-over').addEventListener('click', () => {
    forgetVehicle();
    selector.clear();
  });

  // Bring back the vehicle from the last visit, without moving focus or scrolling.
  const saved = loadVehicle(data.vehicles);
  if (saved) selector.setVehicle(saved, { advance: false, quiet: true });
}

main();
