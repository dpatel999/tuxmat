import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Returns { value } or { errors }. */
export function validateRequest(body) {
  const errors = {};
  const text = (key, max) => {
    const v = typeof body?.[key] === 'string' ? body[key].trim() : '';
    if (!v) errors[key] = `${key} is required`;
    else if (v.length > max) errors[key] = `${key} is too long`;
    return v;
  };

  const email = text('email', 254);
  if (email && !EMAIL_RE.test(email)) errors.email = 'email is not valid';
  const make = text('make', 60);
  const model = text('model', 80);

  const year = Number(body?.year);
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 2) {
    errors.year = 'year is not valid';
  }

  let options = {};
  if (body?.options !== undefined) {
    const o = body.options;
    if (o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every((v) => typeof v === 'string' && v.length <= 40)) {
      options = o;
    } else errors.options = 'options is not valid';
  }

  if (Object.keys(errors).length) return { errors };
  return { value: { email: email.toLowerCase(), year, make, model, options } };
}

/** Tiny JSON-file store. Writes are serialised so concurrent requests cannot corrupt the file. */
export function createRequestsStore(file) {
  let queue = Promise.resolve();

  async function readAll() {
    try {
      return JSON.parse(await fs.readFile(file, 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
  }

  function add(value) {
    const run = async () => {
      const all = await readAll();
      const key = (r) => [r.email, r.year, r.make.toLowerCase(), r.model.toLowerCase(), JSON.stringify(r.options)].join('|');
      const existing = all.find((r) => key(r) === key(value));
      if (existing) return { record: existing, duplicate: true };

      const record = { id: crypto.randomUUID(), ...value, createdAt: new Date().toISOString() };
      all.push(record);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, JSON.stringify(all, null, 2));
      return { record, duplicate: false };
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  }

  return { add, list: readAll };
}
