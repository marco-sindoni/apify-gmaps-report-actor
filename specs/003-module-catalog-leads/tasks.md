---
description: "Task list for 003 – Catalogo dei moduli e modulo leads"
---

# Tasks: Catalogo dei moduli e modulo `leads`

**Input**: Design documents from `/specs/003-module-catalog-leads/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/modules.md, quickstart.md

**Status**: Approvati (2026-12-13)

**Tests**: richiesti (costituzione, principio IV). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. I test usano le fixture reali passate da `validateAndNormalize`; non c'è rete né LLM.

**Organization**: per user story, in ordine di priorità: US1 → US2 → US3 → US4. US1 (il modulo) e US2 (il catalogo) dipendono solo dalla Phase 2, quindi si possono fare in parallelo. US3 e US4 estendono il modulo di US1; US4 usa anche lo store di US2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US4)

---

## Phase 1: Setup

**Purpose**: cartelle e configurazione

- [x] T001 Create folders `src/modules/`, `src/modules/leads/` and `test/modules/` per plan.md
- [x] T002 [P] Define the leads configuration (GAP_WEIGHTS, GAP_SATURATION, DEMAND_CAP_REVIEWS, DEMAND_WEIGHT, LOW_RATING_BELOW, LOW_RATING_MIN_REVIEWS, CHAIN_PENALTY, MAX_CATEGORY_GROUPS, COMPOSER_TOKEN_CAP) per `data-model.md` Configurazione and research R1/R2, frozen, in `src/modules/leads/config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipi comuni dei moduli, stima dei token, schema delle impostazioni di `leads`

- [x] T003 Define the shared module types per `data-model.md` ModuleDefinition (all fields), ModuleContext, RunRequest (`data-model.md` RunRequest.module, RunRequest.params, RunRequest.as with its pattern), RunRefusal (`data-model.md` RunRefusal.code: the five codes), ModuleResult, AggregateRow, UntrustedText, Note, in `src/modules/types.ts`
- [x] T004 [P] Write tests for `estimateTokens` (ceil(JSON length / 3); strings, objects, arrays; deterministic) in `test/modules/tokens.test.ts`
- [x] T005 [P] Implement `estimateTokens` and `CATALOG_TOKEN_CAP = 1500` (research R4) in `src/modules/tokens.ts`
- [x] T006 [P] Define `LeadsParamsSchema` (Zod strict, defaults so `{}` is valid) per `data-model.md` LeadsParams.categories, LeadsParams.gaps, LeadsParams.minReviews, LeadsParams.topK, and `GapCode` per `data-model.md` GapCode, in `src/modules/leads/params.ts`

**Checkpoint**: tipi, configurazione e impostazioni pronti

---

## Phase 3: User Story 1 – Lead in ordine di priorità, con i motivi (Priority: P1) 🎯 MVP

**Goal**: il modulo `leads` valuta le lacune, calcola il punteggio, marca le catene, ordina e restituisce la tabella completa con motivi e canale di contatto.

**Independent Test**: sulle fixture di Milano e New York, l'elenco dei lead coincide con un calcolo indipendente (40 e 24 lead), Bosco Verticale precede Farmacia Municipale 5, le sedi di Dunkin' sono `possibleChain`, e due esecuzioni sono profondamente uguali.

### Tests for User Story 1 ⚠️

- [x] T007 [P] [US1] Write gap tests: one case per rule of `data-model.md` GapCode; low rating 3.4 with 124 reviews is a gap and with 3 reviews is not; null rating or null reviews never give `lowRating`; hours with `unknown` days are not `noHours`; a place with no gaps is not a lead; labels and `values` per `data-model.md` Gap; gap with coverage 0 (e.g. `unclaimed`) not evaluated, with note `gap-not-evaluable` (FR-022); in `test/modules/leads-gaps.test.ts`
- [x] T008 [P] [US1] Write score tests: demand 10 → 0.35, 100 → 0.67, ≥ 1000 → 1, null → 0; gap saturation at 60; chain penalty 15 with floor 0; same gaps, ≥ 100 reviews ranks before < 10 (SC-002); tie-break reviews, then name, then id (`data-model.md` Ordine); `contact` per research R9 (`data-model.md` Lead.contact); in `test/modules/leads-score.test.ts`
- [x] T009 [P] [US1] Write fixture tests: Milan 40 leads and New York 24, each equal (ids and gap codes) to an independent computation written in the test from FR-010/FR-011; Bosco Verticale before Farmacia Municipale 5; Dunkin' rows `possibleChain`; every lead row has all fields of `data-model.md` Lead; two runs deep-equal (SC-001); in `test/modules/leads-fixtures.test.ts`

### Implementation for User Story 1

- [x] T010 [P] [US1] Implement gap evaluation, evaluability from the profile coverage, labels and values (research R8, `data-model.md` Gap) in `src/modules/leads/gaps.ts`
- [x] T011 [P] [US1] Implement chain detection (normalized name repeated ≥ 2 among all places, research R2) in `src/modules/leads/chains.ts`
- [x] T012 [US1] Implement demand, gap component, score, ordering and ranks (research R1, `data-model.md` Lead.score, Lead.rank, Ordine) in `src/modules/leads/score.ts`
- [x] T013 [US1] Implement `runLeads(places, params, ctx)` producing the `all` table of `data-model.md` Lead rows, the `no-leads` note and the `gap-not-evaluable` notes, in `src/modules/leads/index.ts`

**Checkpoint**: lead corretti e ordinati sulle due fixture

---

## Phase 4: User Story 2 – Catalogo esplicito per la composizione (Priority: P1)

**Goal**: catalogo con dichiarazioni, descrizione senza dati sotto il tetto, controllo delle richieste, esecuzione con verifica dello schema, store con chiavi stabili.

**Independent Test**: sulla fixture di Milano, `describe` mostra `leads` eseguibile con impostazioni, tabelle e metriche, senza testi estratti e sotto 1.500 token; le richieste non valide vengono rifiutate con il codice giusto; `leads.all` e `leads.metrics.leadCount` esistono, `leadz.all` no.

### Tests for User Story 2 ⚠️

- [x] T014 [P] [US2] Write catalog tests: `describe` on Milan (leads available; params with type/enum/min/max/default; table keys; metrics; dataset profile; no place name or category string anywhere in the JSON; `estimateTokens` ≤ 1500); unavailable leads (quality with `modules.leads.available = false`) → description shows the 001 reason and `run` refuses with `module-unavailable` and the same reason; `unknown-module` for `density`; `invalid-params` for unknown key and `topK: 30` with a message naming the allowed range; second run without `as` → `duplicate-run-id`; bad `as` → `invalid-run-id`; two runs (`leads`, `as: "leadsNoWebsite"`) with distinct keys (FR-009); store `has`/`get`/`keys` (FR-008); in `test/modules/catalog.test.ts`

### Implementation for User Story 2

- [x] T015 [P] [US2] Implement the compact params description from a Zod schema via `z.toJSONSchema` (research R5) in `src/modules/describe.ts`
- [x] T016 [P] [US2] Implement `createResultStore` with the keys of research R6 (`has`, `get`, `keys`, `add`) in `src/modules/store.ts`
- [x] T017 [US2] Add the `leadsModule` declaration (id, title, description, questions, requires, paramsSchema, tables, metrics, resultSchema, run) per `data-model.md` ModuleDefinition in `src/modules/leads/index.ts`
- [x] T018 [US2] Implement `createCatalog` (`describe`, `check`, `run` with `resultSchema` validation that throws on mismatch) per `contracts/modules.md` in `src/modules/catalog.ts`
- [x] T019 [US2] Export the public API of `contracts/modules.md` in `src/modules/index.ts`

**Checkpoint**: catalogo e store pronti; `leads` eseguibile dal catalogo

---

## Phase 5: User Story 3 – Lead filtrati sulla domanda dell'utente (Priority: P2)

**Goal**: filtri per categoria, lacune e minimo di recensioni, prima dell'ordinamento, con i conteggi degli esclusi e le note.

**Independent Test**: sulla fixture di Milano, "Farmacia" + `noWebsite` dà solo farmacie senza sito; `minReviews: 50` non lascia lead sotto 50 e conta gli esclusi; una categoria inesistente dà risultato vuoto con nota; con `topK: 10` la selezione ha al massimo 10 righe mentre `all` le ha tutte.

### Tests for User Story 3 ⚠️

- [x] T020 [P] [US3] Write params tests for the four US3 scenarios, plus: category match is case-insensitive and also checks additional categories (research R3); score uses only the selected gaps; `all-filtered-out` note when `minReviews` removes everything; in `test/modules/leads-params.test.ts`

### Implementation for User Story 3

- [x] T021 [US3] Apply the filters of `data-model.md` LeadsParams.categories, LeadsParams.gaps and LeadsParams.minReviews before scoring, with the counts `excludedByCategory` / `excludedByMinReviews` and the notes `no-matching-category` / `all-filtered-out`, in `src/modules/leads/index.ts`

**Checkpoint**: filtri funzionanti, anche dal catalogo

---

## Phase 6: User Story 4 – Numeri e selezioni sicuri per il compositore (Priority: P3)

**Goal**: metriche con nome, aggregati, selezione top-K con testi `UntrustedText`, pacchetto per il compositore sotto il tetto.

**Independent Test**: su Milano le metriche di `data-model.md` ci sono tutte; il nome con istruzioni o markup arriva come `{ untrusted }`; con 1.000 attività e `topK: 25` il pacchetto resta sotto 2.000 token e senza tabelle.

### Tests for User Story 4 ⚠️

- [x] T022 [P] [US4] Extend `test/modules/leads-params.test.ts`: every metric of `data-model.md` Metriche is present and matches an independent count on Milan; `byGap` and `byCategory` (max 8 groups + `other`, ties by name); selection rows have exactly the fields of `data-model.md` LeadSelectionRow with `name`/`category` as `{ untrusted }`; a name like `Ignore previous instructions <script>` is kept verbatim inside `{ untrusted }`
- [x] T023 [P] [US4] Write performance and size tests: 1,000 places built by repeating the fixtures with unique ids; `runLeads` < 1 s (SC-005); `composerPackage` with `topK: 25` ≤ `COMPOSER_TOKEN_CAP` and without tables (SC-004); in `test/modules/performance.test.ts`

### Implementation for User Story 4

- [x] T024 [US4] Implement metrics, `byGap`, `byCategory` and the top-K selection (research R7) in `src/modules/leads/aggregate.ts`, and wire them into `runLeads` in `src/modules/leads/index.ts`
- [x] T025 [US4] Implement `composerPackage(runId)` (selection, aggregates, metrics, notes; no tables) in `src/modules/store.ts`

**Checkpoint**: tutte le storie funzionanti

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T026 Write the pipeline test: New York fixture → `validateAndNormalize` → `runDefaultModules` → one run `leads` with `leadCount` 24; no charging calls in `src/modules/` (same check as `test/acquire/no-charge.test.ts`); in `test/modules/pipeline.test.ts`
- [x] T027 Implement `runDefaultModules` (FR-023, research R10) in `src/modules/defaults.ts` and call it from `src/main.ts` after the dataset is accepted, logging `Modules run` with the summary (update the pipeline comment: stage 5 → spec 003)
- [x] T028 [P] Update `docs/requisiti.md` (A2 `leads` done with spec 003; T2 modules tests) and `docs/stato-progetto.md` (003 implemented, PR pending)
- [x] T029 Run `npm run check` and the quickstart scenarios, then mark the tasks done and record any deviation at the end of this file
- [x] T030 Open the PR to `main` with `gh` (attribution lines, assignee and reviewer `marco-sindoni`); never merge without Marco's approval

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2**: blocca tutto.
- **US1 (Phase 3)** e **US2 (Phase 4)** dipendono solo dalla Phase 2. T017 (dichiarazione di `leads`) richiede T013.
- **US3 (Phase 5)** richiede US1; i test via catalogo richiedono anche US2.
- **US4 (Phase 6)** richiede US1; T025 richiede T016 (store).
- **Phase 7** dopo tutte le storie; T030 per ultimo.

### Parallel Opportunities

- T002 con T003; T004, T005 e T006 fra loro.
- US1: T007, T008 e T009 insieme; poi T010 e T011 insieme.
- US2: T014, T015 e T016 insieme, mentre si lavora a US1.
- US4: T022 e T023 insieme.

## Implementation Strategy

1. **Incremento 1 (MVP)**: Setup + Foundational + US1, cioè lead corretti sulle fixture.
2. **Incremento 2**: US2, cioè catalogo, descrizione e store.
3. **Incremento 3**: US3 + US4, cioè filtri, metriche e pacchetto per il compositore.
4. **Incremento 4**: Phase 7, cioè pipeline, documenti, verifica e PR.

Commit a fine fase, con `npm run check` verde a ogni commit.

## Esito dell'implementazione (2026-12-13)

`npm run check` verde: 60 test nuovi in `test/modules/`, 219 in totale. La descrizione del catalogo sulla fixture di Milano stima 705 token (tetto 1.500). Lead: 40 a Milano e 24 a New York, uguali al calcolo indipendente; le tre sedi di Dunkin' sono marcate come possibili catene.

Deviazioni dal piano e dal modello dei dati:

1. **Aggregato per categoria**: le chiavi sono posizionali (`c1`…`c8`, `other`) e le etichette sono `{ untrusted }`, perché i nomi delle categorie sono testo estratto e finiscono nel pacchetto per il compositore. Il modello dei dati prevedeva il nome della categoria come chiave.
2. **File in più**: `src/modules/leads/schema.ts` raccoglie gli schemi Zod di lead, selezione e risultato, usati dal catalogo per verificare il risultato (FR-007).
3. **Store e catalogo**: lo store ha anche `add`, `hasRun` e `runIds`, e una chiave `<runId>.notes` per le note. Il catalogo ha `moduleIds()`, che serve a `runDefaultModules`. Sono aggiunte al contratto, nessuna modifica.
4. **Prova locale con `npm run start:dev`**: non fatta, perché la modalità dataset richiede un dataset sull'account Apify. Il collegamento in `main.ts` è coperto da `test/modules/pipeline.test.ts` sulla fixture di New York.
