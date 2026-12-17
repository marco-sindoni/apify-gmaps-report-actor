---
description: 'Task list for 005 – Rendering del report'
---

# Tasks: Rendering del report

**Input**: Design documents from `/specs/005-report-rendering/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/render.md, quickstart.md

**Status**: Approvati (2026-12-15)

**Tests**: richiesti (costituzione, principio IV; FR-027). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. LLM, servizio di mappe e store del contatore sono sempre simulati; i test nel browser bloccano ogni richiesta. Nessuna rete, nessun costo.

**Organization**: per user story, in ordine di priorità: US1 → US2 → US3 (P1), US4 → US5 (P2), US6 (P3). US1 crea la pagina con i componenti; US2 e US3 la rendono corretta e sicura; US4, US5 e US6 la completano.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US6)

---

## Phase 1: Setup

**Purpose**: dipendenze, cartelle, build del codice della pagina, test nel browser

- [X] T001 With npm ≥ 11 (`npx -y npm@11 install …`), add devDependencies `esbuild` and `playwright@1.63.0`, remove `@openuidev/react-ui`, `@openuidev/react-headless` and `zustand`, keep `package-lock.json` consistent for `npm ci`, with `DO_NOT_TRACK=1 OPENUI_TELEMETRY_DISABLED=1` set (research R1, R10, R11), in `package.json`
- [X] T002 Create folders `src/render/{map,browser/components}`, `test/render/{map,browser}` and `src/render/browser/tsconfig.json` (DOM, JSX react-jsx, ES2020); exclude `src/render/browser/` from `tsconfig.build.json` and include it in the typecheck (plan.md Structure Decision)
- [X] T003 [P] Write the browser bundle builder (esbuild, iife, minify, `NODE_ENV=production`, es2020, entry `src/render/browser/main.tsx`) writing `dist/report-app.js` and `dist/report-app.css`, and make `npm run build` run it before `tsc` (research R10), in `scripts/build-report-app.ts` and `package.json`
- [X] T004 [P] Add the Vitest browser project: `globalSetup` that builds the bundle once, `npm run test:browser`, and `check` running it; helper `openReport(html, { width })` that writes a temp file, opens it in Chromium with `page.route('**/*')` counting and aborting every request, and collects console errors and dialogs (research R11), in `vitest.config.ts`, `test/render/browser/helpers.ts`
- [X] T005 [P] Add `npx playwright install --with-deps chromium` and `npm run test:browser` to CI in `.github/workflows/ci.yml`; ignore `out/` in `.gitignore`
- [X] T006 [P] Add a lint rule forbidding `dangerouslySetInnerHTML` and `innerHTML` in `src/render/browser/` (research R5) in `eslint.config.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipi, formati, testi fissi, campi disponibili per chiave, libreria dei componenti e contratto con il compositore

- [X] T007 [P] Add `NumberFormat` (`data-model.md` NumberFormat) and optional `format` to `MetricDeclaration` and `ColumnDeclaration` in `src/modules/types.ts`; declare the formats for `leads` metrics and numeric columns as listed in `data-model.md` NumberFormat, in `src/modules/leads/index.ts`; extend the catalog description test so formats do not reach the composer prompt unless intended, in `test/modules/catalog.test.ts`
- [X] T008 [P] Define render types per `data-model.md` RunMetadata (all fields), ReportLocale, PreparedProgram, EmbeddedData, Basemap (`data-model.md` Basemap.kind, Basemap.reason values, max 24 tiles), MapConfig, MapUsage, RenderedReport (`data-model.md` RenderedReport.layoutOrigin) in `src/render/types.ts`
- [X] T009 [P] Add `render-fallback` and `map-basemap-unavailable` to `USER_NOTE_CODES` and `unknown-field` and `invalid-map` to `LAYOUT_ERROR_CODES` (`data-model.md` UserNoteCode, LayoutErrorCode) in `src/compose/types.ts`
- [X] T010 [P] Write format tests: each `NumberFormat` in `it-IT` and `en-US` (1250 → `1.250`/`1,250`; rating 4.25 → `4,3`/`4.3`; percent 0.37 → `37%`; coordinate five decimals), locale derivation per `data-model.md` ReportLocale (it, en, de, unknown tag), null/NaN → `—`, in `test/render/format.test.ts`
- [X] T011 Implement `formatNumber(value, format, numberLocale)` and `reportLocale(language)` shared by Node and the browser (no Node-only imports) in `src/render/format.ts`
- [X] T012 [P] Write texts tests: every key exists in `it` and `en`, no digits in fixed texts, note codes of `data-model.md` UserNoteCode all covered, in `test/render/texts.test.ts`
- [X] T013 Implement the closed list of fixed page texts and note messages in Italian and English (`data-model.md` Testi fissi) in `src/render/texts.ts`
- [X] T014 [P] Write fields tests: available fields per data key from the store and catalog (table → declared columns; aggregate → `key`, `label`, `count`; `<run>.metrics` → metric names; `<run>.notes` → `code`, `message`; `<run>.params` → param names) on the Milan fixture, in `test/compose/fields.test.ts`
- [X] T015 Implement `availableFields(key, store, catalog)` and `columnFormat(key, field, catalog)` in `src/compose/layout/fields.ts`
- [X] T016 Write the component library for the page with `createLibrary`/`defineComponent` of `@openuidev/react-lang`: the 14 components of research R1 with the same names, positional props, enums, required fields and descriptions as the current `library.json`, plus `PlaceMap(rows, caption?)` (contracts/render.md) and the render-only optional `Col.format`; components may be stubs rendering children/text at this stage, in `src/render/browser/library.ts`
- [X] T017 Switch the generator to the new library: composer schema and prompt without `Col.format`, with `PlaceMap`; regenerate `src/compose/openui/library.json`; update `ALLOWED_COMPONENTS` and text props (`PlaceMap.caption` is text) in `scripts/build-openui-spec.ts`, `src/compose/openui/text-props.ts`
- [X] T018 Update the library test: schema of the 14 existing components identical to the previous one (snapshot taken before T017), `PlaceMap` present, generated file current; existing compose tests still green, in `test/compose/openui-library.test.ts`

**Checkpoint**: formati, testi, campi per chiave e libreria nuova; il compositore della 004 funziona come prima

---

## Phase 3: User Story 1 – Un report che si apre ovunque, da solo (Priority: P1) 🎯 MVP

**Goal**: dalla composizione si ottiene un unico documento HTML che, aperto senza rete, mostra tutte le sezioni, anche con l'impaginazione di riserva.

**Independent Test**: con l'LLM simulato sulla fixture di New York si genera la pagina; in Chromium senza rete ogni sezione è visibile, zero richieste, zero errori; lo stesso con la riserva e dentro un iframe.

- [X] T019 [P] [US1] Write program preparation tests: unreachable statements removed and listed, reachable ones kept in order; `dataKeys` sorted; `maps` collected, in `test/render/program.test.ts`
- [X] T020 [P] [US1] Write embed tests: only `dataKeys` embedded; `{ untrusted }` unwrapped (`data-model.md` EmbeddedData); keys sorted, in `test/render/embed.test.ts`
- [X] T021 [P] [US1] Write document tests: doctype, `lang`, viewport, CSP exactly as contracts/render.md with the hash of the inline script, the three JSON blocks, `<noscript>`, title escaped; same inputs → identical bytes (research R12), in `test/render/document.test.ts`
- [X] T022 [US1] Implement pruning and key/map collection on the `lang-core` AST (`data-model.md` PreparedProgram.program, PreparedProgram.dataKeys, PreparedProgram.prunedStatements, PreparedProgram.maps) in `src/render/program.ts`
- [X] T023 [US1] Implement data collection and safe JSON encoding (`<`, `>`, `&`, U+2028/2029 escaped; research R5) in `src/render/embed.ts`
- [X] T024 [US1] Implement the document assembly with CSP and SHA-256 of the inline script, reading and caching `dist/report-app.{js,css}` (research R5, R10) in `src/render/document.ts`
- [X] T025 [US1] Implement the page entry: read the three JSON blocks, `toolProvider` with `get_report_data` from the embedded data, `Renderer` of `react-lang` with the library, header and footer slots, one error boundary per child of the root showing the fixed "section unavailable" text (FR-010) in `src/render/browser/main.tsx`
- [X] T026 [US1] Implement the layout components Stack, Card, CardHeader, Separator, Tabs, TabItem, TextContent (plain text for now), Callout, Table/Col (plain for now), BarChart, HorizontalBarChart, PieChart, Series as SVG, and the base theme (card contrast, system fonts, light palette, print styles) in `src/render/browser/components/*.tsx`, `src/render/browser/theme.css`
- [X] T027 [US1] Implement `renderReport` per contracts/render.md: prepare, embed, assemble; on error with the LLM layout retry with `buildFallbackLayout` and add `render-fallback`; throw if the fallback fails too (research R12) in `src/render/render.ts`, `src/render/index.ts`
- [X] T028 [P] [US1] Write render tests: Milan and New York with fake-LLM layout and with fallback; composition without layout → page with header and notes only; renderer error forced → fallback + note; fallback error → thrown, in `test/render/render.test.ts`
- [X] T029 [US1] Write browser tests: New York (LLM layout and fallback) and Milan open offline with every section visible, zero requests, zero console errors, inside an `<iframe sandbox="allow-scripts">` too, and a component that throws shows the fixed text while the rest renders, in `test/render/browser/offline.test.ts`

**Checkpoint**: report completo e autosufficiente

---

## Phase 4: User Story 2 – Numeri giusti, scritti come li legge il lettore (Priority: P1)

**Goal**: segnaposto sostituiti con i valori formattati per lingua e tipo; celle e assi formattati; ordinamento sul valore.

**Independent Test**: composizioni con testi in italiano e in inglese: ogni segnaposto è sostituito e formattato; tabelle e grafici seguono lo stesso formato; ordinare per voto ordina numericamente.

- [X] T030 [P] [US2] Write placeholder tests: `{{leads.metrics.leadCount}}` 1250 → `1.250` (it) / `1,250` (en); rating → one decimal; params placeholders; missing/non-numeric value → `—` listed in `data-model.md` PreparedProgram.missingPlaceholders; replacement only in text literals; no `{{` left; `Col(…, q.reviewsCount)` annotated with `format` `count`, `Col(…, q.name)` not annotated, in `test/render/program.test.ts`
- [X] T031 [US2] Implement placeholder replacement on string literals of text props and `Col` format annotation from `columnFormat` (research R2, R3) in `src/render/program.ts`
- [X] T032 [US2] Implement number formatting in the page: `Col.format` cells, chart axes and tooltips with `formatNumber` and the report locale; header sort on the raw value, nulls last (FR-020) in `src/render/browser/components/Table.tsx`, `src/render/browser/components/charts.tsx`
- [X] T033 [US2] Write browser tests: Italian Milan page shows `4,3` and thousands with `.`; English New York page `4.3` and `,`; sorting the rating column orders 3.9 < 4.1 < 4.5 and puts nulls last, in `test/render/browser/table.test.ts`
- [X] T034 [US2] Write the SC-003 test: on every page of T028 the visible text digits of generated texts all come from resolved placeholders (compare the prepared program with the layout: no digit outside replaced spans) in `test/render/numbers.test.ts`

**Checkpoint**: numeri corretti e localizzati

---

## Phase 5: User Story 3 – I dati estratti non possono attaccare il lettore (Priority: P1)

**Goal**: testi ostili mostrati come testo, blocchi incorporati integri, collegamenti sicuri, nessuna rete.

**Independent Test**: dataset ostile → nessuno script eseguito, nessun elemento iniettato, `javascript:` non cliccabile, testi identici all'originale, zero richieste.

- [X] T035 [P] [US3] Build the hostile fixture helper (names with `<img onerror>`, `</script><script>`, `<!--`, U+2028, `{{x}}`; categories with markup; websites `javascript:`, `data:`, `http://ok.example`; markdown text with images, raw HTML and links) on top of `test/modules/helpers.ts` in `test/render/hostile.ts`
- [X] T036 [P] [US3] Write embed tests on the hostile data: blocks parse back to the original values, no `</script` or `<!--` in the HTML outside the app code, in `test/render/embed.test.ts`
- [X] T037 [US3] Implement the reduced markdown (bold, italic, lists, paragraphs, http/https links with `target="_blank" rel="noopener noreferrer nofollow"`; images, raw HTML and code shown as text) used by TextContent and Callout (research R5) in `src/render/browser/markdown.tsx`
- [X] T038 [US3] Implement safe links in table cells (only http/https strings in `website`-like columns) in `src/render/browser/components/Table.tsx`
- [X] T039 [US3] Write browser tests on the hostile page: zero dialogs, zero extra `img`/`script` elements, hostile strings visible verbatim, `javascript:`/`data:` not links, http links with the right `rel`/`target`, zero requests (SC-002) in `test/render/browser/hostile.test.ts`

**Checkpoint**: pagina sicura

---

## Phase 6: User Story 4 – Grafici e tabelle leggibili anche con molti dati (Priority: P2)

**Goal**: massimo 15 barre più "Altre", altezza adattiva, tabelle paginate, layout da telefono, messaggi di vuoto.

**Independent Test**: 38 categorie, 1.000 righe, larghezze 360 e 1.280 px: niente scorrimento interno dei grafici, niente contenuto fuori pagina, tabella a pagine, vuoti con messaggio.

- [X] T040 [P] [US4] Write chart grouping unit tests: single series sorted desc, top 15 + "Other (23)" with the summed value; pie 7 + other; multi-series unchanged order, in `test/render/charts.test.ts`
- [X] T041 [US4] Implement grouping and adaptive height (rows × 28 px + margins) in bar and pie charts (research R4) in `src/render/browser/components/charts.tsx`
- [X] T042 [US4] Implement table pagination (25 rows), truncation with full text on hover, horizontal scroll inside the card, and empty messages for tables and charts (FR-022) in `src/render/browser/components/Table.tsx`, `src/render/browser/components/charts.tsx`
- [X] T043 [US4] Implement the responsive layout: rows wrap to columns under 640 px, nothing wider than the viewport, print styles, in `src/render/browser/theme.css`
- [X] T044 [US4] Write browser tests at 360 and 1,280 px with New York (38 categories) and the fixture repeated to 1,000 rows: `scrollWidth ≤ clientWidth` for the page, no chart with inner scroll, 25 rows per page, empty aggregate shows the fixed text (SC-006) in `test/render/browser/layout.test.ts`

**Checkpoint**: report presentabile

---

## Phase 7: User Story 5 – Dove sono i lead: la mappa (Priority: P2)

**Goal**: `PlaceMap` validata e usata dalla riserva; sfondo Geoapify dietro interruttore e tetto giornaliero; ripiego sullo sfondo neutro.

**Independent Test**: con tessere e contatore simulati, la pagina di Milano incorpora le tessere, i punti sono nella posizione corretta, l'attribuzione è visibile, nessuna richiesta; con interruttore spento nessuna chiamata; al tetto nessuna chiamata; con errore del fornitore sfondo neutro e nota.

- [X] T045 [P] [US5] Write validation tests: `q.reviews` on `leads.all` → `unknown-field` listing available fields; field of an aggregate and of metrics checked; `PlaceMap` on an aggregate or on a table without `lat`/`lng` → `invalid-map`; `PlaceMap(q)` on `leads.all` accepted; existing 004 layouts still valid, in `test/compose/layout-validate.test.ts`
- [X] T046 [US5] Extend the layout validation with `unknown-field` and `invalid-map` using `availableFields` (research R6), message capped at `MAX_KEYS_IN_MESSAGE` fields, in `src/compose/layout/validate.ts`
- [X] T047 [US5] Add `PlaceMap` to the fallback layout for every table with `lat` and `lng` columns, and update the fallback test (still valid by construction) in `src/compose/layout/fallback.ts`, `test/compose/fallback.test.ts`
- [X] T048 [P] [US5] Write tile math tests: Web Mercator projection, zoom chosen so the bounding box fits 1,024 × 640 px, ≤ 24 tiles, lower zoom down to 9 then `area-too-large`, invalid coordinates excluded and counted, single point handled, in `test/render/map/tiles.test.ts`
- [X] T049 [US5] Implement bounding box, zoom choice and tile list (research R7) in `src/render/map/tiles.ts`
- [X] T050 [P] [US5] Write config tests: off by default; on only with all four variables valid (`data-model.md` MapConfig.enabled); `REPORT_MAP_DAILY_CREDITS` default 2,500, non-numeric rejected (research R8) in `test/render/map/config.test.ts`
- [X] T051 [US5] Implement `readMapConfig(env)` in `src/render/map/config.ts`
- [X] T052 [P] [US5] Write usage tests with an in-memory store: reservation under the cap succeeds and increments `data-model.md` MapUsage.credits and MapUsage.runs; over the cap refused without writing; read or write error → refused; UTC day key; consecutive runs never exceed the cap (SC-009) in `test/render/map/usage.test.ts`
- [X] T053 [US5] Implement the usage counter on the named store `gmaps-report-usage` with `ApifyClient({ token })`, reserve-before-fetch (research R9) in `src/render/map/usage.ts`
- [X] T054 [P] [US5] Write basemap tests with fake fetch and usage: disabled/not-configured → no fetch, `neutral` with reason; daily cap → no fetch, note `map-basemap-unavailable`; one tile failing or timeout → `neutral` `provider-error` with credits still counted; success → tiles as `data:image/png;base64` sorted by (x, y), only bounding box and zoom in the requested URLs (no place data) (`data-model.md` Basemap) in `test/render/map/basemap.test.ts`
- [X] T055 [US5] Implement the Geoapify tile fetch (`positron`, 6 concurrent, 10 s per tile, 20 s total, all or nothing) and `prepareBasemap` combining config, usage and tiles in `src/render/map/geoapify.ts`, `src/render/map/basemap.ts`; call it from `renderReport` when `PreparedProgram.maps` is not empty
- [X] T056 [US5] Implement `PlaceMap` in the page: tiles positioned from `Basemap.origin`, neutral background otherwise, points projected with the same math, first 10 rows highlighted, clustering of overlapping points recomputed on zoom (1×–2×), name on hover/tap, attribution always visible, count of rows without coordinates (FR-023) in `src/render/browser/components/PlaceMap.tsx`
- [X] T057 [US5] Write browser tests with fake tiles (solid-colour PNGs): Milan map shows the tiles and the points inside the frame, highlighted points distinct, attribution visible, zero requests; neutral background variant with the fixed text, in `test/render/browser/map.test.ts`

**Checkpoint**: mappa completa, spenta per impostazione predefinita

---

## Phase 8: User Story 6 – Il report dice da dove viene e cosa non copre (Priority: P3)

**Goal**: intestazione e riquadro finale con note e provenienza, nella lingua del report.

**Independent Test**: composizione con note → intestazione e note visibili nella lingua giusta, testo generato riconoscibile.

- [X] T058 [P] [US6] Write browser tests: header with search terms and location (or dataset id), place count and date formatted in the report locale; notes box with fixed texts in Italian for an Italian report and English otherwise; generated explanation shown in a distinct style; fallback note present when the layout is the fallback; provenance line, in `test/render/browser/notes.test.ts`
- [X] T059 [US6] Implement header and footer from the config block (`data-model.md` RunMetadata.source, RunMetadata.placeCount, RunMetadata.generatedAt) in `src/render/browser/components/Frame.tsx` and the config block content in `src/render/document.ts`

**Checkpoint**: tutte le storie complete

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T060 Wire stage 7 into the pipeline: build `RunMetadata`, call `renderReport` with the map dependencies from `readMapConfig(process.env)`, log the line of contracts/render.md, keep the "not implemented yet" warning only for stage 8; extend the pipeline test (fake gateway, fake LLM, map off: no fetch, report rendered, no charge, nothing stored) in `src/pipeline.ts`, `src/main.ts`, `test/compose/pipeline.test.ts`
- [X] T061 [P] Write the preview script producing the four files of quickstart.md §2 into `out/` with the fake LLM, and `--real-tiles <fixture>` reading the map variables (never run in CI, never without Marco's ok) in `scripts/render-preview.ts`
- [X] T062 [P] Write the performance and size tests: `renderReport` < 2 s with 2,000 places without map; document < 2 MB with 100 places and < 5 MB with 2,000; `dist/report-app.js` ≤ 1 MB (SC-004, SC-005) in `test/render/performance.test.ts`
- [X] T063 [P] Update docs: requirements O5, O6, O9, O10 and the map decision in `docs/requisiti.md`; layout, commands (`build-report-app`, `render-preview`, `test:browser`) and map variables in `CLAUDE.md`; table, pending items (Geoapify confirmation, real map test) in `docs/stato-progetto.md`; map variables in the README if present
- [X] T064 Run `npm run check`, `npm run build`, `prettier --check` and the quickstart scenarios, mark the tasks done and record any deviation at the end of this file
- [ ] T065 Open the PR to `main` with `gh api` (attribution lines, assignee `marco-sindoni`), attach the review files and the preview pages in the thread; never merge without Marco's approval

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2**: blocca tutto. T017 richiede T016; T018 richiede T017 (lo snapshot dello schema si prende prima di T017).
- **US1 (Phase 3)** dipende dalla Phase 2. **US2** e **US3** dipendono da US1 (T022, T025, T026).
- **US4** dipende da US1 (componenti). **US5**: T045–T053 dipendono solo dalla Phase 2; T055–T057 da US1.
- **US6** dipende da US1.
- **Phase 9** dopo tutte le storie; T065 per ultimo.

### Parallel Opportunities

- Setup: T003, T004, T005, T006 fra loro.
- Phase 2: T007, T008, T009, T010, T012, T014 insieme.
- US1: T019, T020, T021 insieme.
- US5: T045, T048, T050, T052 insieme, anche mentre si lavora a US2–US4.
- Polish: T061, T062, T063 insieme.

## Implementation Strategy

1. **Incremento 1 (MVP)**: Setup + Foundational + US1, cioè una pagina autosufficiente con i componenti nostri.
2. **Incremento 2**: US2 + US3, cioè numeri corretti e sicurezza.
3. **Incremento 3**: US4 + US5, cioè grafici e tabelle con molti dati e la mappa.
4. **Incremento 4**: US6 + Phase 9, cioè intestazione e note, pipeline, anteprima, documenti, verifica e PR.

Commit a fine fase, con `npm run check` verde a ogni commit.

## Deviazioni dall'implementazione (T064)

1. **Gruppi dei componenti nel prompt**: `library.json` usa gruppi nostri (layout, testo, dati, grafici, mappa) invece di quelli di `react-ui`; lo schema dei 14 componenti della 004 resta identico (test con lo snapshot `test/compose/fixtures/library-004.json`).
2. **Collegamenti nelle tabelle**: diventano cliccabili tutte le celle con un URL `http(s)`, non solo le colonne del sito; `javascript:` e gli altri schemi restano testo.
3. **Etichette delle lacune**: le etichette dei valori prodotti dai moduli (per esempio "No website") restano in inglese anche nei report italiani; solo i testi fissi della pagina sono tradotti. Da riprendere con le traduzioni (014).
4. **Test di FR-010**: l'errore di un componente si provoca con una lingua dei numeri non valida iniettata nel test, perché nessun dato valido fa fallire i componenti.
5. **Grafici a barre**: `BarChart` passa da solo alle barre orizzontali sopra le 8 etichette, oltre a `HorizontalBarChart`.
6. **Istruzioni non raggiungibili**: vengono rimosse anche le `Query` non usate, che il parser di OpenUI non segnala come orfane.
7. **`validateLayout`**: nuovo parametro facoltativo `catalog` (predefinito il catalogo MVP) per controllare i campi letti.
8. **Error boundary**: il renderer di OpenUI ha già un suo boundary interno che nasconde il componente; ogni componente nostro è quindi avvolto in un boundary proprio (`guarded()`) che mostra "Sezione non disponibile".
9. **`MapConfig.requested`**: campo in più per distinguere `disabled` (interruttore spento) da `not-configured` (acceso ma senza chiave o token).
10. **Prenotazione dei crediti**: `usage.reserve` restituisce `'reserved' | 'over-cap' | 'unavailable'` invece di un booleano, per distinguere le note `daily-cap` e `usage-unavailable` (contratto aggiornato).
11. **Motivo `no-map`**: nuovo motivo di sfondo neutro quando l'impaginazione non contiene mappe, solo nel log.
12. **Data del report**: `RunMetadata.generatedAt` è l'ora dell'acquisizione dei dati (`provenance.acquiredAt`), così il rendering resta deterministico.
13. **Tessere controllate**: una risposta del fornitore che non è un PNG conta come errore del fornitore (sfondo neutro, crediti contati).
14. **Anteprime**: `scripts/render-preview.ts` riusa le fixture e il finto LLM dei test (`test/render/helpers.ts`).
