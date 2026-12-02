import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './routes.js';
import { createRequestsStore } from './requests-store.js';
import { detectCommit, shortCommit } from './version.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createApp({
  requestsFile = process.env.REQUESTS_FILE || path.join(root, 'data', 'requests.json'),
  commit = detectCommit(),
} = {}) {
  const app = express();
  const short = shortCommit(commit);
  // The commit hash is written into the page on the server, so the footer works without JavaScript.
  const indexHtml = fs
    .readFileSync(path.join(root, 'public', 'index.html'), 'utf8')
    .replaceAll('{{COMMIT_SHORT}}', escapeHtml(short))
    .replaceAll('{{COMMIT_FULL}}', escapeHtml(commit));
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.use('/api', createApiRouter({ requestsStore: createRequestsStore(requestsFile), version: { commit, short } }));
  app.get(['/', '/index.html'], (_req, res) => res.type('html').send(indexHtml));
  app.use(express.static(path.join(root, 'public'), { index: false }));

  // JSON errors for the API (bad JSON body, storage failure).
  app.use((err, _req, res, _next) => {
    const status = err.status === 400 || err.type === 'entity.parse.failed' ? 400 : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 400 ? 'Bad request' : 'Server error' });
  });

  return app;
}
