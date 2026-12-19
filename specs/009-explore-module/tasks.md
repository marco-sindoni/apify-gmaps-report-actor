---
description: 'Task list for 009 – Modulo generico explore (filtra, raggruppa, ordina)'
---

# Tasks: Modulo generico `explore` (filtra, raggruppa, ordina)

**Input**: Design documents from `/specs/009-explore-module/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/explore.md, quickstart.md

**Status**: Approvati (2026-12-19), implementati (2026-12-19); T047 facoltativo, solo con l'ok di Marco

**Tests**: richiesti (costituzione, principio IV). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. LLM sempre simulato; nessuna rete, nessun costo. L'unico passo a pagamento (T047, prova con l'LLM vero) è facoltativo e parte solo con l'ok di Marco.

**Organization**: per user story, in ordine di priorità: US2 → US1 → US5 → US3 (P1), US4 (P2), poi la lingua del report. I filtri (US2) vengono prima perché i gruppi (US1) lavorano sulle attività filtrate. Identificativo, flag generici e tetti servono a tutte le storie e stanno nelle fondamenta.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US5)

---

## Phase 1: Setup

**Purpose**: cartelle, configurazione, schemi

- [x] T001 Create `src/modules/explore/` and `test/modules/explore/`, and `src/modules/explore/config.ts` with every value of data-model.md Configurazione (`MAX_GROUPS`, `FEW_PLACES`, `SPARSE_GROUP_SHARE`, rating and review band edges with their codes, `NAME_MIN`/`NAME_MAX`, `DEFAULT_TOP_K`), frozen
- [x] T002 [P] Define the result schemas in Zod: GroupRow, PlaceRow, MatchRow, the `byGroup` aggregate row, the selection rows, the closed note codes, the fixed label codes and the metric names (data-model.md GroupRow, PlaceRow, MatchRow, Aggregato `byGroup`, Metriche, Note), in `src/modules/explore/schema.ts`
- [x] T003 [P] Define `ExploreParamsSchema` as a flat `strictObject` with defaults, reusing `CategoriesParamSchema` and `TOP_K_DESCRIPTION`, with the `superRefine` refusals and their messages (data-model.md ExploreParams, every field; contracts/explore.md, Rifiuti del catalogo), in `src/modules/explore/params.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: identificativo e disponibilità, flag generici, tetti

**⚠️ CRITICAL**: nessuna user story può partire prima della fine di questa fase

- [x] T004 [P] Test that `computeModules` always marks `explore` available, on both fixtures and on a dataset without ratings, reviews, websites or postal codes (research R1), in `test/data/modules.test.ts`
- [x] T005 Add `explore` to `MODULE_IDS` and an always-available status in `computeModules`, in `src/data/types.ts`, `src/data/profile.ts`
- [x] T006 [P] Test `runDefaultModules`: a registered module with `inDefaultReport: false` is never run without a question, the others still are (research R7, spec FR-016), in `test/modules/pipeline.test.ts`
- [x] T007 Add optional `inDefaultReport` to `ModuleMeta` (default true) and skip such modules in `runDefaultModules`, in `src/modules/types.ts`, `src/modules/defaults.ts`
- [x] T008 [P] Test the fallback layout: a table declared `emptyByDesign` with no rows is left out, with rows it is shown; tables without the flag are unchanged; the result still passes `validateLayout` (research R8), in `test/compose/fallback.test.ts`
- [x] T009 Add optional `emptyByDesign` to `TableDeclaration` and skip empty such tables in `buildFallbackLayout`, in `src/modules/types.ts`, `src/compose/layout/fallback.ts`
- [x] T010 Raise `CATALOG_TOKEN_CAP` to 3,300 and `SELECT_INPUT_CAP` to 6,000, updating their tests and the comments that cite the old values (research R10), in `src/modules/tokens.ts`, `src/compose/config.ts`, `test/modules/tokens.test.ts`

**Checkpoint**: `npm run check` verde senza comportamenti nuovi visibili

---

## Phase 3: User Story 2 - Un elenco filtrato e ordinato di attività (Priority: P1)

**Goal**: filtri, dati mancanti, campi non raccolti; tabella `places` ordinata

**Independent Test**: su attività costruite con valori noti ogni filtro, da solo e combinato, tiene esattamente le attività attese, e l'ordine segue il campo scelto con spareggio stabile

### Tests for User Story 2

- [x] T011 [P] [US2] Test every filter on built places: categories in/out (primary or additional, case-insensitive), `ratingAtLeast` inclusive and `ratingBelow` exclusive, same for reviews, `has`/`lacks` for website, phone, hours, claimed, postal codes and neighborhoods after trim/lowercase/space collapse, `nameContains` case- and accent-insensitive; all combined with "and" (research R2; data-model.md ExploreParams.categories, .excludeCategories, .ratingAtLeast, .ratingBelow, .reviewsAtLeast, .reviewsBelow, .has, .lacks, .postalCodes, .neighborhoods, .nameContains), in `test/modules/explore/filter.test.ts`
- [x] T012 [P] [US2] Test missing values: null rating, reviews or `unclaimed` never pass a filter on that field and are counted per field; null website/phone/hours count as absent; a filter on a field with coverage 0 is not applied and reported (research R2), in `test/modules/explore/filter.test.ts`
- [x] T013 [P] [US2] Test list sorting: `rating`, `reviews`, `name` in both directions, nulls always last, ties by reviews desc, name, id; default `reviews` desc (research R4; data-model.md ExploreParams.sortBy, .order), in `test/modules/explore/sort.test.ts`

### Implementation for User Story 2

- [x] T014 [US2] Implement the filters with per-field missing counts and the not-collected check against the dataset profile, in `src/modules/explore/filter.ts`
- [x] T015 [US2] Implement list sorting and tie-breaks, in `src/modules/explore/sort.ts`
- [x] T016 [US2] Implement `runExplore` for `groupBy: none`: filtered and sorted `places` rows (data-model.md PlaceRow, every field; names, categories, postal codes, neighborhoods as `{ untrusted }`), `matches` rows for every analysed place (data-model.md MatchRow), metrics, empty `groups`, in `src/modules/explore/index.ts`
- [x] T017 [US2] Test on the New York fixture: `reviewsAtLeast: 1000`, `ratingBelow: 4.5` gives 10 places sorted by reviews, metrics `matchedPlaces` and `matchedShare` right; a filter set with no match gives empty tables without error, in `test/modules/explore/fixtures.test.ts`

**Checkpoint**: elenco filtrato completo e testato

---

## Phase 4: User Story 1 - Una domanda semplice sui dati riceve una risposta precisa (Priority: P1)

**Goal**: gruppi, fasce, indicatori, minimo, "altri", "non indicato", ordinamento dei gruppi

**Independent Test**: su casi costruiti gruppi, conteggi, medie e ordine coincidono con valori calcolati a mano; sulle fixture la somma dei gruppi è uguale alle attività trovate

### Tests for User Story 1

- [x] T018 [P] [US1] Test group keys and labels for every `groupBy`: primary category, postal code and neighborhood keyed by normalized value with the most frequent spelling as `{ untrusted }` label; fixed rating and review bands at the configured edges with their codes; yes/no for website, phone, claimed; `notGiven` for missing values (research R3; data-model.md ExploreParams.groupBy, GroupRow.key, GroupRow.code, GroupRow.label), in `test/modules/explore/group.test.ts`
- [x] T019 [P] [US1] Test group indicators on built groups: count, share, average rating over known values (2 decimals), total and median reviews, website and claimed shares, null when no values, `fewPlaces` under 3 (data-model.md GroupRow.count, .share, .avgRating, .totalReviews, .medianReviews, .websiteShare, .claimedShare, .fewPlaces), in `test/modules/explore/group.test.ts`
- [x] T020 [P] [US1] Test `minGroupSize` exclusion with counts, the `others` row over 30 groups with recomputed indicators, `notGiven` and `others` always last with `rank` null, group sorting by every indicator and `name` with nulls last and ties by count, total reviews, label, key (research R3, R4; data-model.md ExploreParams.minGroupSize, GroupRow.rank), in `test/modules/explore/group.test.ts`

### Implementation for User Story 1

- [x] T021 [US1] Implement grouping, bands, indicators, minimum size, `others` and `notGiven`, in `src/modules/explore/group.ts`
- [x] T022 [US1] Implement group sorting and ranks, in `src/modules/explore/sort.ts`
- [x] T023 [US1] Extend `runExplore` for grouped runs: `groups` rows, `byGroup` aggregate in the same order (data-model.md Aggregato `byGroup`), metrics including `groupCount`, empty `places`, in `src/modules/explore/index.ts`
- [x] T024 [US1] Test on both fixtures: Milano "Farmacia" by postal code gives 18 groups summing to 50; New York by category sums to every analysed place, with `others` when over 30; Milano by neighborhood all `notGiven`; two runs give identical results (SC-002), in `test/modules/explore/fixtures.test.ts`

**Checkpoint**: raggruppamento completo e testato

---

## Phase 5: User Story 5 - Integrazione nel catalogo, nel report e negli output (Priority: P1)

**Goal**: registrazione, descrizione compatta entro i tetti, selezione, riserva, riepilogo, `places.json`

**Independent Test**: con l'LLM simulato che sceglie `explore` si produce un report completo sulle due fixture; con la riserva compaiono grafico e tabella (gruppi) o tabella e mappa (elenco)

### Tests for User Story 5

- [x] T025 [P] [US5] Test the catalog with four modules: `explore` described with params, tables `groups` and `places` but not `matches`, aggregate and metrics; description ≤ 3,300 estimated tokens and the `explore` entry ≤ 900 on both fixtures; select messages ≤ 6,000 with the full 40-category list, without reduction (spec FR-017, research R10), in `test/modules/catalog.test.ts`, `test/compose/select.test.ts`
- [x] T026 [P] [US5] Test the selection: top `topK` rows of the non-empty table with only the key fields, scraped text as `{ untrusted }` (research R5, spec FR-018), in `test/modules/explore/index.test.ts`
- [x] T027 [P] [US5] Test the fallback layout for `explore`: grouped run shows headline KPIs, bar chart of `byGroup` and the `groups` table without `places`; list run shows the `places` table and a `PlaceMap` without `groups`; both pass `validateLayout` (contracts/explore.md, Impaginazione di riserva), in `test/compose/fallback.test.ts`
- [x] T028 [P] [US5] Test outputs: summary `keyFindings` with the four headline metrics and `topRows` with the declared columns, under 20 KB; `places.json` has `{ matched, rank }` under the run id for every place; events unchanged when only `explore` runs (contracts/explore.md, Output), in `test/output/summary.test.ts`, `test/output/details.test.ts`

### Implementation for User Story 5

- [x] T029 [US5] Write the module declaration: title, compact description saying it is the fallback and never replaces leads, density or hours, three typical questions, tables with formats, `summaryColumns`, `emptyByDesign`, internal `matches` with `placeKey`/`placeColumns`, aggregate, metrics with short descriptions without digits, headline, `inDefaultReport: false`, result schema, selection (contracts/explore.md), in `src/modules/explore/index.ts`
- [x] T030 [US5] Register `exploreModule` in `MVP_MODULES` and update the tests that count or list the catalog modules, in `src/modules/catalog.ts`, `src/modules/index.ts`
- [x] T031 [US5] Add the `explore` fallback texts in Italian and English: title, table titles, column labels, aggregate title, headline labels, in `src/compose/layout/fallback-texts.ts`
- [x] T032 [US5] Full pipeline test with the mocked LLM choosing `explore` (grouped on Milano, list on New York): report rendered, layout accepted, summary and `places.json` written, in `test/compose/pipeline.test.ts`

**Checkpoint**: `explore` arriva al report, al riepilogo e al dettaglio

---

## Phase 6: User Story 3 - Il compositore sa quando usare il modulo generico (Priority: P1)

**Goal**: verifica delle categorie escluse, regola nel prompt, nessuna esecuzione senza domanda, domande di prova

**Independent Test**: con l'LLM simulato descrizione e istruzioni dicono quando usare `explore`; senza domanda la composizione è identica a prima; le domande 17–20 portano ai report attesi

### Tests for User Story 3

- [x] T033 [P] [US3] Test `checkSelection`: `excludeCategories` values are checked against the category list and rewritten with the data spelling like `categories`, with the same `category-not-found` error (research R2), in `test/compose/select.test.ts`
- [x] T034 [P] [US3] Test that the select system prompt tells to use `explore` only for parts no other module answers and that are a filter, a grouping or a sort, and that a composition without a question runs exactly the same modules as before (spec FR-015, FR-016), in `test/compose/select.test.ts`, `test/compose/compose.test.ts`

### Implementation for User Story 3

- [x] T035 [US3] Extend the category check and rewrite to `excludeCategories`, in `src/compose/select/check.ts`
- [x] T036 [US3] Add the `explore` half-sentence to rule 4 of the select prompt, in `src/compose/select/prompt.ts`
- [x] T037 [US3] Add questions 17–20 with their expected choices and change the expectation of question 11 to "density or explore by neighborhood" (research R12), with the mocked answers and checks, in `scripts/compose-eval.ts`, `scripts/real-runs.ts`, `test/scripts/real-runs.test.ts`

**Checkpoint**: scelta del compositore pronta; 20 domande verificate con l'LLM simulato

---

## Phase 7: User Story 4 - Impostazioni sicure e limiti dichiarati (Priority: P2)

**Goal**: rifiuti con messaggi utili, note complete, testi estratti marcati

**Independent Test**: ogni impostazione non valida è rifiutata dal catalogo con i valori ammessi; con un dataset ostile i testi estratti stanno solo nella marcatura non fidata

### Tests for User Story 4

- [x] T038 [P] [US4] Test catalog refusals with the allowed values in the message: unknown `groupBy`, empty rating and review ranges, a field in both `has` and `lacks`, a category both included and excluded, a group indicator `sortBy` with `groupBy: none` and a list `sortBy` with groups, `minGroupSize` with a list, too many values, `nameContains` too short or too long (SC-003; contracts/explore.md, Rifiuti del catalogo), in `test/modules/explore/params.test.ts`
- [x] T039 [P] [US4] Test the notes in fixed order with their `values`: `no-match`, `missing-values`, `field-not-collected`, `group-field-sparse`, `small-groups-excluded`, `groups-merged`, `few-places`, `collection-incomplete` from `CollectionInfo` (data-model.md Note), in `test/modules/explore/notes.test.ts`
- [x] T040 [P] [US4] Test with a hostile dataset (instructions and markup in neighborhood, category and name): composer inputs carry them only inside the untrusted marking, the rendered page escapes them (SC-006), in `test/compose/untrusted.test.ts`, `test/render/browser/explore.test.ts`

### Implementation for User Story 4

- [x] T041 [US4] Implement the notes with English messages and `values`, in `src/modules/explore/index.ts`

**Checkpoint**: limiti e rifiuti completi

---

## Phase 8: Lingua del report (FR-013a)

**Goal**: ogni testo fisso di `explore` nella lingua del report; celle booleane tradotte ovunque

**Independent Test**: un report italiano con `explore` non mostra testi fissi inglesi; un report inglese resta inglese

- [x] T042 [P] Test labels and notes: new fixed label codes translated by `localizeLabels` (Italian bands with decimal comma), `MODULE_NOTE_TEXTS.it.explore` covers every note code (the existing every-code test includes `explore`), boolean table cells shown as "Sì"/"No" or "Yes"/"No" (contracts/explore.md, Testi fissi nella pagina), in `test/render/labels.test.ts`
- [x] T043 Add the explore label codes to `FIXED_LABELS` (it/en), the Italian notes to `MODULE_NOTE_TEXTS`, and localized boolean cells in the page, in `src/render/labels.ts`, `src/render/module-notes.ts`, `src/render/browser/context.ts`
- [x] T044 Browser test: Italian Milano report grouped by rating band shows Italian band labels, "Non indicato", notes and Sì/No; the `hours` `allDay` column shows Sì/No too; English New York report in English, in `test/render/browser/explore.test.ts`

---

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T045 [P] Performance test: 2,000 places grouped and listed in under 1 s (SC-004), in `test/modules/explore/performance.test.ts`
- [x] T046 Add two `explore` previews (Milano "quante farmacie ci sono per CAP?", New York filtered list) to `scripts/render-preview.ts`; generate them and publish them as artifacts for Marco
- [ ] T047 Optional, paid, ONLY with Marco's explicit ok: `NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run 11 17 18 19 20` (about $0.01); record the results in `docs/run-reali-009.md`; remind Marco of this option when the PR is opened
- [x] T048 Update `docs/requisiti.md` (A4 done, attributes and two-field tables as "Dopo"), `docs/stato-progetto.md` (row 009, decisions), `CLAUDE.md` (20 questions), tick these tasks with any deviations, run `npm run check`, open the PR to `main` with assignee and review request

---

## Dependencies & Execution Order

- **Setup (T001–T003)** → **Foundational (T004–T010)** → stories.
- **US2 (T011–T017)** before **US1 (T018–T024)**: grouping works on the filtered places and shares `sort.ts` and `index.ts`.
- **US5 (T025–T032)** after US1 and US2: it declares tables both produce.
- **US3 (T033–T037)** after US5: the prompt and the questions need the registered module.
- **US4 (T038–T041)** after US1/US2: notes come from filter and group results; T038 can start right after T003.
- **Lingua (T042–T044)** after US4 (note codes final) and US1 (label codes final).
- **Polish (T045–T048)** last; T047 only with Marco's ok.

### Parallel Opportunities

- T002 and T003; T004, T006, T008 (different test files).
- US2 tests T011–T013 together; US1 tests T018–T020 (same file, written together); US5 tests T025–T028; US4 tests T038–T040.

### Parallel Example: User Story 5

```text
T025 catalog and select caps   (test/modules/catalog.test.ts, test/compose/select.test.ts)
T026 selection                 (test/modules/explore/index.test.ts)
T027 fallback                  (test/compose/fallback.test.ts)
T028 outputs                   (test/output/summary.test.ts, test/output/details.test.ts)
```

## Implementation Strategy

1. **MVP**: Setup, Foundational, US2 and US1: the module answers filter and group questions when called directly.
2. **Report**: US5 and US3 bring it to the composer, the report and the outputs.
3. **Hardening**: US4 and the report language.
4. **Close**: performance, previews as artifacts, docs, PR. Optional real-LLM check only with Marco's ok.

## Scostamenti nell'implementazione

1. **T042–T044, celle sì/no**: le celle booleane delle tabelle erano già mostrate come ✓ o vuote, segno che non dipende dalla lingua; non è servita nessuna modifica a `src/render/browser/context.ts`. Restano tradotte le etichette dei gruppi "Sì", "No", "Non indicato", "Altri".
2. **Uscita "nessun modulo disponibile"**: `explore` è sempre disponibile ma non conta per questa uscita anticipata (nuova funzione `defaultModules()` in `src/compose/select/plan.ts`), così un dataset che non regge nessun altro modulo si comporta come prima.
3. **Colonne dichiarate**: `key`, `code` e `placeId` non sono dichiarate fra le colonne delle tabelle (restano nelle righe); serviva a tenere la voce `explore` del catalogo sotto 900 token (misurata 867, catalogo 3.118 su 3.300).
4. **Impostazioni a lista** (`excludeCategories`, `has`, `lacks`, `postalCodes`, `neighborhoods`) facoltative invece che con valore predefinito `[]`, per lo stesso motivo; le soglie di voto e recensioni non hanno descrizione.
5. **File dei test**: T028 e T032 sono in `test/output/full-run.test.ts` (quattro run `explore` complete con riassunto, `places.json` ed eventi); T034 senza domanda in `test/modules/pipeline.test.ts` e `test/compose/select-flow.test.ts`; T040 in `test/modules/explore/index.test.ts` (selezione marcata come non fidata) e `test/render/browser/explore.test.ts` (pagina).
