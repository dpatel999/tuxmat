# TuxMat Vehicle Selector — Task Tracker

Deadline: **24 hours from receiving the email.** Commits pushed after that are not reviewed.
Started: 2026-12-01. Update the "Deadline" line with the exact timestamp once known.

## Rules (from the brief)
- [ ] New public GitHub repo, created after receiving the email
- [ ] Commit and push regularly. **No squash, no force-push** (they read the push history)
- [ ] Deployed commit hash shown in the site footer
- [ ] Reply to the email with: live link, GitHub link, README
- [ ] README has: setup steps, design decisions, vehicles to try, **AI tools used**

## Research: how tuxmat.com's selector works today
Observed on 2026-12-01 (Shopify storefront).

- Homepage hero bar: "Shop for your vehicle" with three native `<select>`s (Year, Make, Model) and a **Find Your TuxMat** button.
- Year list is long (2027 → 1948, with gaps). Make list is a flat list of ~45 makes.
- Selecting year + make reveals the model list; some models then reveal extra **"Option"** dropdowns
  (e.g. Camry → Gas/Hybrid, then AWD/FWD). Option labels are generic ("Option"), not "Fuel" / "Drivetrain".
- Form field names are Shopify metafield filters: `filter.p.m.category.year|make|model|prop1|prop2`.
- The selector is rendered 3 times in the DOM (desktop, mobile, sticky), each a separate set of selects.

### Pain points to fix
1. Always 3+ dropdown steps, strict order: Year → Make → Model. Users who know the model must still pick a year first.
2. Native selects: no typing to search, 80+ year rows, hard to use on mobile.
3. Extra options are labelled just "Option" — customers don't know what is being asked.
4. Selection is not obviously remembered or shown after you leave the bar.
5. No clear "we don't have your car" path (to verify on the result page).
6. Button is enabled/visible before the form is complete (no guidance on what is missing).

## Scope (MUST HAVE)
- [ ] Find vehicle by year, make, model + trim/seating option where it changes the fit
- [ ] Result screen with sample products that fit
- [ ] "Not covered yet" screen with email request form
- [ ] Selected vehicle persisted across page reload
- [ ] Own back-end API: serves vehicle data, saves vehicle requests
- [ ] Mobile + desktop
- [ ] Fully keyboard-operable (focus order, visible focus, ARIA)
- [ ] A few automated tests

## CREATIVE (focus area)
Goal: make the selector faster and easier than 3 dropdowns. Candidate ideas:

| # | Idea | Why it helps | Cost |
|---|------|--------------|------|
| A | **One smart search box**: type "24 camry hybrid" and it parses year/make/model/option | One field instead of 4+ steps; keyboard friendly | Medium |
| B | **Any-order selection**: pick whichever you know first (make or model); the other fields filter to valid values | Matches how people think | Low |
| C | **Plain-language options**: "Gas or Hybrid?", "AWD or FWD?", "5 or 7 seats?" with a one-line reason why it affects fit | Removes the confusing "Option" label | Low |
| D | **Recent / saved garage**: remember several vehicles, one-tap switch | Repeat buyers, multi-car households | Low |
| E | **VIN / plate decode** via NHTSA vPIC | Zero guessing | Medium |

**Chosen plan:** A + C as the headline (smart search with plain-language follow-up questions), B comes free from the search design, D if time allows. Final choice is recorded in the README.

## Plan (step by step)
Each step = at least one commit, pushed.

- [x] **Step 0** — Research current site, write this tracker, first commit
- [x] **Step 1** — Project scaffold: stack, folder layout, README skeleton, lint/test setup
- [x] **Step 2** — Mock vehicle data + product data (shape supports options that change fit)
- [x] **Step 3** — Back-end API: `GET /api/vehicles/...`, `POST /api/requests`, storage, validation
- [x] **Step 4** — API tests
- [x] **Step 5** — Front-end selector: dropdown/combobox flow, keyboard support
- [x] **Step 6** — Creative feature: smart search + plain-language option questions
- [x] **Step 7** — Result screen (sample products) and "not covered" screen (email request)
- [x] **Step 8** — Persist selected vehicle (localStorage) and restore on reload
- [x] **Step 9** — Responsive polish and accessibility pass
- [x] **Step 10** — Front-end/E2E tests
- [~] **Step 11** — Footer commit hash, deploy, verify live site
- [~] **Step 12** — Final README (setup, design decisions, vehicles to try, AI tools used) and email reply

## Decisions log
- 2026-12-01: Tracking file is `TASK.md`. Repo is its own git repo inside `tuxmat/`.

## AI tools used
- Claude Code (Claude Sonnet 5.5) — planning, research, code generation, review.
- 2026-12-02: Stack = Node 24 + Express 5, plain HTML/CSS/JS front-end (no build step), `node:test` for tests. One server serves API and static files, so deploy is a single service.
- 2026-12-02: Mock data lives in `data/` (JS modules). 14 makes, ~45 models. Only fit-changing options are modelled (fuel, drivetrain, seats, cab, doors), each with a plain-language `question` and a `why`. Options can be limited to certain years (e.g. Camry drivetrain only 2025). Coverage gaps (e.g. year outside range, unlisted model) drive the "not covered" screen. NHTSA vPIC skipped for selection because it has no fit data; may be used later for VIN decode.
- 2026-12-02: API (`server/routes.js`): `GET /api/years|makes|models|catalog`, `GET /api/fit` (returns `covered` / `needs_option` with the next question / `not_covered` with a reason), `POST /api/requests`. Requests are stored in a JSON file (`REQUESTS_FILE`, default `data/requests.json`, git-ignored), de-duplicated, with serialised writes. A JSON file is fine for a demo; the store is isolated so it could swap to a database. Step 4 (API tests) was done together with Step 3: 18 tests passing.
- 2026-12-02: Front-end (`public/`): custom ARIA combobox (type to filter, arrows, Enter, Escape; numeric keypad for year on mobile) instead of native selects. **Any-order selection**: each list only offers values that still lead to a real vehicle; make/model fill themselves in when only one choice remains (type "camry" -> Toyota). Focus auto-advances to the next empty field, then to the fit question. Fit questions are radio pill groups with the reason shown. Result panel is a basic placeholder until Step 7. Verified by hand in the browser (keyboard flow Model -> Year -> Gas/Hybrid -> AWD/FWD, and 375px mobile). Known gap: on mobile the result is below the fold; scroll it into view in Step 7.
- 2026-12-02: **Creative feature shipped: smart search** (`public/parse.js`, `public/search.js`). One box understands "24 camry hybrid", "7 seat model y 2023", "chevy tahoe", "f150 supercrew", "mach e". It extracts year (2024, '24, 24), fuel/drive/seats/doors/cab, make (with aliases) and model (punctuation-insensitive, partial typing gives live suggestions), then fills every field and pre-answers the fit questions. Each suggestion says what is left ("Ready to go", "1 quick question", "Not covered for 1999 yet"). Press `/` anywhere to jump to the box. Parser is pure JS and unit-tested from Node (10 tests, 28 total passing). `/api/catalog` now also returns each model's options and the make aliases. Verified in browser: "24 camry hybrid" + Enter filled Year/Make/Model and pre-selected Hybrid.
- 2026-12-02: **Result + not-covered screens** (`public/result.js`). Result: heading, chips for chosen options, product cards with small inline-SVG art, scrolls into view and moves focus to the heading (works on mobile). Not covered: explains why; for a year outside the range it offers "Use 2025 instead / Use 2018 instead" buttons; includes the email request form (year/make/model prefilled and editable, inline validation with `aria-invalid`, success and duplicate messages). **Unlisted vehicles are reachable too**: the last row in the search list is "Not listed? Request “…”", which best-effort splits the text into year/make/model (`parseFreeText`). Verified in browser: 7-seat Model Y result, "1999 lada niva" -> request form -> bad email error -> valid email saved to the API. 29 tests passing.
- 2026-12-02: **Persistence** (`public/storage.js`). The last covered vehicle (year, make, model, answered options) is saved in `localStorage` and restored on load, quietly: no scroll jump, no focus steal, plus a "Remembered from your last visit" note. Saved data is re-validated against the live catalogue (`cleanSaved`, unit-tested) so stale or hand-edited values are ignored. All storage calls are try/catch'd so private mode never breaks the page. "Start over" forgets it. Verified in browser: search -> reload -> restored with option checked -> Start over -> reload -> empty. 32 tests passing. Known gap: the search box only exists after the catalogue loads, so typing in the first instant is lost; consider a loading state in Step 9.
- 2026-12-02: **Responsive + a11y pass.** Added: loading state for search (disabled "Loading vehicles…" input, `aria-busy` on fields) and an error state if the catalogue fails; `<noscript>` message; screen-reader announcements for option counts ("5 options available", "2 suggestions") and for the next fit question/result; `aria-selected` on search options; placeholder contrast fix; 44px+ touch targets; shorter search placeholder that fits 320px; forced-colors support. Verified in the browser: **axe-core 4.10 (WCAG 2.0/2.1 A+AA + best-practice) reports 0 violations** on the empty page, with the search list open, and on a result; no horizontal scroll at 320px, 768px and desktop; focus lands on the result heading after a result. Keyboard path (`/` -> type -> Enter -> Space -> result) works with no mouse. Not done: manual screen-reader pass (VoiceOver), dark mode.
- 2026-12-02: **Front-end/integration tests** (`test/ui.test.js`, 11 tests). The real Express server plus the real `public/` code running in jsdom (dev dependency), driven by keyboard events only. Covers: loading state, any-order fields with auto-filled make and focus jump, arrow keys/Escape, the full keyboard-only journey to a result with focus on the heading, smart search pre-answering options, the `/` shortcut, uncovered-year screen with "Use 2025 instead", the request form (prefill, validation, saved by the API), persistence across a simulated reload, Start over, and rejection of stale saved data. Chose jsdom over Playwright: no browser download, runs in ~1s, easy in CI. Trade-off: no real layout/rendering, so visual checks stay manual (done in the browser pane). Total **43 tests**, all green. Added GitHub Actions workflow (`.github/workflows/ci.yml`) running `npm ci && npm test`.
- 2026-12-02: **Footer commit hash** done: `server/version.js` reads the host's commit env var (Render/Railway/Vercel/GIT_COMMIT/...), falls back to `git rev-parse HEAD` (+`-dirty` if uncommitted), and the server writes it into `index.html` (`{{COMMIT_SHORT}}`), so it works without JS; HTML-escaped. `GET /api/version` too. 5 new tests, **48 total**. `render.yaml` Blueprint added. **Still to do for Step 11 (needs the user's accounts):** push to public GitHub, create the Render service, confirm the live footer hash equals the pushed commit. Known: on Render's free tier the requests JSON file resets on each deploy (documented in README).
- 2026-12-02: **Final README written** (what it does, creative idea, vehicles to try, setup, API, tests, accessibility, design decisions, limitations, AI tools). `EMAIL_DRAFT.md` (git-ignored) holds the reply with `<LIVE_URL>`, `<GITHUB_URL>`, `<YOUR NAME>` placeholders.

## Submission checklist (remaining, needs the user)
- [ ] Create public GitHub repo, add remote, `git push -u origin main` (no force-push, no squash)
- [ ] Deploy (Render Blueprint from `render.yaml`), then confirm footer hash == latest pushed commit
- [ ] Put the live URL into README ("Live site") and push
- [ ] Fill in `EMAIL_DRAFT.md` and send within 24 hours of receiving the brief; stop pushing after the deadline
- 2026-12-03: Live site checked (https://tuxmat-selector.onrender.com): page, API and footer hash `2c101cf` match `origin/main`. Added an always-visible **"Vehicle not listed? Request it"** button next to "Start over" (`.form-actions`): opens the request form prefilled from the search box text, or else from the fields selected so far. Stacked above Start over on phones. 49 tests.
