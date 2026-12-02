import { Router } from 'express';
import { aliases, catalog, listMakes, listModels, listYears, resolveFit } from './fit.js';
import { validateRequest } from './requests-store.js';

const yearParam = (v) => {
  const n = Number(v);
  return Number.isInteger(n) ? n : undefined;
};

export function createApiRouter({ requestsStore, version }) {
  const api = Router();

  api.get('/health', (_req, res) => res.json({ ok: true }));

  api.get('/version', (_req, res) => res.json(version));

  api.get('/years', (_req, res) => res.json({ years: listYears() }));

  api.get('/makes', (req, res) => res.json({ makes: listMakes(yearParam(req.query.year)) }));

  api.get('/models', (req, res) => {
    res.json({ models: listModels(req.query.make, yearParam(req.query.year)) });
  });

  // Whole catalogue in one small response, for any-order filtering and smart search.
  api.get('/catalog', (_req, res) => res.json({ vehicles: catalog(), aliases }));

  // Every query param other than year/make/model is treated as a fit option (fuel=hybrid).
  api.get('/fit', (req, res) => {
    const { year, make, model, ...options } = req.query;
    const result = resolveFit({ year, make, model, options });
    res.status(result.status === 'invalid' ? 400 : 200).json(result);
  });

  api.post('/requests', async (req, res, next) => {
    try {
      const { value, errors } = validateRequest(req.body);
      if (errors) return res.status(400).json({ errors });
      const { record, duplicate } = await requestsStore.add(value);
      res.status(duplicate ? 200 : 201).json({ ok: true, duplicate, id: record.id });
    } catch (err) {
      next(err);
    }
  });

  api.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  return api;
}
