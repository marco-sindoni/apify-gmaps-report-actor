---
description: 'Task list for 010 – Monetizzazione e lancio'
---

# Tasks: Monetizzazione e lancio

**Input**: Design documents from `/specs/010-monetization-launch/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/budget.md, contracts/store-launch.md, quickstart.md

**Status**: Approvati (Marco, 2026-12-19)

**Tests**: richiesti (costituzione, principio IV). In ogni fase si scrivono prima i test, che devono fallire prima dell'implementazione. Nessuna rete e nessun costo nei test.

**Passi a pagamento o pubblici** (ciascuno solo con l'ok esplicito di Marco, chiesto al momento con la stima): T030 (limite dello scraper, circa 0,10 $), T032 (esempi, circa 0,01 $), T040 (pubblicazione), T041 (verifica dell'addebito, meno di 0,50 $ sul conto di prova), T044 (confronto con compass, al massimo 0,25 $), T043 (accensione della mappa, gratis, solo con licenza confermata).

**Organization**: per user story. Prima US2 (unica modifica al codice dell'actor) e US1 (prezzi), poi US4 (README e Store) e US5 (mappa). Le run prima della pubblicazione chiudono la PR. US3 e US6 si fanno dopo l'unione, guidate da Marco.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: eseguibile in parallelo (file diversi, nessuna dipendenza da task non completati)
- **[Story]**: user story di riferimento (US1…US6)

---

## Phase 1: Setup

- [x] T001 Create `scripts/pricing/prices.ts` with the approved price list per tier, `minimalMaxTotalChargeUsd`, the scraper price list with `readAt` and the measured costs with their source files (data-model.md PriceList), frozen and typed with `Tier`
- [x] T002 [P] Add to `src/acquire/constants.ts` the scraper fallback prices (`scraperFallbackPriceFree` 0.004, `scraperFallbackPricePaid` 0.003, listing date in a comment), `llmAndStartReserveUsd` 0.01 and `scraperListingTimeoutSecs` 5 (research R3, R4)

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: le user story partono dopo questa fase

- [x] T003 [P] Test: cost estimates for 10, 100 and 1,000 places × search/dataset × four tiers match hand-computed values within 0.01 $ (SC-001), and the operator's net margin is positive in all 24 combinations with measured compute × 3 (FR-003, SC-002), in `test/scripts/pricing.test.ts`
- [x] T004 Implement `costEstimates()` and the table renderers (Italian and English, same numbers) in `scripts/pricing/tables.ts` (data-model.md CostEstimate)
- [x] T005 Implement `scripts/pricing/build-tables.ts`: rewrites the blocks between `<!-- pricing:start -->` and `<!-- pricing:end -->` in `docs/prezzi.md` and `README.md`; `--check` exits non-zero if a block is stale
- [x] T006 Test: the pricing blocks in `docs/prezzi.md` and `README.md` are current (same pattern as the `library.json` test), in `test/scripts/pricing-tables.test.ts`

**Checkpoint**: tabelle generate e verificate

---

## Phase 3: User Story 2 – Costo totale e limite di spesa con lo scraper (Priority: P1) 🎯

**Goal**: il limite di spesa del cliente copre scraper ed eventi del report; lo scraper parte con un limite suo.

**Independent Test**: test di `spendingCap` e della pipeline con gateway e charger simulati: la spesa prevista non supera mai il limite e sotto il minimo lo scraper non parte.

- [x] T007 [P] [US2] Test: `readScraperPrice` returns the listing price of `place-scraped` for FREE (non-paying) and BRONZE (paying); falls back to the constants with `source: 'fallback'` on error, timeout, missing event or malformed listing (validated with Zod), in `test/acquire/pricing.test.ts`
- [x] T008 [US2] Implement `src/acquire/pricing.ts` (`ScraperPrice`, `readScraperPrice(gateway, userIsPaying)`) and add `getScraperListing()` to the gateway interface, the real gateway (`Actor.apifyClient.actor(...).get()` with timeout) and `test/acquire/fake-gateway.ts`
- [x] T009 [P] [US2] Test: `spendingCap` in search mode for SC-004's 10 combinations (limits from 0.05 $ to 5 $, 1–3 search terms, paying and non-paying prices, listing and fallback): `none`/`reduced`/`insufficient` as in contracts/budget.md, `terms × ⌈applied / terms⌉ × price + reserve + events ≤ limit − charged`, `scraperBudgetUsd` set only when a limit exists; dataset mode unchanged, in `test/output/budget.test.ts`
- [x] T010 [US2] Extend `spendingCap` with the search-mode branch, `scraperPricePerPlace`, `scraperBudgetUsd`, `reserveUsd` (data-model.md SpendingCap) and the two English messages of contracts/budget.md, in `src/output/budget.ts`
- [x] T011 [P] [US2] Test: in search mode the pipeline reads the scraper price only when a limit exists, passes `maxTotalChargeUsd = scraperBudgetUsd` to `runScraper`, never calls the scraper or charges when `insufficient`, and the reduction note and summary field carry requested/applied; dataset mode never reads the listing, in `test/acquire/pipeline.test.ts` and `test/output/charging-pipeline.test.ts`
- [x] T012 [US2] Wire it in stage 1b of `src/pipeline.ts` (listing read in search mode, `userIsPaying` from the injected deps) and pass `maxTotalChargeUsd` through `runScraper` options to `Actor.call` in `src/acquire/gateway.ts`; log line when the fallback price is used
- [x] T013 [P] [US2] Test: telemetry record keeps the same `spendingCap` shape and the `spending-limit` failure code for the new insufficient case, in `test/telemetry/`
- [x] T014 [US2] Set `maxMemoryMbytes: 1024` in `.actor/actor.json` (FR-017) and add a test that reads it, in `test/fixtures.test.ts` or a new `test/actor-config.test.ts`

**Checkpoint**: limite di spesa esteso, `npm run check` verde

---

## Phase 4: User Story 1 – Prezzi chiari e calcolati (Priority: P1)

**Goal**: `docs/prezzi.md` con calcolo, confronto con lo Store e scelte motivate.

**Independent Test**: T003 e T006 verdi; il documento cita fonte e data di ogni numero.

- [x] T015 [US1] Write `docs/prezzi.md` in Italian: who pays what (spec "Contesto"), measured costs with sources, approved prices per tier, generated tables (T005), cost of dropping `apify-actor-start` (research R5), minimum spending limit 0.06 $, rules for changing prices (14 days, once a month after the first paying customer), free-plan customers
- [x] T016 [P] [US1] Add to `docs/prezzi.md` the comparison with at least four Store actors (compass scraper and its competitor-analysis add-on, two Google Maps lead actors, one paid analysis actor) with price per 100 places and what our report adds or lacks, read from the public Store API with the date

---

## Phase 5: User Story 4 – README e pubblicazione nello Store (Priority: P2)

**Goal**: README dello Store in inglese, documentazione per sviluppatori in italiano, passi nella console pronti.

**Independent Test**: test dei nomi del README verdi; `docs/lancio.md` provato su una copia privata (T031).

- [x] T017 [US4] Move the developer sections of `README.md` (commands, map, telemetry variables, cleanup) to `docs/sviluppo.md` in Italian; point `CLAUDE.md` to it where it mentions the README
- [x] T018 [US4] Write the public `README.md` in English with the sections of contracts/store-launch.md (examples linked as placeholders until T032), the pricing block (T005), languages (FR-014a), limits, FAQ
- [x] T019 [US4] Extend the README Privacy section (FR-015): LLM inputs, untrusted scraped text, Geoapify only when on, the anonymous record as the only data kept outside the customer's storages; check it field by field against `src/telemetry/record.ts` and list the check in `docs/lancio.md`
- [x] T020 [P] [US4] Test: every input field name in `.actor/input_schema.json`, the two event names and the output names (`report.html`, `places.json`, summary) quoted in the README exist, and no other `REPORT_*` variable or input name is quoted, in `test/scripts/readme.test.ts`
- [x] T021 [P] [US4] Update the descriptions of `maxPlaces`, `datasetId` and the question field in `.actor/input_schema.json` with the cost per 100 places and the link to the Privacy section (FR-009, FR-012 of 013); keep `src/input.ts` in step if a description is mirrored there
- [x] T022 [US4] Write `docs/lancio.md` in Italian: ordered console steps of research R11 with the event titles and descriptions of contracts/store-launch.md, environment variables (FR-015a), checks (`REPORT_LAYOUT_DIAGNOSTICS` absent, cleanup schedule active, map variables absent), copy-first rule, the significant-change warning, and the post-publication checks

---

## Phase 6: User Story 5 – Mappa solo con licenza (Priority: P2)

- [x] T023 [P] [US5] Write `docs/geoapify-richiesta.md`: the English request of FR-020 ready for Marco to send, and where to record the answer (O11)

---

## Phase 7: User Story 3 – Voci attese della verifica (Priority: P1, preparazione)

- [x] T024 [P] [US3] Write `docs/verifica-addebito.md` with the expected items of the three test runs per account (data-model.md BillingCheck, FR-010, FR-011a) and empty "observed" columns, plus the steps of research R9

---

## Phase 8: Run prima della pubblicazione (con l'ok di Marco)

- [x] T030 [US2] Ask Marco's ok (about 0.10 $), then run one search of 20 places with a 0.30 $ limit through `scripts/real-runs.ts` (add a `--max-charge` option if missing); record whether the scraper run accepted the limit below its 0.50 $ minimum and its real cost in `docs/run-reali-010.md`. If it was refused, implement the "minimum 0.50 $" branch of research R3 with its tests (`src/output/budget.ts`, `test/output/budget.test.ts`) and update README and `docs/prezzi.md`
- [ ] T031 [US4] Ask Marco to follow `docs/lancio.md` on a private copy of the actor (monetization visible without publishing); fix the steps he reports
- [x] T032 [US4] Ask Marco's ok (about 0.01 $), then `scripts/publish-examples.ts`: two dataset-mode runs on the fixtures (one Italian, one English question), report HTML and top-of-page PNG screenshots (Chromium) saved in the named store `gmaps-report-examples`; verify the links open in a private window and replace the README placeholders

---

## Phase 9: Polish e chiusura

- [x] T033 [P] Update `docs/requisiti.md`: M1–M4, L1 (slug and title fixed), O11 (request prepared), T4 (expected items written, check after publication)
- [x] T034 [P] Update `docs/stato-progetto.md` (row 010, decisions on prices and spending limit)
- [ ] T035 Run `npm run check` and `npx tsx scripts/pricing/build-tables.ts --check`; open the PR to `main` with README, `docs/prezzi.md` and `docs/lancio.md` attached as previews in the thread; merge only with Marco's ok

---

## Phase 10: Dopo l'unione, guidati da Marco

- [ ] T040 [US4] Ask Marco's explicit ok to publish; he follows `docs/lancio.md` on the real actor; check the Store page against contracts/store-launch.md
- [ ] T041 [US3] Ask Marco's ok (under 0.50 $ on the test account); he runs the three test runs from a second Apify account; fill `docs/verifica-addebito.md` and read the anonymous records (`scripts/telemetry-report.ts`); if anything differs, stop promotion and recompute prices (FR-013)
- [ ] T042 [US3] Update M3 and T4 in `docs/requisiti.md` with the outcome; small PR with the filled documents
- [ ] T043 [US5] When Geoapify answers: record it in O11; if positive and Marco agrees, `npx tsx scripts/render-preview.ts --real-tiles milano`, then the map variables on the public actor and the README map sentence
- [ ] T044 [US6] Ask Marco's ok (at most 0.25 $); run the scraper's competitor-analysis add-on on 10 competitors and our actor on the same search; write `docs/confronto-compass.md` and the three-line README section

---

## Scostamenti dall'implementazione (2026-12-19)

- **Riserva divisa in due** (T002, T010): invece di un'unica `llmAndStartReserveUsd` da 0,01 $, `scraperStartReserveUsd` 0,005 $ (aggiunta al limite della run dello scraper, per il suo avvio) e `llmReserveUsd` 0,005 $ (per l'LLM). Il totale riservato resta 0,01 $ come nel data-model.
- **Nota nel report** (FR-008): nuovo codice di nota `spending-limit-reduced` con i testi in italiano e inglese e i numeri "richieste → applicate"; vale anche in modalità dataset (prima la riduzione compariva solo nel log e nel riepilogo).
- **Tabelle formattate con Prettier** (T005, T006): lo script e il test passano il file per Prettier, così le tabelle generate restano uguali dopo `prettier --write`.
- **T013**: nessun test nuovo della telemetria: la forma di `limitReduced` e il codice `spending-limit` non cambiano, e i test esistenti della telemetria passano.
- **T020**: i controlli del README e della memoria sono in `test/actor-config.test.ts` invece che in `test/scripts/readme.test.ts`.
- **T030** (fatto il 2026-12-19 con l'ok di Marco): le run del gestore sul proprio actor non sono a eventi, quindi lo scraper è stato lanciato direttamente dal conto di Marco. Con `maxTotalChargeUsd` 0,30 $ la piattaforma rifiuta la partenza (`max-total-charge-usd-below-minimum`, nessun costo); con 0,50 $ la run parte, il limite risulta impostato e la spesa è 0,0802 $ (20 `place-scraped` + 4 `apify-actor-start` a 4 GB). Applicato il ramo "minimo 0,50 $" di R3: la quota dello scraper non scende mai sotto il suo `minimalMaxTotalChargeUsd` (letto dal listino, riserva 0,50 $), quindi il limite minimo per una ricerca nuova è circa 0,57 $. Dettagli in `docs/run-reali-010.md`.

- **T032** (fatto il 2026-12-19 con l'ok di Marco, circa 0,002 $ di run più l'LLM): store con nome `gmaps-report-examples` sul conto di Marco, leggibile da chiunque abbia il link (`ANYONE_WITH_ID_CAN_READ`); il controllo dei link è stato fatto senza token. Lo script `scripts/publish-examples.ts` prima ricostruisce l'actor privato dal branch. Nel report di Milano resta il difetto noto del titolo "Le prime 5 zone" sopra una tabella di 12 zone (testo dell'LLM, già annotato nella 007).

- **Prezzo di `place-analyzed` alzato** (2026-12-20, decisione di Marco mentre configurava la monetizzazione nella console): 0,002 / 0,002 / 0,0018 / 0,0016 $ (FREE/BRONZE/SILVER/GOLD) invece di 0,001 / 0,001 / 0,0008 / 0,0006 $; `report` invariato. Aggiornati listino, tabelle generate, README, descrizioni dell'input, minimo del limite (0,07 $; con una ricerca nuova circa 0,58 $) e documenti di lancio. Il codice legge i prezzi dalla piattaforma: nessuna modifica alla logica.

## Dependencies & Execution Order

- Phase 1 → Phase 2 → Phase 3 (US2) e Phase 4 (US1) in parallelo.
- Phase 5 (US4) dopo T005 (blocco dei prezzi nel README); T019 dopo T018.
- Phase 6 e 7 in qualsiasi momento dopo la Phase 1.
- Phase 8: T030 dopo la Phase 3; T032 dopo T018; T031 dopo T022.
- Phase 9 dopo la Phase 8. Phase 10 dopo l'unione della PR.

## Parallel Example

```text
T003 (test tabelle)  |  T007 (test prezzo scraper)  |  T009 (test budget)  |  T023 (richiesta Geoapify)  |  T024 (voci attese)
```

## Implementation Strategy

MVP del codice = Phase 1–3 (limite di spesa con lo scraper): da solo rende l'actor sicuro da pubblicare. Poi prezzi e README, le run brevi con l'ok di Marco, la PR. Pubblicazione, verifica dell'addebito, mappa e confronto seguono l'unione e dipendono dalle sue decisioni.
