import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectCommit, shortCommit } from '../server/version.js';
import { createApp } from '../server/app.js';

const SHA = '0123456789abcdef0123456789abcdef01234567';

test('commit comes from the host environment first', () => {
  assert.equal(detectCommit({ RENDER_GIT_COMMIT: SHA }), SHA);
  assert.equal(detectCommit({ GIT_COMMIT: 'abc', RENDER_GIT_COMMIT: SHA }), 'abc');
});

test('without env it falls back to git or "unknown", never throws', () => {
  const c = detectCommit({});
  assert.match(c, /^([0-9a-f]{40}(-dirty)?|unknown)$/);
});

test('short form is 7 characters and keeps the dirty marker', () => {
  assert.equal(shortCommit(SHA), '0123456');
  assert.equal(shortCommit(`${SHA}-dirty`), '0123456-dirty');
  assert.equal(shortCommit('unknown'), 'unknown');
});

test('the footer and /api/version show the deployed commit', async () => {
  const server = createApp({ commit: SHA, requestsFile: '/dev/null' }).listen(0);
  try {
    const base = `http://localhost:${server.address().port}`;
    const html = await (await fetch(base + '/')).text();
    assert.match(html, /Deployed commit <code title="0123456789abcdef0123456789abcdef01234567">0123456<\/code>/);
    assert.ok(!html.includes('{{'), 'no unreplaced placeholders');
    assert.deepEqual(await (await fetch(base + '/api/version')).json(), { commit: SHA, short: '0123456' });
  } finally {
    server.close();
  }
});

test('a hostile commit value cannot inject HTML', async () => {
  const server = createApp({ commit: '"><script>x</script>', requestsFile: '/dev/null' }).listen(0);
  try {
    const html = await (await fetch(`http://localhost:${server.address().port}/`)).text();
    assert.ok(!html.includes('<script>x'));
  } finally {
    server.close();
  }
});
