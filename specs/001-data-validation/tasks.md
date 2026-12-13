---
description: "Task list for 001 – Validazione e normalizzazione dei dati"
---

# Tasks: Validazione e normalizzazione dei dati

**Input**: Design documents from `/specs/001-data-validation/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/validate-and-normalize.md, quickstart.md

**Status**: Approvati (2026-12-13)

**Tests**: richiesti (costituzione, principio IV: test-first). In ogni fase i test si scrivono per primi e devono fallire prima dell'implementazione.

**Organization**: per user story. Ordine delle fasi: US1 → US3 → US2 → US4. US3 (orari, P2) viene prima di US2 (P1) perché la normalizzazione di US2 riempie `Place.hours` con il parser di US3 (vedi Dependencies).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US4)

---

## Phase 1: Setup

**Purpose**: cartelle e fixture condivise

- [x] T001 Create folders `src/data/`, `src/data/hours/`, `test/data/`, `test/fixtures/synthetic/`, `scripts/` per plan.md
- [x] T002 [P] Create synthetic fixture of a non-Google-Maps dataset (5 Instagram-like posts) in `test/fixtures/synthetic/not-google-maps.json`
- [x] T003 [P] Create synthetic fixture with English locale (`language: "en"`, English day names, `AM`/`PM` hours, `Closed`, `Open 24 hours`) of 8 places in `test/fixtures/synthetic/english-places.json`
- [x] T004 [P] Create synthetic fixture with edge cases (3 permanently closed, 2 temporarily closed, 2 duplicate `placeId`, 2 malformed rows after row 50, one overnight `18 to 02` on Friday and on Sunday, one `00 to 00`, one unknown hours text) built from Milano rows, in `test/fixtures/synthetic/edge-cases.json`
- [x] T005 [P] Add a test helper that loads fixtures by name in `test/data/helpers.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: schemi, tipi e soglie usati da tutte le storie

- [x] T006 [P] Define all thresholds (sample size 50, min valid ratio 0.8, min places 5, module coverage thresholds from spec FR-006) as a single frozen object in `src/data/thresholds.ts`
- [x] T007 [P] Define the Zod raw row schema with required fields `data-model.md` RawPlace.placeId, RawPlace.title, RawPlace.categoryName, RawPlace.location.lat, RawPlace.location.lng, RawPlace.permanentlyClosed, RawPlace.temporarilyClosed and the optional fields listed in `data-model.md` RawPlace (permissive types, unknown keys ignored) in `src/data/raw-schema.ts`
- [x] T008 Define output types per `data-model.md` (Place, WeekHours, DayHours, Interval, DatasetProfile, ModuleAvailability, QualityReport, ValidationResult, RejectReason, Language) in `src/data/types.ts`, with Interval bounds per `data-model.md` Interval.start / Interval.end
- [x] T009 Add a unit test for the raw schema (Milano rows all valid; integer `totalScore` accepted; missing `website` key accepted; out-of-range `location.lat` rejected) in `test/data/raw-schema.test.ts`

**Checkpoint**: tipi e schema pronti

---

## Phase 3: User Story 1 – Dataset incompatibile respinto senza costi (Priority: P1) 🎯 MVP

**Goal**: ogni dataset non compatibile viene respinto con motivo e soglia, senza effetti collaterali.

**Independent Test**: dataset di altro tipo, vuoto, con 60% di righe valide, con meno di 5 attività aperte → `status: 'rejected'` con il `reason` giusto e un messaggio che riporta valore e soglia.

### Tests for User Story 1 ⚠️

- [x] T010 [P] [US1] Write rejection tests (empty → `empty`; not-google-maps fixture → `not-google-maps`; sample with 60% valid rows → `too-few-valid-rows` with 60% and 80% in the message; 4 open places → `too-few-places`; Milano fixture → accepted) in `test/data/reject.test.ts`
- [x] T011 [P] [US1] Write a test proving the sample check reads only the first 50 rows (malformed rows after row 50 do not cause rejection) in `test/data/reject.test.ts`

### Implementation for User Story 1

- [x] T012 [US1] Implement the sample check (first `sampleSize` rows, valid ratio via the raw schema, `empty` / `not-google-maps` / `too-few-valid-rows` per `data-model.md` ValidationResult and RejectReason; `not-google-maps` when no row of the sample has the minimum fields) in `src/data/sample-check.ts`
- [x] T013 [US1] Implement `validateAndNormalize` skeleton per `contracts/validate-and-normalize.md`: run the sample check, return rejection with English message and `details`, enforce `too-few-places` after exclusions; never throw on bad data, in `src/data/index.ts`

**Checkpoint**: US1 verificabile da sola (`npx vitest run test/data/reject.test.ts`)

---

## Phase 4: User Story 3 – Orari di apertura interpretati (Priority: P2)

**Goal**: ogni testo di orario diventa un `DayHours`; ogni elenco settimanale una `WeekHours` con riporto oltre la mezzanotte.

**Independent Test**: tutti i 106 testi della fixture di Milano interpretati senza `unknown`; casi sintetici con griglia attesa.

### Tests for User Story 3 ⚠️

- [x] T014 [P] [US3] Write day-name tests (Italian with and without accents, English, case-insensitive, unknown name) in `test/data/hours.test.ts`
- [x] T015 [P] [US3] Write single-day parsing tests for every acceptance scenario of spec US3 (`08:30 to 19:30`, two intervals, `18 to 00`, `Chiuso`, `Closed`, `Aperto 24 ore su 24`, `Open 24 hours`, `12–14`, `11 AM to 9:30 PM`, `12 PM to 12 AM`, `00 to 00`, unknown text kept as raw) in `test/data/hours.test.ts`
- [x] T016 [P] [US3] Write a test that parses all distinct `openingHours` and `additionalOpeningHours` texts in the Milano fixture and asserts zero `unknown` (SC-002) in `test/data/hours.test.ts`
- [x] T017 [P] [US3] Write week tests (overnight `18 to 02` on Friday spills to Saturday; on Sunday spills to Monday; spill into a `closed` day makes it `open`; missing days are `unknown`; repeated day keeps the last) in `test/data/hours.test.ts`

### Implementation for User Story 3

- [x] T018 [P] [US3] Implement the day-name table (it/en → index 0 = Monday) in `src/data/hours/days.ts`
- [x] T019 [US3] Implement single-day parsing into `data-model.md` DayHours (statuses closed / open24h / open / unknown with raw text) and Interval in minutes, including `AM`/`PM`, all dash variants and overnight detection, in `src/data/hours/parse-day.ts`
- [x] T020 [US3] Implement week parsing into `data-model.md` WeekHours with the overnight spill and merge rules of `data-model.md` Interval (transitions), sorted non-overlapping intervals, in `src/data/hours/parse-week.ts`
- [x] T021 [US3] Implement language detection (row `language` field, then day names; dataset language = majority of the sample; anything else → `unsupported`) per `data-model.md` DatasetProfile.language in `src/data/language.ts`

**Checkpoint**: US3 verificabile da sola (`npx vitest run test/data/hours.test.ts`)

---

## Phase 5: User Story 2 – Dati normalizzati e moduli eseguibili (Priority: P1)

**Goal**: attività normalizzate, esclusioni conteggiate, moduli eseguibili decisi dalla copertura.

**Independent Test**: fixture di Milano → 100 `Place` con campi completi; fixture dei casi limite → esclusioni e duplicati conteggiati; moduli eseguibili coerenti con la copertura.

### Tests for User Story 2 ⚠️

- [x] T022 [P] [US2] Write Milano normalization tests (100 places; every Place field mapped per data-model; `website` null for the 10 rows without it; `unclaimed` true for 2; `reviewsDistribution` as 5 numbers; service hours kept per service name) in `test/data/milano.test.ts`
- [x] T023 [P] [US2] Write edge-case normalization tests (closed excluded and counted by reason; duplicates kept once and counted; malformed rows after the sample skipped and counted; `maxPlaces` truncation counted; scraped text with markup kept byte-for-byte) in `test/data/normalize.test.ts`
- [x] T024 [P] [US2] Write module availability tests (Milano: density, leads, hours, quality available, reviewThemes unavailable with reason; dataset with hours on < 50% → hours unavailable with coverage and threshold in reason; unsupported language → hours unavailable; no row with a website → leads unavailable) in `test/data/modules.test.ts`

### Implementation for User Story 2

- [x] T025 [US2] Implement RawPlace → Place mapping per `data-model.md` Place (all fields: Place.id, Place.name, Place.category, Place.categories, Place.location, Place.rating, Place.reviewsCount, Place.reviewsDistribution, Place.website, Place.phone, Place.unclaimed, Place.hours, Place.serviceHours, Place.attributes, Place.hasReviewTexts), closed exclusion, deduplication by `placeId`, invalid-row skipping and `maxPlaces` limit, in `src/data/normalize.ts`
- [x] T026 [US2] Implement field coverage per `data-model.md` DatasetProfile.coverage (present and non-empty; `hoursParsed` = hours present with no unknown day) and module availability per `data-model.md` ModuleAvailability with reasons quoting coverage and threshold, in `src/data/profile.ts`
- [x] T027 [US2] Wire normalization and profile into `validateAndNormalize` (accepted result with places) in `src/data/index.ts`

**Checkpoint**: US1 + US3 + US2 funzionano insieme

---

## Phase 6: User Story 4 – Riepilogo di qualità dei dati (Priority: P3)

**Goal**: un `QualityReport` completo nel risultato accettato.

**Independent Test**: fixture di Milano → righe lette 100, valide 100, escluse 0, sito 90%, orari 98%; fixture dei casi limite → conteggi per motivo e avvisi sugli orari.

### Tests for User Story 4 ⚠️

- [x] T028 [P] [US4] Write quality report tests against counts computed independently from the fixture files (Milano and edge cases; `unknownSamples` capped at 10) in `test/data/quality.test.ts`

### Implementation for User Story 4

- [x] T029 [US4] Implement the quality report per `data-model.md` QualityReport (QualityReport.rowsRead, QualityReport.rowsValid, QualityReport.rowsInvalid, QualityReport.excluded, QualityReport.truncatedByLimit, QualityReport.profile, QualityReport.modules, QualityReport.hoursWarnings) in `src/data/quality.ts`
- [x] T030 [US4] Include the quality report in the accepted result of `validateAndNormalize` in `src/data/index.ts`

**Checkpoint**: tutte le storie complete

---

## Phase 7: Polish & Cross-Cutting

- [x] T031 [P] Write the performance test: 1,000 places (Milano rows replicated with new `placeId`) validated and normalized in under 5 s (SC-004) in `test/data/performance.test.ts`
- [x] T032 [P] Implement the manual check script that reads a JSON export and prints the result and quality report (SC-005) in `scripts/validate-file.ts`
- [x] T033 [P] Export the public API per `contracts/validate-and-normalize.md` (validateAndNormalize, parseWeekHours, parseDayHours, THRESHOLDS, types) from `src/data/index.ts`
- [x] T034 Re-read every rejection message and module reason produced by the tests for clarity (SC-005) and fix wording in `src/data/sample-check.ts` and `src/data/profile.ts`
- [x] T035 Update `docs/requisiti.md` (D5, D6, D7, T2, T6 → Fatto) and run `npm run check` plus the quickstart scenarios in `specs/001-data-validation/quickstart.md`

---

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories.
- **US1 (Phase 3)**: dipende solo dalla Phase 2.
- **US3 (Phase 4)**: dipende solo dalla Phase 2; indipendente da US1.
- **US2 (Phase 5)**: dipende da US1 (`index.ts`) e da US3 (parser degli orari per `Place.hours` e copertura `hoursParsed`). È il motivo per cui US3 precede US2 pur avendo priorità più bassa.
- **US4 (Phase 6)**: dipende da US2.
- **Polish (Phase 7)**: dopo US4.

## Parallel Opportunities

- Phase 1: T002, T003, T004, T005 insieme.
- Phase 2: T006 e T007 insieme.
- US1 e US3 possono procedere in parallelo dopo la Phase 2.
- Dentro ogni storia, i test marcati [P] si scrivono in parallelo (es. US3: T014, T015, T016, T017; US2: T022, T023, T024).
- Phase 7: T031, T032, T033 insieme.

## Implementation Strategy

1. **MVP**: Phase 1 + 2 + US1 → l'actor sa già rifiutare dati sbagliati senza costi.
2. **Incremento 2**: US3 → orari affidabili, verificati sui 106 formati reali.
3. **Incremento 3**: US2 → attività normalizzate e moduli eseguibili: base per la spec 003.
4. **Incremento 4**: US4 + Polish → riepilogo di qualità, prestazioni, script di prova.

Ogni task si chiude con `npm run check` verde e un commit sul branch `001-data-validation`.

## Deviazioni

Scelte fatte durante l'implementazione dove i documenti approvati non bastavano o andavano completati. Nessuna cambia i requisiti; tutte sono da confermare in revisione.

1. **Avviso per giorno ripetuto negli orari**: lo spec (Edge Cases) chiede di registrare un avviso, ma `QualityReport.hoursWarnings` in data-model.md non ha un campo per questo. Aggiunto `hoursWarnings.placesWithRepeatedDays` (numero di attività con almeno un giorno ripetuto) e la funzione esportata `parseWeekHoursDetailed`, che restituisce anche i giorni ripetuti.
2. **Telefono vuoto**: data-model.md dice "stringa vuota ⇒ null" solo per `website`. Applicata la stessa regola a `phone` (nella fixture di Milano una riga ha `phone: ""`), coerente con FR-005 "presente e non vuoto". Copertura telefono su Milano: 99%.
3. **`OvernightDayHours`**: il contratto lo cita senza definirlo. Forma scelta: `{ status: 'overnight', intervals, nextDay }`; `parseWeekHours` lo risolve sempre, quindi non compare mai nei `Place`.
4. **Parole chiave per lingua**: "Chiuso"/"Aperto 24 ore su 24" valgono per l'italiano, "Closed"/"Open 24 hours" per l'inglese; con lingua `unsupported` valgono entrambe. Ogni riga usa la propria lingua (`language`), altrimenti quella del dataset. I nomi dei giorni sono sempre accettati in entrambe le lingue.
5. **Campi facoltativi con tipo sbagliato**: diventano `null` invece di rendere la riga non valida (R5, "tipi permissivi").
6. **`too-few-places` e `maxPlaces`**: il minimo di 5 attività è verificato dopo le esclusioni ma prima del limite `maxPlaces`, perché il limite è una scelta dell'utente e non un problema dei dati (con lo schema di input il limite è comunque ≥ 10).
7. **SC-002, 106 formati**: i testi distinti di `openingHours` sono 106; contando anche `additionalOpeningHours` (orari per servizio) sono 113. Il test verifica tutti i 113 senza `unknown`.
8. **Giorni mancanti**: diventano `{ status: 'unknown', raw: '' }`; contano per `placesWithUnknownDays` e per `hoursParsed`, ma il testo vuoto non entra in `unknownSamples`.
9. **docs/requisiti.md**: T2 segnato Fatto con la nota che i test dei moduli di analisi arrivano con la spec 003; T6 segnato Fatto con la nota che la fixture inglese è sintetica e va sostituita con una run reale prima della spec 002.
10. **Fuori specifica**: aggiunto `spike/openui/out` a `.prettierignore` (file generati dallo spike, già non conformi su `main`), per far passare `npx prettier --check .`.
