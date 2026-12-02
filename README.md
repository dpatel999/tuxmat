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

## Stack
- Node + Express back-end (serves the API and the static front-end)
- Plain HTML/CSS/JS front-end, no build step

## Design decisions
_To be written as features land._

## Vehicles to try
_To be filled in once the data exists._

## AI tools used
- Claude Code (Claude Sonnet 5.5): planning, research, code generation.
