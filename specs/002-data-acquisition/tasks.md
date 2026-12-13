---
description: "Task list for 002 – Acquisizione dei dati"
---

# Tasks: Acquisizione dei dati

**Input**: Design documents from `/specs/002-data-acquisition/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/acquire.md, quickstart.md

**Status**: Approvati (2026-12-13)

**Tests**: richiesti (costituzione, principio IV: test-first). In ogni fase i test si scrivono per primi e devono fallire prima dell'implementazione. Nessun test usa la rete: Apify è sostituito dal finto gateway.

**Organization**: per user story, in ordine di priorità: US1 → US2 → US3 → US4. US3 (input, P2) è indipendente dalle altre perché la richiesta di acquisizione minima sta nella Phase 2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US4)

---

## Phase 1: Setup

**Purpose**: cartelle e finto gateway

- [x] T001 Create folders `src/acquire/` and `test/acquire/` per plan.md
- [x] T002 [P] Define constants per `contracts/acquire.md` (SCRAPER_ACTOR_ID, SCRAPER_MAX_SECS 900, SAFETY_MARGIN_SECS 120, MIN_SCRAPER_SECS 60, DATASET_READ_FACTOR 2, MAX_DATASET_ROWS 2000) in `src/acquire/constants.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipi, interfaccia del gateway, finto gateway, richiesta di acquisizione

- [x] T003 Define types per `data-model.md` (AcquisitionRequest with `data-model.md` AcquisitionRequest.mode / AcquisitionRequest.ignoredSearch, ScraperInput, DataProvenance with all fields of `data-model.md` DataProvenance, AcquisitionResult with the six `reason` values of `data-model.md` AcquisitionResult.reason) in `src/acquire/types.ts`
- [x] T004 Define the `ApifyGateway` interface (runScraper, getDataset, listItems, secondsLeft) per `contracts/acquire.md` in `src/acquire/gateway.ts` (interface only; real implementation in T022)
- [x] T005 [P] Build a fake gateway for tests: serves named fixtures as datasets, configurable scraper outcome (status, rows, start error), configurable seconds left, records every call, in `test/acquire/fake-gateway.ts`
- [x] T006 Write tests for `toAcquisitionRequest` (dataset only → dataset mode; terms + location → search mode; both → dataset mode with `ignoredSearch: true`) in `test/acquire/request.test.ts`
- [x] T007 Implement `toAcquisitionRequest` (FR-001) in `src/acquire/request.ts`

**Checkpoint**: tipi, richiesta e finto gateway pronti

---

## Phase 3: User Story 1 – Report partendo da una ricerca (Priority: P1) 🎯 MVP

**Goal**: lo scraper parte una volta, in inglese, con il limite ripartito e senza add-on; le righe passate sono al massimo `maxPlaces`; ogni esito negativo diventa un errore motivato.

**Independent Test**: con il finto gateway che restituisce la fixture di New York: due termini e limite 100 → una chiamata allo scraper con `language: "en"` e 50 per termine, ≤ 100 righe; stati `FAILED`/`TIMED-OUT`/`ABORTED`, avvio rifiutato, zero righe, tempo insufficiente → `failed` con il `reason` giusto.

### Tests for User Story 1 ⚠️

- [x] T008 [P] [US1] Write tests for `buildScraperInput` (all fixed values of `contracts/acquire.md`; `maxCrawledPlacesPerSearch` = ceil(maxPlaces / terms): 100/2 → 50, 10/3 → 4, 10/20 → 1) in `test/acquire/scraper-input.test.ts`
- [x] T009 [P] [US1] Write search-mode tests (one scraper call; rows truncated to `maxPlaces` when the scraper returns more; SUCCEEDED with 0 rows → `no-results`; FAILED, TIMED-OUT, ABORTED → `scraper-failed` with run ID and status; start error → `scraper-start-failed`; scraper timeout = min(900, secondsLeft − 120); secondsLeft − 120 < 60 → `insufficient-time` and scraper not called; secondsLeft undefined → 900) in `test/acquire/search.test.ts`

### Implementation for User Story 1

- [x] T010 [US1] Implement `buildScraperInput` (pure, research R1) in `src/acquire/scraper-input.ts`
- [x] T011 [US1] Implement search mode: time budget, `runScraper`, status check, `listItems(datasetId, maxPlaces)`, failure messages in English with what to do (FR-005…FR-008, FR-013) in `src/acquire/search.ts`
- [x] T012 [US1] Implement `acquire()` dispatching on mode, exported with the public API of `contracts/acquire.md`, in `src/acquire/index.ts`

**Checkpoint**: modalità ricerca completa con il finto gateway

---

## Phase 4: User Story 2 – Report da un dataset già raccolto (Priority: P1)

**Goal**: un dataset esistente viene letto entro il tetto, senza lanciare lo scraper.

**Independent Test**: finto gateway con la fixture di Milano come dataset → 100 righe, scraper mai chiamato; dataset inesistente → `dataset-not-found`; vuoto → `dataset-empty`; limite 100 su un dataset di 5.000 righe → letto con limite 200; limite 1000 → letto con limite 2000.

### Tests for User Story 2 ⚠️

- [x] T013 [P] [US2] Write dataset-mode tests (Milano fixture read whole, scraper never called; not found; empty; read limit = min(2 × maxPlaces, 2000); dataset + terms → dataset used and scraper never called) in `test/acquire/dataset.test.ts`
- [x] T014 [P] [US2] Write an end-to-end test: fake scraper returns the New York fixture → `acquire` → `validateAndNormalize` accepts the rows; same for the Milano fixture in dataset mode, in `test/acquire/pipeline.test.ts`

### Implementation for User Story 2

- [x] T015 [US2] Implement dataset mode: `getDataset` (undefined → `dataset-not-found`), `itemCount` 0 → `dataset-empty`, `listItems` with the read cap (FR-010, FR-011, FR-013) in `src/acquire/dataset.ts` and wire it in `src/acquire/index.ts`

**Checkpoint**: entrambe le modalità funzionano con il finto gateway

---

## Phase 5: User Story 3 – Input sbagliato respinto subito (Priority: P2)

**Goal**: input incompleti o incoerenti respinti prima di qualunque raccolta, con un messaggio leggibile; termini ripuliti.

**Independent Test**: nessun dataset né termini, termini senza località, limite 5000 → `{ ok: false }` con messaggio che dice cosa correggere; `["gym", " gym ", "", "Gym"]` → `["gym"]`.

### Tests for User Story 3 ⚠️

- [x] T016 [P] [US3] Extend input tests (terms trimmed, empty dropped, case-insensitive duplicates dropped keeping the first; terms without location → message naming `location` with an example; neither dataset nor search → message naming both options; `maxPlaces` out of range → message with 10 and 1000; messages contain no raw Zod output) in `test/input.test.ts`

### Implementation for User Story 3

- [x] T017 [US3] Extend the input schema per `data-model.md` ActorInput.searchTerms / ActorInput.location (cleaning, location required with terms unless a dataset is given) and add `parseInputOrError` with readable messages (research R8) in `src/input.ts`
- [x] T018 [P] [US3] Update descriptions in `.actor/input_schema.json`: `maxPlaces` is the total across all search terms; `location` is required with search terms; dataset ID wins when both are given

**Checkpoint**: input sbagliati non arrivano mai all'acquisizione

---

## Phase 6: User Story 4 – Origine dei dati trasparente (Priority: P3)

**Goal**: ogni acquisizione riuscita porta un'origine dei dati completa.

**Independent Test**: dopo una ricerca, tutti i campi di `data-model.md` DataProvenance per la modalità ricerca sono valorizzati; dopo la lettura della fixture di New York come dataset, termini `restaurant`, `steakhouse` e lingua `en` ricavati dalle righe; con righe senza `searchString` i termini sono omessi.

### Tests for User Story 4 ⚠️

- [x] T019 [P] [US4] Write provenance tests for both modes (fields per `data-model.md` DataProvenance.mode … DataProvenance.acquiredAt; terms and language derived from rows; most frequent language wins; missing fields omitted; `rowsReceived` equals rows returned) in `test/acquire/provenance.test.ts`

### Implementation for User Story 4

- [x] T020 [US4] Implement provenance builders for search and dataset mode in `src/acquire/provenance.ts` and attach them in `src/acquire/search.ts` and `src/acquire/dataset.ts`

**Checkpoint**: tutte le storie complete con il finto gateway

---

## Phase 7: Integrazione e rifinitura

**Purpose**: gateway reale, collegamento in `main.ts`, documenti

- [x] T021 Add a test proving the acquisition never charges: the gateway exposes no charge method and `src/acquire/` imports nothing from Apify charging (static check over the source files) in `test/acquire/no-charge.test.ts`
- [x] T022 Implement `createApifyGateway()` on the Apify SDK (`Actor.call(SCRAPER_ACTOR_ID, input, { abortWithParent: true, timeout })`, `Actor.apifyClient.dataset(id).get()` / `.listItems({ limit })`, `Actor.configuration.timeoutAt`) in `src/acquire/gateway.ts`
- [x] T023 Wire `src/main.ts`: `parseInputOrError` → `toAcquisitionRequest` (log a warning when `ignoredSearch`) → `acquire(createApifyGateway())` → log provenance → `validateAndNormalize(rows, { maxPlaces })` → log outcome; every failure ends with `Actor.fail(message)` and no charge
- [x] T024 [P] Update `docs/stato-progetto.md` (002 implemented, PR open) and `docs/requisiti.md` (D4 Fatto)
- [x] T025 Run `npm run check` and the quickstart table; record any deviation from the approved documents in a "Deviazioni" section of this file
- [x] T026 Real run (SC-004, paid, under 1 $): only with Marco's explicit ok — 100 places, check duration, provenance in the log, 001 acceptance, and which account the scraper run is billed to (research R3); record the outcome in `quickstart.md`
- [x] T027 Open the pull request to `main` and wait for Marco's approval (no merge without it)

---

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories.
- **US1 (Phase 3)**: dipende dalla Phase 2.
- **US2 (Phase 4)**: dipende dalla Phase 2 e da T012 (`index.ts`); T014 usa anche la 001 già su `main`.
- **US3 (Phase 5)**: dipende solo dalla Phase 2; indipendente da US1 e US2.
- **US4 (Phase 6)**: dipende da US1 e US2 (aggancia l'origine alle due modalità).
- **Phase 7**: dopo tutte le storie; T026 solo con l'ok di Marco; T027 dopo T025 (e dopo T026 se approvato).

## Parallel Opportunities

- Phase 1: T002 accanto a T001.
- Phase 2: T005 accanto a T003/T004.
- US1: T008 e T009 insieme. US2: T013 e T014 insieme.
- US3 in parallelo a US1/US2 dopo la Phase 2.
- Phase 7: T024 accanto a T021–T023.

## Implementation Strategy

1. **MVP**: Phase 1 + 2 + US1 → l'actor sa raccogliere dati da una ricerca entro il limite, senza addebiti.
2. **Incremento 2**: US2 → modalità dataset e prova completa fino alla 001 con le fixture reali.
3. **Incremento 3**: US3 → input sbagliati respinti con messaggi utili agli agenti.
4. **Incremento 4**: US4 + Phase 7 → origine dei dati, gateway reale, `main.ts` collegato, prova reale con l'ok di Marco, PR.

Ogni fase si chiude con `npm run check` verde e un commit sul branch `002-data-acquisition`.

## Deviazioni

Scelte fatte durante l'implementazione dove i documenti approvati non bastavano o andavano completati. Nessuna cambia i requisiti; tutte sono da confermare in revisione.

1. **Test e codice della Phase 2 nello stesso passaggio**: T006 (test di `toAcquisitionRequest`) e T007 sono stati scritti insieme invece che test-prima; nelle fasi 3–6 i test sono stati scritti e visti fallire prima del codice.
2. **Testi vuoti come assenti**: `question`, `location` e `datasetId` fatti di soli spazi valgono come non indicati (un campo vuoto della console si comporta come un campo omesso). Termini tutti vuoti ⇒ nessuna ricerca, quindi il messaggio "indica un dataset oppure termini e località".
3. **Dataset non accessibile**: il gateway reale tratta come "non trovato" anche le risposte 401 e 403, oltre al 404 e a `get()` che restituisce `undefined` (FR-011 "non esiste o non è accessibile"). Gli altri errori della piattaforma restano eccezioni e chiudono la run con il loro messaggio.
4. **Dettagli degli errori**: `no-results` riporta anche l'ID della raccolta; `insufficient-time` usa le chiavi `availableSecs` e `minScraperSecs`; `scraper-start-failed` riporta `platformMessage`.
5. **`ScraperInput` come alias di tipo**: definito con `type` invece di `interface`, perché l'SDK accetta come input un dizionario e TypeScript non vi assegna un'interfaccia senza firma d'indice.
6. **Test in più rispetto al quickstart**: `request.test.ts`, `provenance.test.ts` e `no-charge.test.ts` (aggiunti anche alla tabella del quickstart).
7. **Versione del client**: a runtime l'SDK usa `apify-client` 3.0.0 (research R5 diceva 2.x); le chiamate usate (`dataset().get()`, `listItems({ limit })`) sono le stesse.
8. **Prova locale senza token**: con l'actor compilato e lo storage locale sono stati provati gli errori d'input (località mancante, `maxPlaces` 5000) e un dataset inesistente: messaggi corretti, nessuno scraper lanciato. La prova reale (T026) resta in attesa dell'ok di Marco.
9. **FR-007 modificato dopo la prova reale** (ok di Marco, 2026-12-13): `skipClosedPlaces` passa da `true` a `false`, perché il filtro è a pagamento su ogni posto (20% del costo dello scraping) e le chiuse erano 1 su 302; la 001 le esclude comunque. Aggiornati spec, research R1, contratto, piano e codice.
