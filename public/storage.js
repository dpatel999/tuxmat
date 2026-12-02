const KEY = 'tuxmat.vehicle.v1';

/**
 * A saved vehicle is only trusted if it still matches the catalogue (data may have changed
 * since the last visit, and localStorage can be edited by hand).
 * Returns a clean { year, make, model, options } or null.
 */
export function cleanSaved(saved, vehicles) {
  if (!saved || typeof saved !== 'object') return null;
  const { year, make, model } = saved;
  const v = vehicles.find((x) => x.make === make && x.model === model);
  if (!v || !Number.isInteger(year) || year < v.years[0] || year > v.years[1]) return null;

  const options = {};
  for (const o of v.options) {
    if (o.years && (year < o.years[0] || year > o.years[1])) continue;
    const value = saved.options?.[o.key];
    if (o.choices.some((c) => c.value === value)) options[o.key] = value;
  }
  return { year, make, model, options };
}

export function loadVehicle(vehicles) {
  try {
    return cleanSaved(JSON.parse(localStorage.getItem(KEY)), vehicles);
  } catch {
    return null; // storage blocked or corrupt JSON: behave as if nothing was saved
  }
}

export function saveVehicle(vehicle) {
  try {
    localStorage.setItem(KEY, JSON.stringify(vehicle));
  } catch {
    /* private mode or quota: remembering is a bonus, never an error */
  }
}

export function forgetVehicle() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
