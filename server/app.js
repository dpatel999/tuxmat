import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './routes.js';
import { createRequestsStore } from './requests-store.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp({ requestsFile = process.env.REQUESTS_FILE || path.join(root, 'data', 'requests.json') } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.use('/api', createApiRouter({ requestsStore: createRequestsStore(requestsFile) }));
  app.use(express.static(path.join(root, 'public')));

  // JSON errors for the API (bad JSON body, storage failure).
  app.use((err, _req, res, _next) => {
    const status = err.status === 400 || err.type === 'entity.parse.failed' ? 400 : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 400 ? 'Bad request' : 'Server error' });
  });

  return app;
}
