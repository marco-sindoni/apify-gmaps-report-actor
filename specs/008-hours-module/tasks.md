---
description: 'Task list for 008 – Modulo hours (fasce orarie scoperte)'
---

# Tasks: Modulo `hours` (fasce orarie scoperte)

**Input**: Design documents from `/specs/008-hours-module/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/hours.md, quickstart.md

**Status**: Approvati (2026-12-19)

**Tests**: richiesti (costituzione, principio IV). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. LLM sempre simulato; nessuna rete, nessun costo. L'unico passo a pagamento (T050, prova con l'LLM vero) è facoltativo e parte solo con l'ok di Marco.

**Organization**: per user story, in ordine di priorità: US2 → US1 → US6 (P1), US3 → US4 → US5 (P2). La griglia della settimana (US2) viene prima perché la classifica (US1) si calcola su di essa. Formati orari, dichiarazioni e tetto dei token servono a tutte le storie e stanno nelle fondamenta.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US6)

---

## Phase 1: Setup

**Purpose**: cartelle, configurazione, schemi

- [x] T001 Create `src/modules/hours/` and `test/modules/hours/`, and `src/modules/hours/config.ts` with every threshold and weight of data-model.md Configurazione (`OPEN_MINUTES`, `ACTIVE_SHARE`, `MIN_CONTEXT_SHARE`, `WEIGHTS`, `UNCOVERED_MIN`, `LATE_HOUR`, `MIN_PLACES`, `MAX_COVERERS`, `DEFAULT_TOP_K`, `HALF_OPEN_SHARE`), frozen
- [x] T002 [P] Define the result schemas in Zod: WeekSlot, Reason, UncoveredBand, Coverer, PlaceHours, selection row, the closed note codes and the metric names (data-model.md WeekSlot, Reason, UncoveredBand, Coverer, PlaceHours, Selezione, Metriche, Note), and `HoursParamsSchema` with defaults and the `fromHour < toHour` rule (data-model.md HoursParams), in `src/modules/hours/schema.ts`, `src/modules/hours/params.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: formati orari, dichiarazioni per la griglia, tetto del catalogo, conteggio per ora

**⚠️ CRITICAL**: nessuna user story può partire prima della fine di questa fase

- [x] T003 [P] Test the new formats `weekday`, `hour`, `weekband` in Italian and English: day names Monday-based, hours 0–24 ("24" / "12 AM"), bands with one or more days, bands past midnight (`toHour` up to 30, "sab 22–2"), invalid values shown as "—"; placeholders with these formats resolved in Node (contracts/hours.md, Formati), in `test/render/format.test.ts`
- [x] T004 Add `weekday`, `hour`, `weekband` to `NUMBER_FORMATS` and implement them in `formatNumber` with `Intl.DateTimeFormat` (shared by Node and page), plus a `encodeWeekband`/`decodeWeekband` pair, in `src/modules/types.ts`, `src/render/format.ts`
- [x] T005 [P] Test `checkTableDeclarations`: `weekValue` must be a numeric declared column on a table that declares `day` and `hour` (data-model.md WeekSlot, dichiarazione `weekValue`), in `test/modules/catalog.test.ts`
- [x] T006 Add `WEEK_GRID_COLUMNS` and optional `weekValue` to `TableDeclaration`, with the registration checks, in `src/modules/types.ts`, `src/modules/catalog.ts`
- [x] T007 Raise `CATALOG_TOKEN_CAP` to 2,400 and update its test (research R10), in `src/modules/tokens.ts`, `test/modules/tokens.test.ts`
- [x] T008 [P] Test minutes open per hour and the week count on built places: 30-minute rule (19:30 opening not counted at 19, 19:30 closing counted), `open24h` = 60 minutes, `closed` = 0, overnight intervals already on the next day, base per day without `hours = null` and `unknown` days (research R1, R2), in `test/modules/hours/week.test.ts`
- [x] T009 Implement minutes open, the 7×24 counts and the per-day bases for offer and context, in `src/modules/hours/week.ts`

**Checkpoint**: formati e conteggio per ora pronti e testati; `npm run check` verde senza comportamenti nuovi

---

## Phase 3: User Story 2 - La settimana a colpo d'occhio (Priority: P1)

**Goal**: tabella `week` di 168 righe e componente `WeekGrid` nella pagina

**Independent Test**: sulle due fixture ogni cella di `week` coincide con un conteggio indipendente fatto nel test; la pagina di prova mostra la `WeekGrid` con legenda, girata su telefono

### Tests for User Story 2

- [x] T010 [P] [US2] Test the `week` table on both fixtures against an independent count written in the test: 168 rows Monday 0 … Sunday 23, `offerShare` null when the base is 0, context columns null outside context mode; Milano "Farmacia" Wednesday 10 all pharmacies open, Sunday 9 fewer (spec US2 scenario 1), in `test/modules/hours/fixtures.test.ts`
- [x] T011 [P] [US2] Test layout validation of `WeekGrid`: whole table Query with `day` and `hour`, `value` a numeric column of that table, errors listing allowed tables and columns (contracts/hours.md, WeekGrid), in `test/compose/layout-validate.test.ts`
- [x] T012 [P] [US2] Test the fallback layout: a table with `weekValue` is shown only as `WeekGrid` (no 168-row table); the layout still passes validation, in `test/compose/fallback.test.ts`
- [x] T013 [P] [US2] Test that `annotateWeekGrids` (like `annotateZoneMaps`) adds the declared format of the value column, in `test/render/program.test.ts`
- [x] T014 [P] [US2] Browser test in Chromium: one cell per valid row, invalid or repeated rows counted in the caption, fixed percent classes or 5 equal intervals, null cells hatched with "fascia non attiva", `uncovered` cells bordered with the legend entry, day and hour names in the report language, value in `<title>` and in the caption on tap, rotated layout at 360 px and horizontal at 1280 px without horizontal scrolling beyond the grid (SC-006), in `test/render/browser/week-grid.test.ts`

### Implementation for User Story 2

- [x] T015 [US2] Implement `runHours` up to the `week` table (scores still null), context mode rule and params `categories`, in `src/modules/hours/index.ts`
- [x] T016 [US2] Implement `WeekGrid` (CSS grid, classes, legend, titles, caption, rotation by container width) and its CSS, in `src/render/browser/components/WeekGrid.tsx`, `src/render/browser/theme.css`
- [x] T017 [US2] Add `WeekGrid(rows, value, caption?)` to the component spec and the "Charts" group notes, register it in the page library, add the new fixed texts in Italian and English, regenerate `library.json` with `npx tsx scripts/build-openui-spec.ts`, in `src/render/components-spec.ts`, `src/render/browser/library.tsx`, `src/render/texts.ts`, `src/compose/openui/library.json`
- [x] T018 [US2] Validate `WeekGrid` in layouts, use it in the fallback layout instead of the table, annotate its value format, in `src/compose/layout/validate.ts`, `src/compose/layout/fallback.ts`, `src/render/program.ts`

**Checkpoint**: US2 funzionante: griglia della settimana visibile in una pagina di prova

---

## Phase 4: User Story 1 - Fasce scoperte in ordine, con i motivi (Priority: P1) 🎯 MVP

**Goal**: classifica delle fasce scoperte unite, con punteggio, motivi e numeri

**Independent Test**: sulla fixture di Milano con "Farmacia" la sera dei feriali e la domenica mattina sono in classifica e le ore 9–19 dei feriali no; due esecuzioni identiche

### Tests for User Story 1

- [x] T019 [P] [US1] Test active slots and score on built cases: active if the best day share at that hour ≥ 0.25 or (context mode) context share ≥ 0.25; `day` and `context` signals; score = max of weighted signals; uncovered from 40; reasons from 0.4 with their values (research R3, R4; data-model.md Reason), in `test/modules/hours/score.test.ts`
- [x] T020 [P] [US1] Test band merging and order: consecutive hours, a band reaching 24 continuing into the next day, same hours on consecutive days merged (no Sunday→Monday wrap of days), averaged score and shares, `openMin`, `base`, union of reasons, order by score, slots, then start; `band` encoding and English `label` (research R5, R6; data-model.md UncoveredBand), in `test/modules/hours/bands.test.ts`
- [x] T021 [P] [US1] Test on the real fixtures: Milano "Farmacia" bands as research R5 (Mon–Sat 20–24 first), no ranked slot between 1 and 7; Milano without categories and New York without categories as research R5 with note `no-context`; identical results on two runs (SC-001, SC-003), in `test/modules/hours/fixtures.test.ts`

### Implementation for User Story 1

- [x] T022 [US1] Implement active slots, signals, score and reasons, filling `score` and `uncovered` in the `week` table, in `src/modules/hours/score.ts`
- [x] T023 [US1] Implement band merging, encoding, English labels and order, the `bands` table, the selection (top `topK`, reason codes only) and the `declared-hours` and `no-context` notes, in `src/modules/hours/bands.ts`, `src/modules/hours/index.ts`

**Checkpoint**: US1 funzionante dal modulo, senza ancora catalogo

---

## Phase 5: User Story 6 - Integrazione nel catalogo e nel report (Priority: P1)

**Goal**: `hours` nel catalogo, nei moduli predefiniti, nel riepilogo e in `places.json`

**Independent Test**: pipeline completa con LLM simulato e una domanda sugli orari: il compositore sceglie `hours`, il report mostra classifica e `WeekGrid`, il riepilogo ha la testata e le prime fasce, `places.json` ha gli orari di ogni attività

### Tests for User Story 6

- [x] T024 [P] [US6] Test the catalog: `hours` available with readable hours ≥ 50% and a supported language, unavailable with the 001 reason otherwise; description with params, tables, aggregate and metrics and no rows; catalog description with three modules under `CATALOG_TOKEN_CAP`; select call under `SELECT_INPUT_CAP` with the longest allowed question; composer package under the 004 caps with `topK` 25 (contracts/hours.md, Catalogo), in `test/modules/catalog.test.ts`, `test/compose/budget.test.ts`, `test/modules/performance.test.ts`
- [x] T025 [P] [US6] Test default runs and outputs: with no question `hours` runs with defaults next to `leads` and `density`; the summary has the four headline metrics and `topRows["hours.bands"]` with `summaryColumns`, English labels and reason codes; `places.json` has `results.hours` for every place (contracts/hours.md, Riepilogo e dettaglio), in `test/output/summary.test.ts`, `test/output/details.test.ts`
- [x] T026 [P] [US6] Test the composition with the fake LLM: "in che orari mancano farmacie aperte?" (Milano) selects `hours` with "Farmacia"; "When are restaurants closed late at night?" (New York) selects `hours` with `fromHour` 20; the LLM layouts with `WeekGrid` and `{{hours.metrics.topBand}}` validate without fallback (SC-005), in `test/compose/select-flow.test.ts`, `test/compose/pipeline.test.ts`, `test/compose/layouts.ts`

### Implementation for User Story 6

- [x] T027 [US6] Declare `hoursModule` (title, description, questions, `requires: ['hoursParsed']`, tables with `weekValue`, `summaryColumns`, `placeKey`/`placeColumns` on the internal `placeHours`, aggregate `byDay`, metrics with formats including `topBand` as `weekband`, headline), in `src/modules/hours/index.ts`
- [x] T028 [US6] Register `hoursModule` in `MVP_MODULES` after `density` and export it, in `src/modules/catalog.ts`, `src/modules/index.ts`
- [x] T029 [US6] Add the two new questions (16 in all) with expected choices, the fake LLM answers and layouts for them; mention `WeekGrid` and the `weekband` placeholders in the layout instructions, in `scripts/compose-eval.ts`, `test/compose/fake-llm.ts`, `test/compose/layouts.ts`, `src/compose/layout/prompt.ts`

**Checkpoint**: P1 completo: `hours` arriva nel report, nel riepilogo e nel dettaglio

---

## Phase 6: User Story 3 - Chi copre le fasce scoperte (Priority: P2)

**Goal**: orari per attività e tabella "chi copre"

**Independent Test**: sulla fixture di Milano le farmacie aperte 24 ore coprono tutte le fasce scoperte e stanno in cima a `coverers`; le ore settimanali di attività scelte coincidono con il calcolo a mano

### Tests for User Story 3

- [x] T030 [P] [US3] Test per-place hours: `weeklyHours` with one decimal, `hoursComplete` false with unknown days and null without hours, `sunday`, `late` (hour 22), `open24h`, `bandsCovered`; hand-checked values for three Milano places; `coverers` ordered by bands covered, weekly hours, name, id, at most 50 rows, with `lat`/`lng` (research R8; data-model.md Coverer, PlaceHours), in `test/modules/hours/places.test.ts`

### Implementation for User Story 3

- [x] T031 [US3] Implement per-place hours and the `coverers` and internal `placeHours` tables, and the metrics `sundayShare`, `lateShare`, `open24hPlaces`, in `src/modules/hours/places.ts`, `src/modules/hours/index.ts`

**Checkpoint**: US3 funzionante

---

## Phase 7: User Story 4 - Analisi impostata sulla domanda (Priority: P2)

**Goal**: categorie, giorni, ore e numero di fasce impostabili

**Independent Test**: sulla fixture di Milano con categoria, giorni e ore fissati griglia e classifica coincidono con quelle calcolate nel test

### Tests for User Story 4

- [x] T032 [P] [US4] Test params: `{}` valid with defaults; category match on primary or additional category, case-insensitive; `days` and `fromHour`/`toHour` restrict only the ranking (week table unchanged, scores null outside) with note `filtered`; `toHour ≤ fromHour`, hour 25, day 7, repeated days and unknown settings refused by the catalog with allowed values; no matching category gives no ranking and note `no-matching-category` (data-model.md HoursParams), in `test/modules/hours/params.test.ts`

### Implementation for User Story 4

- [x] T033 [US4] Apply `days`, `fromHour`, `toHour` before merging, `topK` on the selection, `no-matching-category` and `filtered`, in `src/modules/hours/index.ts`, `src/modules/hours/score.ts`

**Checkpoint**: US4 funzionante

---

## Phase 8: User Story 5 - Limiti dichiarati (Priority: P2)

**Goal**: nessuna conclusione sbagliata in silenzio: orari mancanti, poche attività, nessuna fascia scoperta

**Independent Test**: casi costruiti per ogni limite con le note attese e nessuna classifica non giustificata

### Tests for User Story 5

- [x] T034 [P] [US5] Test notes and no-ranking paths: half of the places without hours (no fake uncovered bands, `hours-missing` with the count); fewer than 10 offer places with hours (`too-few-places`, no ranking); all open 24 hours or identical hours every day (`no-uncovered`, empty ranking); `declared-hours` on every report with a ranking (FR-013, FR-014; data-model.md Note), in `test/modules/hours/notes.test.ts`
- [x] T035 [P] [US5] Test edge cases: band across Saturday midnight kept as one band, a place closed all week, two runs in one report (`hours` and `hours2`), hostile place names (principle III), in `test/modules/hours/edge.test.ts`

### Implementation for User Story 5

- [x] T036 [US5] Implement the remaining notes, the `byDay` aggregate, the remaining metrics and the no-ranking paths, in `src/modules/hours/index.ts`

**Checkpoint**: tutte le user story funzionanti

---

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T037 [P] Performance test: `hours` on 2,000 places under 1 s (SC-004), in `test/modules/performance.test.ts`
- [x] T038 [P] Untrusted text test: hostile place names never reach the composer outside `{ untrusted }` and are escaped in the page; `WeekGrid` captions with digits refused (principle III), in `test/compose/untrusted.test.ts`, `test/render/hostile.ts`
- [x] T039 Update existing tests that count default runs or the catalog (three modules), in `test/`
- [x] T040 Add an hours question to each fixture in the previews, in `scripts/render-preview.ts`
- [x] T041 Run `npx tsx scripts/render-preview.ts`, check the pages on phone and desktop sizes and publish them as artifacts for Marco (not as `.html` files)
- [x] T042 Run `npm run check` (typecheck, lint, node and browser tests) and fix what fails
- [x] T043 [P] Update `docs/requisiti.md` (A2: `hours` done with spec 008; service hours and zones × hours as "Dopo") and `docs/stato-progetto.md` (008 done, decisions: one-hour slots, score, `WeekGrid`, formats, catalog cap)
- [x] T044 Update `CLAUDE.md` layout notes if new commands or folders need it (only `src/modules/hours/`)
- [x] T045 Record deviations and notes at the end of this file
- [x] T046 Open the PR to `main` with the review summary attached for Marco; merge only with his approval
- [x] T047 Remind Marco in the PR message about the optional real-LLM check (T050)
- [ ] T048 After the merge of the other parallel spec (009) if it lands first: rebase on `main`, recheck `CATALOG_TOKEN_CAP` with four modules and the select call cap
- [x] T049 [P] Measure the select call input tokens with three modules on both fixtures and write them in `docs/stato-progetto.md` for the pricing of spec 010
- [x] T050 OPTIONAL, PAID, only with Marco's explicit ok: real-LLM check of the two hours questions with `scripts/real-runs.ts --confirm-paid-run 15 16` (about $0.01 of LLM plus compute), results in `docs/run-reali-008.md`

---

## Dependencies & Execution Order

- **Setup (1)** → **Foundational (2)** → US2 (3) → US1 (4) → US6 (5) → US3 (6) → US4 (7) → US5 (8) → Polish (9)
- US1–US5 all touch `src/modules/hours/index.ts`: done in sequence; their tests ([P]) can be written in parallel
- `WeekGrid` work (T011–T014, T016–T018) only needs Phase 2 and can run alongside T015
- US6 needs US1 and US2 (tables and `WeekGrid` for the layouts)
- T048 only if 009 reaches `main` first; T050 needs the PR and Marco's ok

## Parallel Opportunities

- Phase 2: T003, T005, T008 together
- US2: T010–T014 together; T016–T017 while T015 is in progress
- US1: T019, T020, T021 together
- US6: T024, T025, T026 together
- US5: T034, T035 together
- Polish: T037, T038, T043, T049 together

## Implementation Strategy

1. **MVP** (Phases 1–4): week grid in the page and ranked uncovered bands with reasons; testable on their own.
2. **P1 complete** (Phase 5): module in the catalog, in the report, in the summary and in `places.json`.
3. **P2** (Phases 6–8): who covers the bands, settings from the question, declared limits.
4. PR to `main` only with `npm run check` green and previews published; merge only with Marco's approval; real-LLM check only with his ok.

---

## Deviazioni e note (implementazione, 2026-12-19)

1. **Colonna `allDay` invece di `open24h`** in `coverers` e `placeHours`: il layout di riserva trasforma il nome della colonna in titolo ("Open24h") e la regola "niente cifre nei testi" lo rifiutava. La metrica `open24hPlaces` resta con il suo nome. Aggiornati data-model, research e contratto.
2. **Nuovo codice di errore del layout `invalid-chart`**: `WeekGrid` su una tabella senza colonne `day`/`hour`, su una selezione parziale o con un valore non numerico viene rifiutato con questo codice.
3. **Il valore di `WeekGrid` esclude anche i formati orari** (`weekday`, `hour`, `weekband`) oltre a `coordinate`: colorare la griglia con un giorno o un'ora non ha senso.
4. **Report interamente nella lingua del report** (regola di Marco in revisione, vale per tutti i moduli): motivi di orari e zone, lacune e canale di contatto dei lead, etichette delle fasce, giorni, riga "altre categorie", note dei moduli (tradotte per codice con i numeri in `values`, formattati nella lingua) e tutta l'impaginazione di riserva (titoli, metriche, tabelle, colonne, mappa, note) ora seguono la lingua del report (`src/render/labels.ts`, `src/render/module-notes.ts`, `src/compose/layout/fallback-texts.ts`). Riepilogo JSON e `places.json` restano in inglese. Nuova anteprima `preview-milano-fallback-it.html`. Un modulo nuovo (009) deve aggiungere le sue traduzioni: i test controllano che siano complete.
5. **Test del budget della chiamata di scelta**: con tre moduli il catalogo vale circa 2.200 token stimati (leads 623, density 734, hours 762), quindi le lunghezze di prova di `budget.test.ts` sono state spostate. Chiamata di scelta: circa 3.970 token stimati (limite 5.000); layout circa 7.300 (limite 16.000).
6. **Domande di prova**: le domande orarie sono la 15 e la 16; la ricerca reale di `real-runs.ts` diventa la 17.
7. **Celle notturne non tratteggiate** nella preview Milano farmacie: le farmacie aperte 24 ore danno una quota diversa da zero, quindi quelle ore non sono "inattive". È il comportamento voluto (R3).
8. **T048 aperta**: la 009 non è ancora su `main`; se arriva prima di questa PR, rifare il rebase e ricontrollare `CATALOG_TOKEN_CAP` con quattro moduli.
9. **T050**: vedi punto 10.
10. **T050 fatta** (ok di Marco, 2026-12-19): scelte giuste 6 su 6 in tre giri. Nei primi due giri l'LLM scriveva orari in chiaro e 2 report su 4 finivano sulla riserva. Correzione: metriche `windowStart` e `windowEnd` (formato ora), regola del prompt e messaggio di correzione su giorni, ore e orari, descrizioni delle metriche senza cifre, luogo dell'errore nel registro (`places`). Terzo giro: 2 su 2 accettate al primo tentativo. Dettagli in `docs/run-reali-008.md`.
