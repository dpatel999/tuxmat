# TuxMat vehicle selector

A faster, friendlier rebuild of the [tuxmat.com](https://www.tuxmat.com) "Shop for your vehicle" selector.

- **Live site:** https://tuxmat-selector.onrender.com/ (free tier: the first load after a quiet spell can take ~30 seconds while the server wakes up)
- **Deployed commit:** shown in the site footer
- Progress log and decisions: [TASK.md](TASK.md)

## What it does

- Find a vehicle by **year, make and model**, plus a **fit question only when it changes the fit** (gas or hybrid, AWD or FWD, seat count, cab style, doors).
- **Result screen** with sample products that fit that exact vehicle (a 7-seat Model Y gets third-row mats; a 5-seat one does not).
- **"Not covered yet" screen** with an email form to request the vehicle, reachable from four paths: unlisted vehicle, uncovered year, the "Not listed?" row in search, or the always-visible "Vehicle not listed? Request it" button.
- **Remembers your vehicle** after a reload (and forgets it on "Start over").
- **Own back-end API** serves the vehicle data and saves vehicle requests.
- **Mobile and desktop**, fully **keyboard operable**, axe-core clean (see below).

## The creative idea: one smart search box, and fields in any order

tuxmat.com asks for Year, then Make, then Model, then a generically labelled "Option" (sometimes twice). That is four or more steps in a fixed order, from native dropdowns that you can't type into, with an 80-row year list.

This version replaces that with:

1. **Smart search.** Type what you'd say out loud and get the whole selector filled in:
   `24 camry hybrid` · `7 seat model y 2023` · `chevy tahoe` · `f150 supercrew` · `mach e` · `wrangler 4 door`.
   It understands years (`2024`, `24`, `'24`), make aliases (`chevy`, `vw`, `merc`), model names regardless of spacing or punctuation (`f150` = F-150, `id 4` = ID.4), and the fit options. Each suggestion says what is left: "Ready to go", "1 quick question" or "Not covered for 1999 yet". Press `/` anywhere to jump to it.
2. **Any-order fields.** Pick whatever you know first. Every list only offers values that still lead to a real vehicle, and when only one make or model is possible it fills itself in: type `camry` and Toyota appears, and the year list shows only Camry years. Focus moves to the next empty field.
3. **Plain-language fit questions.** Instead of "Option", it asks "Gas or hybrid?" with a one-line reason ("Hybrid battery packs change the shape of the rear floor"). Questions only appear when they matter for that model and year.

## Vehicles to try

| Try                                                            | What it shows                                               |
| -------------------------------------------------------------- | ----------------------------------------------------------- |
| **2025 Toyota Camry**                                          | Two chained questions: gas or hybrid, then AWD or FWD       |
| **2024 Toyota Camry**                                          | The drivetrain question disappears: it only applies to 2025 |
| **2023 Tesla Model Y**                                         | 5 or 7 seats; choose 7 and "Third Row Mats" appears         |
| **2022 Ford F-150**                                            | Cab style question, and a Truck Bed Mat in the results      |
| **2023 Chevrolet Tahoe**                                       | 7 or 8 seats                                                |
| **2021 Honda Civic**                                           | No questions at all: straight to the result                 |
| **1999 Toyota Camry**                                          | Year not covered, with "Use 2025 instead" buttons           |
| **Lada Niva** (type it in search, pick "Not listed? Request…") | The email request flow                                      |

Smart search to try: `24 camry hybrid`, `7 seat model y 2023`, `chevy tahoe`, `f150 supercrew`, `mach e`, `toy` (partial typing).

## Setup

Requires Node 20+ (developed on 24).

```bash
npm install
npm start        # http://localhost:3000
npm run dev      # same, restarts on server changes
npm test         # all tests, Node's built-in runner
```

No build step and no database to set up. Set `PORT` to change the port and `REQUESTS_FILE` to change where requests are saved.

## API

| Endpoint                                                        | Purpose                                                                                                                                            |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/years`, `/api/makes?year=`, `/api/models?make=&year=` | Dropdown data                                                                                                                                      |
| `GET /api/catalog`                                              | Whole catalogue (small) with each model's options and make aliases, for any-order filtering and search                                             |
| `GET /api/fit?year=&make=&model=&fuel=...`                      | `covered` with products, `needs_option` with the next question, or `not_covered` with a reason. Extra query params are fit answers                 |
| `POST /api/requests`                                            | Save a vehicle request `{email, year, make, model, options?}`. Validated, de-duplicated, `201` new / `200` duplicate / `400` with per-field errors |
| `GET /api/version`                                              | The deployed commit                                                                                                                                |

## Tests

`npm test` runs 49 tests:

- **Data integrity** (`test/data.test.js`): unique names, valid year ranges, options that make sense, products that reference real options.
- **API** (`test/api.test.js`): option sequencing, year-specific options, case-insensitive matching, not-covered reasons, request validation and de-duplication, malformed JSON.
- **Smart search parser** (`test/parse.test.js`) and **saved-vehicle validation** (`test/storage.test.js`).
- **UI** (`test/ui.test.js`): the real server plus the real front-end in jsdom, driven only by keyboard events: the keyboard-only journey, smart search, the request flow end to end, persistence across a reload.
- **Version/footer** (`test/version.test.js`).

CI runs the same command on every push (`.github/workflows/ci.yml`).

## Accessibility

- Fields are ARIA 1.2 comboboxes: type to filter, arrow keys, Enter, Escape, `aria-activedescendant`, option counts announced through a live region.
- Fit questions are real `fieldset`/`legend` radio groups with the reason linked by `aria-describedby`.
- After a result appears, focus moves to its heading and it scrolls into view, which matters on phones where it is below the fold.
- Visible focus rings, 44px touch targets, 16px inputs (no iOS zoom), reduced-motion and forced-colors support, skip link.
- Checked with **axe-core 4.10** (WCAG 2.0/2.1 A and AA plus best-practice) in a real browser on the empty page, with the search list open, and on a result: 0 violations. No horizontal scroll at 320px, 768px or desktop widths.
- Not done: a manual screen-reader pass.

## Design decisions

- **Custom comboboxes instead of native selects.** Native selects can't be searched by typing and are slow with long lists. The cost is more code to get keyboard and screen-reader behaviour right, which is why there are tests for it.
- **Questions come from the data, not the code.** Each model lists only the options that change its fit, each with a plain-language question and a reason, optionally limited to certain years. Adding a vehicle or a new kind of question needs no UI change.
- **The server decides coverage.** `GET /api/fit` is the single source of truth for "covered / needs a question / not covered", so the browser and any future client agree. The catalogue endpoint exists only to make filtering and search instant.
- **Never a dead end.** A vehicle we don't cover always leads somewhere: the request form, prefilled from what the customer typed.
- **Remember, but verify.** The saved vehicle is re-checked against the current catalogue before use, so a changed catalogue or hand-edited storage can't break the page. Restoring on load is silent (no scroll, no focus change).
- **One service, no build step.** Express serves the API and plain ES modules, so there is nothing to compile and one thing to deploy.
- **Mock data over NHTSA vPIC.** vPIC has no information about how a mat fits (cab styles, third rows, hybrid floors), which is exactly what the selector needs. It would be a good fit for a future "decode my VIN" feature.
- **jsdom over Playwright for UI tests.** No browser download, ~1 second, easy in CI. Visual layout is therefore checked by hand.

## Limitations and next steps

- **Mock catalogue:** 14 makes and about 45 models, with invented products and prices. The structure is real; the data is not TuxMat's.
- **Requests are stored in a JSON file.** Fine for a demo; on an ephemeral disk they reset on deploy. `server/requests-store.js` is the only file to change to use a database.
- **No emails are sent.** Requests are saved; notifying customers is out of scope.
- **Ideas not built:** VIN or plate lookup, a saved "garage" of several vehicles, rate limiting on the request endpoint, dark mode.

## Deploying

One Node service serves both the API and the front-end, so any host that runs `npm start` works. `render.yaml` is a ready-made [Render](https://render.com) Blueprint: create a new Blueprint from the GitHub repo and deploy.

- **Footer commit hash:** the server reads the deployed commit from the host's environment (`RENDER_GIT_COMMIT`, `RAILWAY_GIT_COMMIT_SHA`, `VERCEL_GIT_COMMIT_SHA`, `GIT_COMMIT`, ...), falls back to `git rev-parse HEAD`, and writes it into the page on the server, so it shows even without JavaScript. `GET /api/version` returns it as JSON.
- **Saved requests** live in `data/requests.json` (override with `REQUESTS_FILE`). On Render's free tier the disk is ephemeral; attach a persistent disk and point `REQUESTS_FILE` at it for durability.

## Project layout

```
server/   Express app, routes, fit logic, request store, version detection
data/     Mock vehicles and products (see data/README.md)
public/   Front-end: selector, combobox, smart-search parser, results, storage
test/     Node test runner suites
```

## AI tools used

- **Claude Code** (Claude Sonnet 5.5, Anthropic): used throughout for research of the current site, planning, writing the code and tests, and reviewing the results in a browser. I directed the work step by step, reviewed each step, and committed it as I went (see the commit history).
