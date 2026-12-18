---
description: 'Task list for 007 – Modulo density (zone poco servite)'
---

# Tasks: Modulo `density` (zone poco servite)

**Input**: Design documents from `/specs/007-density-module/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/density.md, quickstart.md

**Status**: Approvati (2026-12-18)

**Tests**: richiesti (costituzione, principio IV). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. LLM sempre simulato; nessuna rete, nessun costo. L'unico passo a pagamento (T052, prova con l'LLM vero) è facoltativo e parte solo con l'ok di Marco.

**Organization**: per user story, in ordine di priorità: US1 → US2 → US5 (P1), US3 → US4 (P2). Griglia, isolate e nomi delle zone servono a tutte le storie e stanno nelle fondamenta.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US5)

---

## Phase 1: Setup

**Purpose**: cartelle, configurazione, schemi

- [x] T001 Create `src/modules/density/` and `test/modules/density/`, and `src/modules/density/config.ts` with every threshold and weight of data-model.md Configurazione (`MIN_PLACES`, `MIN_ZONE_PLACES`, `MIN_DEMAND_OFFER`, `CANDIDATE_SIZES`, `MAX_GRID_CELLS`, `MIN_CONTEXT_SHARE`, `WEIGHTS`, `UNDERSERVED_MIN`, `HIGH_DEMAND_D`, `LOW_SHARE_S`, `ISOLATION`, `MAX_GAPS`, `GAP_MIN_NEIGHBORS`, `BY_ZONE_ROWS`), frozen
- [x] T002 [P] Define the result schemas in Zod: Zone, RankedZone, Reason, PossibleGap, PlaceZone, selection row, the closed note codes and the metric names (data-model.md Zone.ref, Zone.label, Zone.places, Zone.offer, Zone.context, Zone.offerDensity, Zone.reviews, Zone.reviewsPerPlace, Zone.avgRating, Zone.judgeable, Zone.score, Zone.underserved, Zone.lat, Zone.lng, Zone.south, Zone.west, Zone.north, Zone.east; RankedZone.rank, RankedZone.reasons; Reason.code, Reason.label, Reason.values; PossibleGap.ref, PossibleGap.populatedNeighbors; PlaceZone.id, PlaceZone.zone; Metriche; Note), in `src/modules/density/schema.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: campi nuovi di `Place`, contesto della raccolta, aggiunte alle dichiarazioni, parametri condivisi, griglia

**⚠️ CRITICAL**: nessuna user story può partire prima della fine di questa fase

- [x] T003 [P] Test: normalization fills `postalCode` and `neighborhood` verbatim from the scraper row, null when missing or blank, on both fixtures (Milano: postal code on every place, neighborhood always null; New York: both present) and on hostile values, in `test/data/normalize.test.ts`
- [x] T004 Add `postalCode` and `neighborhood` to `PlaceSchema`, the raw row schema and normalization (data-model.md Place.postalCode, Place.neighborhood); update test helpers that build places, in `src/data/types.ts`, `src/data/raw-schema.ts`, `src/data/normalize.ts`, `test/modules/helpers.ts`
- [x] T005 [P] Test: `checkTableDeclarations` rejects a `zoneValue` that is not a numeric declared column or on a table without `south`/`west`/`north`/`east`; `internal` tables are left out of `describe()` and of the layout data keys but still reach `places.json` (data-model.md TableDeclaration.zoneValue, TableDeclaration.internal), in `test/modules/catalog.test.ts`, `test/output/details.test.ts`
- [x] T006 Add optional `zoneValue` and `internal` to `TableDeclaration` with the registration checks; skip `internal` tables in `describe()`, in `describeKeys`/field lookup of the layout and in the fallback layout, in `src/modules/types.ts`, `src/modules/catalog.ts`, `src/compose/layout/prompt.ts`, `src/compose/layout/fields.ts`, `src/compose/layout/fallback.ts`
- [x] T007 [P] Test: the pipeline passes `collection` to module runs: `truncatedByLimit` from the quality report and `searchLimitReached` true only in search mode when rows received ≥ `maxPlaces` (research R9), in `test/modules/pipeline.test.ts`
- [x] T008 Add `collection` to `ModuleContext` (data-model.md ModuleContext.collection), compute it in `runPipeline` from quality and provenance, pass it through `compose` and `planRuns` to `catalog.run` and `runDefaultModules` (default `{ truncatedByLimit: 0, searchLimitReached: false }`), in `src/modules/types.ts`, `src/modules/catalog.ts`, `src/modules/defaults.ts`, `src/compose/compose.ts`, `src/compose/select/plan.ts`, `src/pipeline.ts`
- [x] T009 Move the `categories` schema and the category match of `leads` to a shared file and use them from `leads`; make the `topK` description identical in both modules ("Rows in the selection for the composer"); existing leads tests stay green (research R10), in `src/modules/shared.ts`, `src/modules/leads/params.ts`, `src/modules/leads/index.ts`
- [x] T010 [P] Test the grid: local projection and cell index, readable references (columns A…Z, AA… west to east, rows from north), bounds back in degrees, cell area = side² within 1% at the fixtures' latitudes; automatic side = candidate with most zones of ≥ 3 places, ties to the smaller, candidates over `MAX_GRID_CELLS` skipped; Milano 1 km and New York 2 km (research R1, R2), in `test/modules/density/grid.test.ts`
- [x] T011 Implement projection, cell assignment, references, bounds and automatic side choice, in `src/modules/density/grid.ts`
- [x] T012 [P] Test isolated places: none excluded on both fixtures; a place in another city excluded; no exclusion when more than 5% would be excluded (research R3), in `test/modules/density/isolated.test.ts`
- [x] T013 Implement the isolation rule `max(15 km, Q3 + 3·IQR)` from the median point with the 5% cap, in `src/modules/density/isolated.ts`
- [x] T014 [P] Test zone names: most frequent postal code (ties alphabetical) with " +N", " · " and most frequent neighborhood when present, grid reference when neither (research R6); Milano "20124", New York "10309 · Charleston", in `test/modules/density/labels.test.ts`
- [x] T015 Implement zone names, in `src/modules/density/labels.ts`

**Checkpoint**: griglia, isolate e nomi pronti e testati; `npm run check` verde senza comportamenti nuovi

---

## Phase 3: User Story 1 - Zone poco servite in ordine, con i motivi (Priority: P1) 🎯 MVP

**Goal**: classifica delle zone giudicabili con punteggio 0–100, motivi e numeri

**Independent Test**: sulla fixture di Milano con categoria "Farmacia" una zona con ristoranti e nessuna farmacia è in classifica con `noOffer` davanti alle zone del centro; due esecuzioni identiche; zone con meno di 3 attività fuori classifica

### Tests for User Story 1

- [x] T016 [P] [US1] Test signals and score on built cases: demand `D` on log2 scale clamped to ±2, neutral 0.5 with offer < 2 or median 0; scarcity `S` from zone share vs area share, 1 with no offer; context mode only with categories and ≥ 10% other places; weights 50/50, demand only otherwise; underserved from 60 (research R4), in `test/modules/density/score.test.ts`
- [x] T017 [P] [US1] Test reasons and order: `noOffer`, `lowShare`, `highDemand` with their values, empty list for low scores; order by score, then zone reviews, then reference (data-model.md Reason.code, Reason.values; RankedZone.rank), in `test/modules/density/score.test.ts`
- [x] T018 [P] [US1] Test on the real fixtures: Milano with "Farmacia" (a `noOffer` zone ahead of central 20124), New York demand only with note `no-context`, a single highly reviewed place never ranked, identical results on two runs, in `test/modules/density/fixtures.test.ts`

### Implementation for User Story 1

- [x] T019 [US1] Implement per-zone figures (offer, context, reviews, reviews per place, average rating, judgeable) and signals, score, reasons and order, in `src/modules/density/score.ts`
- [x] T020 [US1] Implement `runDensity` up to the `ranking` table, the selection (top `topK`, label as `{ untrusted }`, reason codes only) and the `relative-measure` and `no-context` notes; params schema with defaults (data-model.md DensityParams.categories, DensityParams.cellSizeMeters, DensityParams.topK), in `src/modules/density/index.ts`, `src/modules/density/params.ts`

**Checkpoint**: US1 funzionante dal modulo, senza ancora catalogo né mappa

---

## Phase 4: User Story 2 - Dove si concentra l'offerta (Priority: P1)

**Goal**: tabella di tutte le zone, aggregato per zona e mappa per zone colorate

**Independent Test**: sulle due fixture la somma delle attività per zona è uguale alle attività analizzate meno le isolate; la pagina di prova mostra la `ZoneMap` con legenda, nome della zona al tocco e sfondo neutro

### Tests for User Story 2

- [x] T021 [P] [US2] Test the `zones` table and the `byZone` aggregate on both fixtures: one row per zone with places, sums equal the analyzed places, Milano's top zone in 20124, `byZone` top 10 by offer (data-model.md Zone; Aggregato byZone), in `test/modules/density/fixtures.test.ts`
- [x] T022 [P] [US2] Test layout validation of `ZoneMap`: whole table Query with bounds, `value` a numeric column of that table, errors listing allowed tables and columns (contracts/density.md, ZoneMap), in `test/compose/layout-validate.test.ts`
- [x] T023 [P] [US2] Test the fallback layout: a table with bounds gets a `ZoneMap` with its `zoneValue` instead of a `PlaceMap`; the layout still passes validation, in `test/compose/fallback.test.ts`
- [x] T024 [P] [US2] Test the basemap: `collectMaps` collects `ZoneMap`; `mapPoints` adds the four corners of rows with bounds so tiles cover all cells, in `test/render/program.test.ts`, `test/render/map/tiles.test.ts`
- [x] T025 [P] [US2] Browser test in Chromium: cells drawn for valid bounds, 5 equal-interval classes (one when all equal), null values hatched with the legend entry, legend limits formatted in the report language, name and value in `<title>` and in the caption on tap, zoom and drag as `PlaceMap`, neutral background note, hostile zone names escaped (SC-006), in `test/render/browser/zone-map.test.ts`

### Implementation for User Story 2

- [x] T026 [US2] Add the `zones` table and the `byZone` aggregate to `runDensity`, in `src/modules/density/index.ts`
- [x] T027 [US2] Extract frame, projection use, zoom and drag controls, basemap images and attribution from `PlaceMap` into a shared `MapStage`; `PlaceMap` keeps its behavior (existing browser tests stay green), in `src/render/browser/components/MapStage.tsx`, `src/render/browser/components/PlaceMap.tsx`
- [x] T028 [US2] Implement `ZoneMap` on `MapStage` (cells, classes, legend, titles, caption) and its CSS, in `src/render/browser/components/ZoneMap.tsx`, `src/render/browser/theme.css`
- [x] T029 [US2] Add `ZoneMap(rows, value, caption?)` to the component spec and the "Maps" group notes, register it in the page library, add the new fixed texts in Italian and English, regenerate `library.json` with `npx tsx scripts/build-openui-spec.ts`, in `src/render/components-spec.ts`, `src/render/browser/library.tsx`, `src/render/texts.ts`, `src/compose/openui/library.json`
- [x] T030 [US2] Validate `ZoneMap` in layouts, use it in the fallback layout, collect it for the basemap and read bounds in `mapPoints`, in `src/compose/layout/validate.ts`, `src/compose/layout/fallback.ts`, `src/render/program.ts`, `src/render/map/tiles.ts`

**Checkpoint**: US2 funzionante: zone e mappa per zone visibili in una pagina di prova

---

## Phase 5: User Story 5 - Integrazione nel catalogo e nel report (Priority: P1)

**Goal**: `density` nel catalogo, nei moduli predefiniti, nel riepilogo e in `places.json`

**Independent Test**: pipeline completa con LLM simulato e una domanda sulle zone: il compositore sceglie `density`, il report mostra classifica e `ZoneMap`, il riepilogo ha la testata e le prime zone, `places.json` ha la zona di ogni attività

### Tests for User Story 5

- [x] T031 [P] [US5] Test the catalog: `density` available with coordinates ≥ 90%, unavailable with the 001 reason otherwise; description with params, tables, aggregate and metrics and no rows; catalog description with two modules under `CATALOG_TOKEN_CAP`; composer package under the 004 caps with `topK` 25 (contracts/density.md, Catalogo), in `test/modules/catalog.test.ts`, `test/modules/tokens.test.ts`, `test/modules/performance.test.ts`
- [x] T032 [P] [US5] Test default runs and outputs: with no question `density` runs with defaults next to `leads`; the summary has the four headline metrics and `topRows["density.ranking"]` with `summaryColumns` and reason codes; `places.json` has `results.density.zone` (null for isolated places) and `postalCode`/`neighborhood` (contracts/density.md, Riepilogo e dettaglio), in `test/output/summary.test.ts`, `test/output/details.test.ts`
- [x] T033 [P] [US5] Test the composition with the fake LLM: "dove conviene aprire una farmacia?" (Milano) and "In which areas are steak houses concentrated?" (New York) select `density` with the expected categories; "Which neighborhood has the fewest restaurants?" selects `density`; the LLM layouts with `ZoneMap` validate without fallback (SC-005), in `test/compose/select-flow.test.ts`, `test/compose/pipeline.test.ts`, `test/compose/layouts.ts`

### Implementation for User Story 5

- [x] T034 [US5] Declare `densityModule` (title, description, questions, `requires: ['location']`, tables with `zoneValue`, `summaryColumns`, `placeKey`/`placeColumns` on the internal `placeZones`, aggregate, metrics with formats, headline) and add the `placeZones` table to `runDensity` (data-model.md PlaceZone.id, PlaceZone.zone; Metriche), in `src/modules/density/index.ts`
- [x] T035 [US5] Register `densityModule` in `MVP_MODULES` after `leads`, in `src/modules/catalog.ts`
- [x] T036 [US5] Add the two new questions and update the neighborhood question to 14 questions with expected choices, and the fake LLM answers and layouts for them, in `scripts/compose-eval.ts`, `test/compose/fake-llm.ts`, `test/compose/layouts.ts`

**Checkpoint**: P1 completo: `density` arriva nel report, nel riepilogo e nel dettaglio

---

## Phase 6: User Story 3 - Analisi impostata sulla domanda dell'utente (Priority: P2)

**Goal**: categorie cercate, lato delle zone e numero di zone nella selezione impostabili

**Independent Test**: sulla fixture di Milano con categoria e lato fissati zone e classifica coincidono con quelle calcolate indipendentemente nel test

### Tests for User Story 3

- [x] T037 [P] [US3] Test params: `{}` valid with defaults; category match on primary or additional category, case-insensitive; `cellSizeMeters` 1000 gives 1 km zones and is reported in `cellSizeMeters`; out-of-range values (50, 20000) and unknown settings refused by the catalog with allowed values; no matching category gives no ranking and note `no-matching-category`; no categories on a mixed dataset gives demand-only mode with `no-context` (data-model.md DensityParams.categories, DensityParams.cellSizeMeters, DensityParams.topK), in `test/modules/density/params.test.ts`

### Implementation for User Story 3

- [x] T038 [US3] Apply `cellSizeMeters` with the cell cap and note `cell-size-raised`, the category filter for offer and context, `no-matching-category`; `topK` on the selection, in `src/modules/density/index.ts`, `src/modules/density/grid.ts`

**Checkpoint**: US3 funzionante

---

## Phase 7: User Story 4 - Limiti dichiarati (Priority: P2)

**Goal**: nessuna conclusione sbagliata in silenzio: possibili vuoti, isolate, raccolta incompleta, dati insufficienti

**Independent Test**: casi costruiti per ogni limite con le note attese e nessuna classifica non giustificata

### Tests for User Story 4

- [x] T039 [P] [US4] Test possible gaps: an empty cell with ≥ 3 populated neighbors listed (max 20, by reference), never ranked; empty cells between far groups (New York water) not listed; note `possible-gaps` (research R5; data-model.md PossibleGap.populatedNeighbors), in `test/modules/density/gaps.test.ts`
- [x] T040 [P] [US4] Test notes: `possibly-incomplete` when `truncatedByLimit > 0` or `searchLimitReached`; `isolated-excluded` with the count; `too-few-zones` with fewer than 10 places or fewer than 2 judgeable zones and no ranking; `relative-measure` on every report with a ranking (FR-015, FR-016; data-model.md Note), in `test/modules/density/notes.test.ts`
- [x] T041 [P] [US4] Test edge cases: all places in one cell, places without reviews (count in offer, not in demand), two runs in one report (`density` and `density2`), coordinates far north do not fail the run, in `test/modules/density/edge.test.ts`

### Implementation for User Story 4

- [x] T042 [US4] Implement possible gaps and the `gaps` table, in `src/modules/density/gaps.ts`, `src/modules/density/index.ts`
- [x] T043 [US4] Implement the remaining notes and the no-ranking paths, in `src/modules/density/index.ts`

**Checkpoint**: tutte le user story funzionanti

---

## Phase 8: Polish & Cross-Cutting Concerns

- [x] T044 [P] Performance test: `density` on 2,000 places under 1 s (SC-004), in `test/modules/performance.test.ts`
- [x] T045 [P] Untrusted text test: hostile postal codes and neighborhoods reach the composer only as `{ untrusted }` and are escaped in the page (principle III), in `test/compose/untrusted.test.ts`, `test/render/hostile.ts`
- [x] T046 Add a zone question to each fixture in the previews, in `scripts/render-preview.ts`
- [x] T047 Run `npx tsx scripts/render-preview.ts`, check the pages on phone and desktop sizes and publish them as artifacts for Marco (not as `.html` files)
- [x] T048 Run `npm run check` (typecheck, lint, node and browser tests) and fix what fails
- [x] T049 [P] Update `docs/requisiti.md` (A2: `density` done with spec 007) and `docs/stato-progetto.md` (007 done, decisions: grid zones, score, `ZoneMap`)
- [x] T050 Record deviations and notes at the end of this file
- [ ] T051 Open the PR to `main` with the review summary attached for Marco; merge only with his approval
- [x] T052 OPTIONAL, PAID, only with Marco's explicit ok: real-LLM check of the three zone questions with `scripts/real-runs.ts --confirm-paid-run` (about $0.005 of LLM plus compute), results added to `docs/run-reali.md`. Remind Marco about it when the PR is open (his request, 2026-12-18)

---

## Dependencies & Execution Order

- **Setup (1)** → **Foundational (2)** → US1 (3) → US2 (4) → US5 (5) → US3 (6) → US4 (7) → Polish (8)
- US1, US2, US3 and US4 all touch `src/modules/density/index.ts`: done in sequence; their tests ([P]) can be written in parallel
- US2's `ZoneMap` work (T022–T030) only needs Phase 2 and can run alongside US1
- US5 needs US1 and US2 (tables and `ZoneMap` for the layouts)
- T052 needs the PR and Marco's ok

## Parallel Opportunities

- Phase 2: T003, T005, T007, T010, T012, T014 together
- US1: T016, T017, T018 together
- US2: T021–T025 together; T027–T029 while US1 is in progress
- US5: T031, T032, T033 together
- US4: T039, T040, T041 together
- Polish: T044, T045, T049 together

## Implementation Strategy

1. **MVP** (Phases 1–3): the module ranks underserved zones with reasons; testable on its own.
2. **P1 complete** (Phases 4–5): zone map in the page, module in the catalog, in the report, in the summary and in `places.json`.
3. **P2** (Phases 6–7): settings from the question and declared limits.
4. PR to `main` only with `npm run check` green and previews published; merge only with Marco's approval; real-LLM check only with his ok.

---

## Deviazioni e note dall'implementazione

1. **Lato automatico a New York = 1 km**, non 2 km come stimato nella research (R2): con la regola "più zone valutabili" 1 km dà più zone con almeno 3 attività. Milano resta 1 km.
2. **US1 scenario 1 (zona senza offerta)**: nella fixture di Milano con "Farmacia" nessuna zona con almeno 3 attività è priva di farmacie, quindi il motivo `noOffer` è verificato su casi costruiti; sulla fixture si vede `lowShare`. A New York con "Steak house" le prime 5 zone sono senza offerta (Staten Island).
3. **`zoneValue`**: la tabella `zones` colora per `offer` (attività della categoria), non per `places`; `gaps` non ha `zoneValue` (le zone vuote non hanno confini con dati da colorare, sono elencate in tabella).
4. **`ModuleContext.collection` è facoltativo** (default: raccolta completa), per non toccare i test e i moduli esistenti.
5. **Tabella interna `placeZones`**: non va al compositore né nei layout; in `places.json` la zona di ogni attività sta sotto la chiave della run (`results.density.zone`).
6. **Nomi delle zone uguali**: quando due zone hanno lo stesso nome (es. due "20124 +1" a Milano, che non ha il quartiere) si aggiunge il riferimento di griglia, "20124 +1 (K2)". Emerso dalle anteprime.
7. **Legenda della mappa a zone**: con valori interi (conteggi, punteggi) le classi sono intervalli interi che non si sovrappongono ("0 – 1", "2 – 3", oppure "0", "1", …) invece di 5 intervalli uguali, che davano "2 – 2". Emerso dalle anteprime.
8. **Possibili vuoti con lati grandi**: con celle da 5 km a New York una cella d'acqua risultava "possibile vuoto"; la nota lo dice già (parchi, acqua). Il test usa il lato automatico (1 km), dove i vuoti sono tutti nell'est del Queens.
9. **Test raggruppati**: i test della composizione (T033) sono in `test/compose/select-flow.test.ts` e nel test della pipeline di composizione, non in un file nuovo.
10. **Note del modulo in inglese** anche nei report in italiano: è il comportamento già esistente per tutte le note dei moduli (traduzione nella 014).
11. **Test esistenti aggiornati**: con `density` nel catalogo le esecuzioni predefinite sono due (`leads` e `density`); nel test sul tetto dell'input al modello le categorie da 400 caratteri diventano 300, perché la descrizione di `density` occupa parte dello spazio e le categorie vengono ridotte prima.
12. **Prova reale (T052, ok di Marco del 2026-12-18)**: 3 su 3 scelte attese e impaginazioni senza riserva, 0,002 $ di LLM per report (`docs/run-reali-007.md`). Ha fatto emergere un problema, corretto: l'LLM disegnava i possibili vuoti con `PlaceMap` (punti con la legenda delle attività). Ora `PlaceMap` sulle tabelle di zone è rifiutata e la correzione indica `ZoneMap`. `scripts/real-runs.ts` lancia la ricerca a pagamento solo con il numero `QUESTIONS.length + 1` (prima era il 13, che ora è una domanda). Un'esecuzione parziale non sovrascrive più `docs/run-reali.md`.

