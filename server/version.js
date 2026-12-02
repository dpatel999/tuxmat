import { execFileSync } from 'node:child_process';

// Hosts expose the deployed commit as an environment variable.
const ENV_KEYS = ['GIT_COMMIT', 'COMMIT_SHA', 'RENDER_GIT_COMMIT', 'RAILWAY_GIT_COMMIT_SHA', 'VERCEL_GIT_COMMIT_SHA', 'SOURCE_VERSION', 'GITHUB_SHA'];

/** The commit this server is running: env var from the host, else `git`, else "unknown". */
export function detectCommit(env = process.env) {
  for (const key of ENV_KEYS) {
    const v = env[key]?.trim();
    if (v) return v;
  }
  try {
    const run = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const sha = run('rev-parse', 'HEAD');
    return run('status', '--porcelain', '--', '.') ? `${sha}-dirty` : sha;
  } catch {
    return 'unknown';
  }
}

export const shortCommit = (commit) => (commit === 'unknown' ? commit : commit.replace(/-dirty$/, '').slice(0, 7) + (commit.endsWith('-dirty') ? '-dirty' : ''));
