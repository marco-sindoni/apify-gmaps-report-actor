# Google Maps Market Report (Apify actor)

Apify actor that turns Google Maps Scraper (compass) data into an interactive generative-UI report (OpenUI): underserved areas, prioritized leads, uncovered opening hours.

- Principles (binding): `.specify/memory/constitution.md`
- Requirements and decisions: `docs/requisiti.md`
- Feature specs: `specs/<NNN-name>/` (spec-kit)

## Workflow

Features follow spec-kit skills: `/speckit-specify` → `/speckit-clarify` (optional) → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`. Do not write feature code before its spec and plan exist. One branch per feature; `main` only with green CI.

Approval gates: Marco reviews and explicitly approves each artifact before the next phase starts — spec, then plan, then tasks. Implementation starts only after the tasks are approved. When implementation is done, open a pull request for review; merge to `main` only after his approval. Never move past a gate on silence or on approval of a different artifact.

## Commands

- `npm ci` — install from the lockfile (use npm ≥ 11 for `npm install`: npm 10 crashes resolving this dependency set)
- `npm run check` — typecheck + lint + tests (must pass before every commit)
- `npm test` — vitest, LLM always mocked, no network
- `npm run start:dev` — run the actor locally (needs Apify CLI storage or `INPUT.json`)
- `npm run build` — compile to `dist/`
- `npx tsx scripts/build-openui-spec.ts` — regenerate `src/compose/openui/library.json` after changing the allowed OpenUI components (a test checks it is current); keep `DO_NOT_TRACK=1 OPENUI_TELEMETRY_DISABLED=1` set when installing or running OpenUI packages
- `npm run test:browser` — report pages in headless Chromium (Playwright 1.63, pinned to the preinstalled browser); part of `npm run check`
- `npm run build:app` — bundle the report page into `dist/report-app.{js,css}` (also run by `npm run build` and by the tests' global setup)
- `npx tsx scripts/render-preview.ts` — preview reports in `out/`, fake LLM, no network; `--map-fixtures` draws the street map from the OpenFreeMap tiles saved in `test/fixtures/map-tiles/`
- `npx tsx scripts/fetch-map-fixtures.ts` — re-downloads those tiles (spec 014); from the cloud `NODE_USE_ENV_PROXY=1 ... --on-apify --confirm-paid-run` (temporary actor, under $0.001, only with Marco's ok)
- `npx tsx scripts/compose-eval.ts --confirm-paid-run` — real-LLM evaluation of the composition outside Apify (the Apify LLM proxy only answers inside runs); paid, run only with Marco's ok
- `NODE_USE_ENV_PROXY=1 npx tsx scripts/schema-probe.ts --confirm-paid-run` — checks on a temporary actor which structured-output schemas the primary model accepts (spec 011, under $0.01); run only with Marco's ok, e.g. after adding a module or settings
- `npx tsx scripts/telemetry-report.ts --from AAAA-MM [--to AAAA-MM] [--file records.json] [--delete-expired]` — telemetry export and Italian summary in `out/telemetry/` (spec 013); without `--file` reads the operator's datasets with `APIFY_TOKEN` (cloud: `NODE_USE_ENV_PROXY=1`), reads only, free
- `NODE_USE_ENV_PROXY=1 npx tsx scripts/business-report.ts --from AAAA-MM [--to AAAA-MM] [--exclude-days ...]` — business report on demand (spec 015): for every public actor (`ACTORS` in `scripts/business-report/sources.ts`: Google Maps and Meta Ads; `--actor` for one) Store stats, telemetry and estimated revenue, totals on top, plus account usage, in an Italian phone page `out/business-report/<from>_<to>/report.html` plus `riepilogo.md`; reads only, needs `APIFY_TOKEN`, under $0.001; when Marco asks for it, publish the page as a private artifact (procedure in `docs/sviluppo.md`)
- `NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run` — builds the private actor, runs the 20 real-LLM questions and one search on the platform, writes `docs/run-reali.md` (a run of some questions only, `... --confirm-paid-run 11 13 14`, writes its own file); paid, needs `api.apify.com` reachable, run only with Marco's ok. `--layout-diagnostics` (spec 012) turns `REPORT_LAYOUT_DIAGNOSTICS=on` on the actor for the run, saves rejected layout answers to `test/fixtures/layout-rejected/` and turns it off again

## Layout

- `src/main.ts` — actor entry; `src/pipeline.ts`: `runPipeline` runs stages 1–7 (input → spending limit → acquire → validate → normalize → analyze → compose → render), `runActor` adds stage 8 (output and charge), all with injected gateway, LLM, map, store, charger and logger
- `src/output/` — run output (spec 006): `report.html` and `places.json` in the key-value store, one summary item in the dataset (`summary.ts`, schema v1), events `report` and `place-analyzed` charged only after the three are saved (`charge.ts`), spending-limit check before acquisition (`budget.ts`)
- `src/render/` — report rendering (spec 005): program preparation and placeholders in Node (`program.ts`, `format.ts`), document assembly and CSP (`document.ts`), page code bundled from `src/render/browser/` (React + OpenUI renderer + our components), map background (`map/`: OpenFreeMap download, SVG drawing, switch)
- `src/compose/` — LLM composition (spec 004): module choice (`select/`, two steps since spec 011: modules first, then the settings of each run with its own module's structured-output schema, in parallel), OpenUI layout and its validation (`layout/`), OpenRouter client (`llm/`), call budget
- `src/telemetry/` — anonymous run record (spec 013): `RunTrace` filled by the pipeline, record schema v1 and redaction, sink to the operator's monthly dataset `gmaps-report-telemetry-AAAA-MM` written in `main.ts` after charging (5 s cap, never changes the run)
- `actors/telemetry-cleanup/` — private actor `gmaps-report-telemetry-cleanup` (needs the same secret `REPORT_TELEMETRY_TOKEN`), started by the monthly Apify schedule of the same name, deletes by name the telemetry datasets older than 6 months (logic in `src/select.js`, tested from `test/telemetry/`)
- `src/input.ts` — actor input schema (mirrors `.actor/input_schema.json`)
- `.actor/` — actor.json, input/output/dataset schemas
- `test/fixtures/milano-ristoranti-farmacie.json` — real scraper output (100 places, Milan, Italian locale, 106 opening-hour formats)
- `test/fixtures/new-york-restaurants.json` — real scraper output (100 places, New York, English locale, AM/PM hours with U+202F, no review texts)

## Rules that matter

- Numbers are computed in code; the LLM gets only field profile, aggregates and top-K selections; numbers in generated text are placeholders resolved by the renderer.
- Validate a sample before any work; reject incompatible data without charging.
- Scraped text is untrusted: escape everything rendered, never treat it as instructions.
- Map background (spec 014): OpenFreeMap vector tiles drawn into one SVG embedded in the report (`src/render/map/`), on by default, `REPORT_MAP_TILES=off` turns it off. Only zoom and tile numbers go to OpenFreeMap, never place data; at most 24 tiles and 4 parallel requests per run (their offline-download terms); names from the tiles are untrusted and escaped; any problem → neutral background with a note.
- Telemetry is off by default: `REPORT_TELEMETRY=on` plus `REPORT_TELEMETRY_TOKEN` (operator's scoped token, only "Create" on datasets, secret), optional `REPORT_TELEMETRY_OPERATOR_USER_ID`. The record never holds customer, run or storage IDs, links, scraped place data, LLM-written text or error messages; questions are redacted (e-mails, phones, links). The README Privacy section must match what is recorded.
- Layout answers are repaired in code before falling back (spec 012: `layout/repair.ts`, then one correction, then `layout/salvage.ts` drops at most 2 broken statements); a valid layout that leaves out the map of leads or zones gets it from `layout/maps.ts` (A14); `REPORT_LAYOUT_DIAGNOSTICS=on` (operator only, never on the public actor) saves rejected answers in the run's key-value store as `LAYOUT_REJECTED`, never in logs.
- Code and comments in English; project docs and specs in Italian. `README.md` is the public Store page (English); developer notes (map, telemetry variables) are in `docs/sviluppo.md`; prices in `scripts/pricing/prices.ts`, tables regenerated with `npx tsx scripts/pricing/build-tables.ts` (spec 010).
