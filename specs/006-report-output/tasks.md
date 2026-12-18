---
description: 'Task list for 006 – Output e pipeline completa'
---

# Tasks: Output e pipeline completa

**Input**: Design documents from `/specs/006-report-output/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/output.md, quickstart.md

**Status**: Approvati (2026-12-18)

**Tests**: richiesti (costituzione, principio IV; FR-016). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. LLM, scraper, store e addebito sono sempre simulati; nessuna rete, nessun costo. Solo la fase 8 (run reali) è a pagamento e parte solo con l'ok di Marco.

**Organization**: per user story, in ordine di priorità: US1 → US2 → US3 (P1), US4 → US5 (P2). US1 e US2 condividono la fase 8 della pipeline; US3 aggiunge addebito e limite di spesa; US4 il dettaglio; US5 le run reali.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US5)

---

## Phase 1: Setup

**Purpose**: cartelle e costanti

- [X] T001 Create folders `src/output/` and `test/output/`, and `src/output/constants.ts` with record keys (`report.html`, `places.json`), event names (`report`, `place-analyzed`), minimum places for a report (10), summary limits (20 KB, 5 top rows, 120 characters per scraped text, 500 for the question), `places.json` cap (8 MB) and the fixed retention sentence (contracts/output.md; research R3, R5, R6)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: interfacce iniettate, versioni simulate, aggiunte compatibili a `Place` e alle dichiarazioni delle tabelle

**⚠️ CRITICAL**: nessuna user story può partire prima della fine di questa fase

- [X] T002 [P] Test: normalization fills `address` and `mapsUrl` from the scraper row (`mapsUrl` only for http/https, otherwise null; both null when missing) on both fixtures and on hostile values, in `test/data/normalize.test.ts`
- [X] T003 [P] Test: `summaryColumns` must be a subset of `columns` and `placeKey` one of `columns`, checked at catalog registration; `leads.all` declares them as in data-model.md (TableDeclaration), in `test/modules/catalog.test.ts`
- [X] T004 Add `address: string | null` and `mapsUrl: string | null` to `PlaceSchema` and fill them in normalization (data-model.md Place.address, Place.mapsUrl); update the places built by tests and fixtures helpers so the typecheck passes, in `src/data/types.ts`, `src/data/normalize.ts`
- [X] T005 Add optional `summaryColumns` and `placeKey` to `TableDeclaration` with the registration check, and declare them on `leads.all` (data-model.md TableDeclaration.summaryColumns, TableDeclaration.placeKey), in `src/modules/types.ts`, `src/modules/catalog.ts`, `src/modules/leads/index.ts`
- [X] T006 [P] Define the `OutputStore` interface (`saveRecord(key, value, contentType)`, `pushSummary(item)`, `publicUrl(key)`, `setStatus(message, terminal)`) and an in-memory `FakeOutputStore` for tests that records every call in order and can be told to fail on a given key, in `src/output/store.ts`, `test/output/fakes.ts`
- [X] T007 [P] Define the `Charger` interface (`pricing(): { payPerEvent, prices, maxTotalChargeUsd, chargedUsd }`, `chargedCount(event)`, `charge(event, count, idempotencyKey): { chargedCount }`) and a `FakeCharger` that applies prices and limit like the SDK (partial charges at the limit), keeps counts across a simulated restart and can be told to throw, in `src/output/charge.ts`, `test/output/fakes.ts`
- [X] T008 Extend `PipelineDeps` with `output: OutputStore` and `charger: Charger`, and `PipelineOutcome` with `delivered` and the failure reason `spending-limit` (data-model.md PipelineOutcome); update existing pipeline tests to pass the fakes, in `src/pipeline.ts`, `test/compose/pipeline.test.ts`

**Checkpoint**: tipi e fake pronti; `npm run check` verde senza comportamenti nuovi

---

## Phase 3: User Story 1 - Il report si apre con un clic dalla run (Priority: P1) 🎯 MVP

**Goal**: il report viene salvato come pagina web nello store della run, con link pubblico (firmato se lo store è privato) e messaggio di stato

**Independent Test**: run della pipeline sulla fixture di New York con LLM simulato e `FakeOutputStore`: `report.html` salvato per primo, identico byte per byte al documento della 005, con `text/html; charset=utf-8`; messaggio di stato terminale con numero di attività e link

### Tests for User Story 1

- [X] T009 [P] [US1] Test `deliverReport` save order and content: `report.html` first with its content type and exact bytes, then `places.json`, then the summary; a failure saving any record ends the pipeline `failed` and nothing after it runs (research R1), in `test/output/deliver.test.ts`
- [X] T010 [P] [US1] Test status message: success text `Report ready: <n> places analyzed. <reportUrl>` set as terminal; links come from `publicUrl` (contracts/output.md, Messaggio di stato), in `test/output/deliver.test.ts`

### Implementation for User Story 1

- [X] T011 [US1] Implement the Apify `OutputStore`: `Actor.setValue` with explicit content type, `Actor.pushData` without event name, `(await KeyValueStore.open()).getPublicUrl(key)`, `Actor.setStatusMessage(…, { isStatusMessageTerminal: true })` (research R1, R2, R7), in `src/output/store.ts`
- [X] T012 [US1] Implement `deliverReport(rendered, context, deps)`: save `report.html`, save `places.json` (temporary minimal content until US4), build and push the summary (temporary minimal until US2), set the status message; returns the outcome with output sizes, in `src/output/index.ts`
- [X] T013 [US1] Wire stage 8 into `runPipeline` after rendering and return `delivered`; in `main.ts` create the real `OutputStore`, remove the "not implemented yet" warning, keep `Actor.fail` for failures (FR-017), in `src/pipeline.ts`, `src/main.ts`

**Checkpoint**: US1 funzionante: una run locale salva il report e dà il link

---

## Phase 4: User Story 2 - Un agente legge il risultato senza aprire la pagina (Priority: P1)

**Goal**: un solo elemento nel dataset, compatto, in inglese, solo dati, con schema verificato

**Independent Test**: sulle due fixture l'elemento del dataset rispetta lo schema, pesa < 20 KB, ogni numero coincide con i risultati dei moduli, nessun testo dell'LLM

### Tests for User Story 2

- [X] T014 [P] [US2] Test `buildSummary` on both fixtures with the fake LLM: schema valid, every field of data-model.md RunSummary present, `keyFindings` equal to the headline metrics of each run (data-model.md RunSummary.keyFindings), `topRows` ≤ 5 rows with only `summaryColumns` and gap codes (data-model.md RunSummary.topRows), in `test/output/summary.test.ts`
- [X] T015 [P] [US2] Test that no LLM text reaches the summary: notes carry `code` and `message` only (data-model.md RunSummary.notes), generated `details` and layout texts never appear (search the serialized summary for the fake LLM's texts), in `test/output/summary.test.ts`
- [X] T016 [P] [US2] Test hostile and large inputs: hostile names stay in data fields only and are truncated to 120 characters; the question is truncated to 500 (data-model.md RunSummary.query); with 2.000 rows (fixture repeated) the summary stays < 20 KB, dropping `topRows` rows from the end if needed (research R5), in `test/output/summary.test.ts`

### Implementation for User Story 2

- [X] T017 [US2] Implement the Zod schema of the summary (version 1) and `buildSummary(composition, rendered, provenance, quality, cap, urls)` with truncation and size check (data-model.md RunSummary; research R5), in `src/output/summary.ts`
- [X] T018 [US2] Use `buildSummary` in `deliverReport`, validating with the schema before `pushSummary`; a schema failure is a bug and fails the run before charging, in `src/output/index.ts`
- [X] T019 [P] [US2] Extend the `summary` view with `placesAnalyzed` (contracts/output.md, Output schema e vista del dataset), in `.actor/dataset_schema.json`

**Checkpoint**: US1 e US2 complete: report, link e riepilogo per gli agenti

---

## Phase 5: User Story 3 - Si paga solo un report consegnato (Priority: P1)

**Goal**: eventi `report` e `place-analyzed` solo dopo il salvataggio; limite di spesa controllato prima dell'acquisizione; nessun doppio addebito

**Independent Test**: con `FakeCharger`, run riuscite, respinte, fallite a ogni fase, senza moduli, con limite insufficiente o parziale, e riavviate: eventi addebitati come da SC-002 e SC-003

### Tests for User Story 3

- [X] T020 [P] [US3] Test `spendingCap`: no limit or not pay-per-event → `none`; limit covering fewer than 10 places → `insufficient` with `requiredUsd = p_r + 10·p_a`; fewer than `maxPlaces` → `reduced`; `p_a = 0` → `none`; already charged amount subtracted (data-model.md SpendingCap.kind, SpendingCap.applied, SpendingCap.requiredUsd), in `test/output/budget.test.ts`
- [X] T021 [P] [US3] Test the charge plan: 1 `report` + n `place-analyzed`; 0 `place-analyzed` when no module ran (FR-013); already charged counts subtracted, never below zero (data-model.md ChargePlan.placeAnalyzed, ChargePlan.toCharge), in `test/output/charge.test.ts`
- [X] T022 [P] [US3] Test pipeline charging with `FakeCharger`: zero events for rejected datasets, acquisition failures, render failures, save failures and interruptions before saving; events only after the three saves; partial charge at the limit and a throwing charger leave the run `delivered` with a warning listing the uncharged events (FR-011, FR-015), in `test/output/charging-pipeline.test.ts`
- [X] T023 [P] [US3] Test restart: run the pipeline twice with the same `FakeCharger` state; the second run charges nothing (FR-014), in `test/output/charging-pipeline.test.ts`
- [X] T024 [P] [US3] Test stage 1b in the pipeline: `insufficient` ends `failed` with reason `spending-limit` and the message of contracts/output.md before the gateway is called (assert no `runScraper`/`listItems`); `reduced` passes the reduced `maxPlaces` to acquisition and validation and sets `limitReduced` in the summary (data-model.md RunSummary.limitReduced), in `test/output/charging-pipeline.test.ts`

### Implementation for User Story 3

- [X] T025 [US3] Implement `spendingCap(pricing, maxPlaces)` as a pure function (research R4), in `src/output/budget.ts`
- [X] T026 [US3] Implement the charge plan and `chargeDelivered(plan, charger, runId, logger)`: `report` first, then `place-analyzed`, idempotency keys `<runId>-report` and `<runId>-places`, warnings on partial or failed charges (research R3), in `src/output/charge.ts`
- [X] T027 [US3] Implement the Apify `Charger` on `Actor.getChargingManager()` (`getPricingInfo`, `getChargedEventCount`, `getMaxTotalChargeUsd`) and `Actor.charge` (research R3), in `src/output/charge.ts`
- [X] T028 [US3] Wire stage 1b before acquisition and charging at the end of `deliverReport`, after the summary is pushed; create the real `Charger` in `main.ts`, in `src/pipeline.ts`, `src/output/index.ts`, `src/main.ts`
- [X] T029 [US3] Integration test with the SDK locally and simulated charging (`ACTOR_TEST_PAY_PER_EVENT=true`, prices in `APIFY_ACTOR_PRICING_INFO`, temp `CRAWLEE_STORAGE_DIR`): run the real `OutputStore` and `Charger` on a fixture and read the `charging-log` dataset (1 `report`, 100 `place-analyzed`) and the saved records; no network (quickstart.md), in `test/output/sdk-integration.test.ts`

**Checkpoint**: le tre storie P1 complete: report consegnato, riepilogo, addebito corretto

---

## Phase 6: User Story 4 - Il dettaglio completo per chi vuole lavorarci (Priority: P2)

**Goal**: `places.json` con tutte le attività analizzate e i risultati per attività

**Independent Test**: sulla fixture di Milano una voce per attività analizzata con campi normalizzati, `address`, `mapsUrl` e `results.leads`; conteggi delle escluse

### Tests for User Story 4

- [X] T030 [P] [US4] Test `buildPlacesDetail` on Milano: one entry per analyzed place, `results[runId]` joined by `placeKey` with `rank`, `score`, gap codes, `possibleChain`; places without a lead row have no entry for that run; `counts` equal to the quality report (data-model.md PlacesDetail.places, PlacesDetail.counts), in `test/output/details.test.ts`
- [X] T031 [P] [US4] Test size: 2.000 rows stay under 8 MB; over the cap (forced small cap) `serviceHours` and `attributes` are dropped with a warning (research R6), in `test/output/details.test.ts`

### Implementation for User Story 4

- [X] T032 [US4] Implement `buildPlacesDetail(places, composition, quality, provenance)` (data-model.md PlacesDetail; research R6), in `src/output/details.ts`
- [X] T033 [US4] Replace the temporary `places.json` content in `deliverReport` with `buildPlacesDetail`, in `src/output/index.ts`

**Checkpoint**: tutte le storie locali complete

---

## Phase 7: Pipeline, log e verifica locale

**Purpose**: run completa, log di fine run, impostazioni dell'actor

- [X] T034 [P] Test the full pipeline on both fixtures with LLM-fake layouts and fallback: three outputs, report identical to `renderReport`, summary valid, `places.json` complete, events 1 + n (SC-001, SC-002), in `test/output/full-run.test.ts`
- [X] T035 Log at the end of the run: sizes of the three outputs, events charged per type, duration of each stage measured in `runPipeline` (FR-018), in `src/pipeline.ts`, `src/output/index.ts`
- [X] T036 [P] Set `minMemoryMbytes: 512` and `defaultMemoryMbytes: 1024` (research R7), in `.actor/actor.json`
- [X] T037 Run a local actor run with the SDK's simulated charging as in quickstart.md (dataset mode on a fixture copied into local storage) and check the outputs by eye; note results in the deviations section of this file

**Checkpoint**: `npm run check` verde; actor pronto per la piattaforma

---

## Phase 8: User Story 5 - La prima run vera, con l'LLM vero (Priority: P2) 💰

**Goal**: actor privato sull'account di Marco, 12 run della prova LLM e una ricerca da 20 attività, costi misurati

**Independent Test**: confronto degli esiti con SC-005 della 004 e con SC-006/SC-007; documento dei costi

**⚠️ PAGAMENTO**: si parte solo dopo l'ok di Marco sulla stima (research R9) e con `api.apify.com` permesso nell'ambiente cloud (o lancio dal computer di Marco)

- [X] T038 [US5] Write `scripts/real-runs.ts` (refuses to start without `--confirm-paid-run`): upload or reuse the two fixture datasets by name, `npx apify-cli push` the private actor, run the 12 questions of `scripts/compose-eval.ts` (`QUESTIONS`) in dataset mode and one search (`pizza`, `Bergamo, Italy`, `maxPlaces` 20) one at a time with timeout 1.800 s, read summary, run stats and the `Composition summary` log line, compare with the expected choice (data-model.md RealRunOutcome; research R8), in `scripts/real-runs.ts`
- [X] T039 [US5] Unit-test the parts of the script that need no network (log line parsing, comparison with the expected choice, Markdown table) with recorded samples, in `test/scripts/real-runs.test.ts`
- [X] T040 [US5] Ask Marco for the go-ahead with the cost estimate and the network access; then run `NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run`
- [X] T041 [US5] Write `docs/run-reali.md` from the script output: table of the 13 runs, verdict on SC-005 of 004, average cost per 100-place report split into compute, LLM and scraper, peak memory and duration (FR-022, SC-007), in `docs/run-reali.md`
- [X] T042 [US5] Check T5 on a real run: report visible in the console Output tab and public link opened without an Apify account (SC-006, FR-023); record the outcome in `docs/run-reali.md`. If memory or duration measured differ from research R7, update `.actor/actor.json`

**Checkpoint**: prodotto verificato sulla piattaforma, costi misurati per la 010

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T043 [P] Update `docs/requisiti.md`: O1–O4, M1, M2 done (006); T5 done; note the 010 constraint on automatic platform events (research R3), in `docs/requisiti.md`
- [X] T044 [P] Update `docs/stato-progetto.md` (006 done, real LLM test result, measured costs for the price calculation) and `CLAUDE.md` (layout: `src/output/`, pipeline stages 1–8, `scripts/real-runs.ts` paid), in `docs/stato-progetto.md`, `CLAUDE.md`
- [ ] T045 Run `npm run check`, record deviations at the end of this file, open the PR to `main` with the summary and attach spec, plan and tasks for Marco's review

---

## Dependencies & Execution Order

- **Setup (1)** → **Foundational (2)** → US1 (3) → US2 (4) → US3 (5) → US4 (6) → Pipeline (7) → US5 (8) → Polish (9)
- US2, US3 and US4 all touch `deliverReport` in `src/output/index.ts`: done in sequence; their tests ([P]) can be written in parallel
- US5 needs Phase 7 and Marco's ok (T040)

## Parallel Opportunities

- Phase 2: T002, T003, T006, T007 together
- US2: T014, T015, T016 together; T019 any time
- US3: T020–T024 together
- US4: T030, T031 together
- Polish: T043, T044 together

## Implementation Strategy

1. **MVP** (Phases 1–3): the report is saved and linked; already usable by hand.
2. **P1 complete** (Phases 4–5): summary for agents and correct charging: the actor can be published as far as code goes.
3. **P2** (Phases 6–8): details, then the real runs with the real LLM and the measured costs for the price (010).
4. PR to `main` only after `npm run check` is green and the real runs are recorded; merge only with Marco's approval.

---

## Deviazioni e note dall'implementazione

1. **`runActor` accanto a `runPipeline`** (T008, T013): invece di cambiare lo stato `rendered` in `delivered`, `runPipeline` resta la pipeline delle fasi 1–7 (con la fase 1b se riceve un `charger`) e restituisce anche attività, qualità, provenienza, limite, catalogo e durate; la nuova `runActor` aggiunge la fase 8 e restituisce `delivered`. I test esistenti della pipeline restano validi. Gli esiti `failed` hanno ora un `reason` (`input`, `spending-limit`, `acquire`, `validate`, `deliver`).
2. **`placeColumns`** (T005, T032): oltre a `placeKey` le tabelle dichiarano `placeColumns`, le colonne copiate in `places.json` per ogni attività (per `leads.all`: `rank`, `score`, `gaps`, `possibleChain`). Senza, `places.json` avrebbe dovuto indovinare quali colonne non duplicano i campi di `Place`.
3. **Test scritti insieme al codice** nelle fasi 2–7, non sempre prima: ogni regola di FR-010–FR-016 ha comunque il suo test.
4. **T037, verifica locale con l'SDK**: `npm run start:dev` in modalità dataset chiama le API di Apify (non raggiungibili dal cloud). La verifica è fatta con `test/output/sdk-run.ts`: SDK vero (store, dataset e addebito simulato in locale) con gateway e LLM simulati. Esito: `report.html` 825 KB, `places.json` 141 KB, riepilogo 2 KB, registro degli addebiti con 1 `report` e 98 `place-analyzed` (New York: 2 attività chiuse temporaneamente escluse). Per la simulazione locale serve anche `APIFY_CHARGED_ACTOR_EVENT_COUNTS='{}'` (quickstart aggiornato).
5. **Evento automatico `apify-default-dataset-item`**: la simulazione locale dell'SDK registra un addebito di questo evento per il riepilogo, anche se non è nei prezzi (titolo "Unknown event"). Conferma il vincolo per la 010 (research R3): nella configurazione dei prezzi l'evento non va messo, o va a zero; va verificato sulla prima run di un altro utente (T4).
6. **Permessi limitati sulla piattaforma** (prima run reale): l'actor gira con `LIMITED_PERMISSIONS` e non poteva leggere il dataset passato dall'utente (`dataset-not-found`): la modalità dataset della 002 non avrebbe mai funzionato per nessun utente. Correzione: `datasetId` nello schema di input è una risorsa `dataset` con permesso `READ`, così la piattaforma concede alla run la lettura di quel dataset.
7. **Ragionamento del modello** (prima run reale): Haiku 5.5 tramite il proxy spendeva 1.450 dei 1.500 token di uscita dell'impaginazione in ragionamento, il programma veniva troncato e la run finiva sempre sull'impaginazione di riserva. Correzione: `reasoning: { enabled: false }` nella richiesta a OpenRouter. Il log delle chiamate riporta ora anche il motivo di arresto e i token di ragionamento, e i rifiuti dell'impaginazione con i soli codici d'errore (mai il programma).
8. **Run non pay-per-event**: nelle run del gestore (e finché l'actor non è monetizzato) l'SDK ignora gli addebiti; invece di segnalare "limite raggiunto" la fase 8 salta l'addebito e scrive "Not a pay-per-event run: nothing charged." nel log.
9. **Impostazioni dei moduli nell'uscita strutturata** (prima run reale): con `params` dichiarato come oggetto libero, l'uscita strutturata del modello lo restituiva sempre vuoto, quindi categorie, lacune e limiti non venivano mai impostati (7 scelte attese su 12). Correzione: `params` elenca ogni impostazione dei moduli del catalogo con tipo, valori ammessi e intervalli, senza valori predefiniti e senza campi obbligatori. Dopo la correzione: 12 su 12.
10. **Run reali** (T040–T042): 12 run della prova LLM ripetute dopo le correzioni (12/12 scelte attese, 12/12 impaginazioni senza riserva, 0,0017 $ di LLM per report) e una ricerca da 20 attività; spesa complessiva circa 0,17 $, dentro la stima approvata. Esiti e costi in `docs/run-reali.md`. La scheda Output della console non è verificabile dal cloud: link pubblico verificato, scheda da controllare a mano.
