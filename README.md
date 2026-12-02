# TuxMat vehicle selector

A faster, friendlier take on the tuxmat.com vehicle selector. Work in progress; progress is tracked in [TASK.md](TASK.md).

## Setup

Requires Node 20+.

```bash
npm install
npm start        # http://localhost:3000
npm test         # API, data, parser, storage and UI tests (Node's built-in runner)
```

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/years`, `/api/makes?year=`, `/api/models?make=&year=` | Dropdown data |
| `GET /api/catalog` | Whole catalogue (small) for any-order filtering and search |
| `GET /api/fit?year=&make=&model=&fuel=...` | Returns `covered` with products, `needs_option` with the next question, or `not_covered` with a reason |
| `POST /api/requests` | Save a "please cover my vehicle" request `{email, year, make, model}` |

Requests are saved to `data/requests.json` (override with `REQUESTS_FILE`).

## Deploying

One Node service serves both the API and the front-end, so any host that runs `npm start` works.
`render.yaml` is a ready-made [Render](https://render.com) Blueprint: create a new Blueprint from the GitHub repo and deploy.

- **Footer commit hash:** the server reads the deployed commit from the host's environment
  (`RENDER_GIT_COMMIT`, `RAILWAY_GIT_COMMIT_SHA`, `VERCEL_GIT_COMMIT_SHA`, `GIT_COMMIT`, ...), falls back to `git rev-parse HEAD`,
  and writes it into the page on the server, so it shows even without JavaScript. `GET /api/version` returns it as JSON.
- **Saved requests:** stored in `data/requests.json` (override with `REQUESTS_FILE`). On hosts with an ephemeral disk
  (Render free tier) the file is reset on every deploy; attach a persistent disk and point `REQUESTS_FILE` at it, or swap in a database
  (the store in `server/requests-store.js` is the only place that would change).

## Stack
- Node + Express back-end (serves the API and the static front-end)
- Plain HTML/CSS/JS front-end, no build step

## Design decisions
_To be written as features land._

## Vehicles to try
_To be filled in once the data exists._

## AI tools used
- Claude Code (Claude Sonnet 5.5): planning, research, code generation.
