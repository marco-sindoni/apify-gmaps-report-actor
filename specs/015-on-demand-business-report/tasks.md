# Tasks: Report sull'andamento dell'actor a richiesta

**Input**: documenti in `specs/015-on-demand-business-report/` (spec, plan, research, data-model, contracts/business-report.md, quickstart)

**Status**: Approvato (2026-12-20); implementato tranne T019–T021 (export di Insights, in attesa di un file di esempio di Marco); prova reale fatta il 2026-12-20

**Tests**: richiesti (spec SC-003, SC-004 e SC-006, costituzione IV). Nessun test usa la rete: il client Apify è sempre simulato. Le uniche letture vere su Apify sono quelle di T030 (gratuite, sotto 0,001 $).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Esportare da `scripts/telemetry-report.ts` le funzioni da riusare (`readFromApify`, `recordsOfPeriod`, `monthsBetween`, `count`) senza cambiarne il comportamento; i test esistenti in `test/scripts/telemetry-report.test.ts` restano verdi
- [x] T002 [P] Creare `scripts/business-report/` e `test/scripts/business-report/`; aggiungere `test/scripts/browser/**/*.test.ts` al progetto `browser` ed escluderlo dal progetto `node` in `vitest.config.ts`
- [x] T003 [P] Fixture `test/fixtures/business-report/actor.json`, `usage.json` e `limits.json` ricavate dalle risposte reali del 2026-12-20, togliendo ID, email e nomi utente; un `actor-with-run-stats.json` con `publicActorRunStats30Days` per il caso futuro

## Phase 2: Foundational (blocca tutte le storie)

- [x] T004 [P] `scripts/business-report/args.ts`: `parseReportArgs(argv, now)` per data-model.md `ReportArgs.from`, `ReportArgs.to`, `ReportArgs.insightsFile`, `ReportArgs.telemetryFile`, `ReportArgs.excludeDays` (giorni singoli e intervalli `a..b`, fuori periodo = errore), `ReportArgs.outDir`
- [x] T005 [P] Test in `test/scripts/business-report/args.test.ts`: default mese corrente, `--to` prima di `--from`, giorni esclusi singoli, intervalli e fuori periodo, cartella di uscita predefinita
- [x] T006 `scripts/business-report/sources.ts`: schemi Zod per data-model.md `ActorSnapshot.stats` (con `publicActorRunStats30Days` facoltativo), `ActorSnapshot.pricing` (voce PAY_PER_EVENT attiva, prezzi per fascia, `apifyMarginPercentage`) e `AccountUsage` (ciclo, totale dopo sconto, servizi, `maxMonthlyUsageUsd`); `loadSources(client, args)` che legge actor, consumi, limiti e telemetria del periodo e del periodo precedente (con `readFromApify`; con `--file` niente telemetria online); errore chiaro se manca il token o l'actor non si legge (contracts/business-report.md, codice d'uscita 2)
- [x] T007 [P] Test in `test/scripts/business-report/sources.test.ts` con client simulato e le fixture di T003: parsing corretto, campi sconosciuti ignorati, mese di telemetria assente non è un errore, token rifiutato → errore

**Checkpoint**: dati di partenza letti e validati; `npm run check` verde.

## Phase 3: User Story 1 - Report a richiesta leggibile sul telefono (P1) 🎯 MVP

**Goal**: dal comando escono `report.html` e `riepilogo.md` con tutte le sezioni di FR-004 (ricavi con la sola stima, che arriva in US2: qui la sezione mostra "in arrivo" finché T017 non è fatto).

**Independent Test**: con fixture e record finti, la pagina ha tutte le sezioni, ognuna con la fonte; in Chromium a 390 × 844 non scorre in orizzontale e i numeri chiave stanno nella prima schermata.

- [x] T008 [US1] `scripts/business-report/metrics.ts`: `buildReportData(sources, args)` per data-model.md `ReportData` (sezioni `headline`, `store`, `runs`, `costs`, `questions`, `meta`) e le Regole (run del cliente, quota riuscite senza divisione per zero, ultime 200 domande con totale); giorni esclusi e run dell'operatore contati a parte (FR-008, FR-010)
- [x] T009 [P] [US1] Test in `test/scripts/business-report/metrics.test.ts` su `test/fixtures/telemetry-records.json` e record costruiti: conteggi di esiti, motivi, moduli, lingue, impaginazione, attività medie e costo LLM medio e massimo calcolati a mano; periodo senza run dei clienti; giorni esclusi
- [x] T010 [US1] `scripts/business-report/html.ts`: `renderReportHtml(data)`, documento autonomo come da contracts/business-report.md (nessuno script, CSS in `<style>`, `lang="it"`, viewport, tema scuro con `prefers-color-scheme`, tabelle in contenitori con scorrimento proprio, barre in CSS, numeri `it-IT`), sezioni nell'ordine di FR-004 con la riga "Fonte", escape di ogni stringa, note sui limiti dei dati
- [x] T011 [P] [US1] `scripts/business-report/markdown.ts`: `renderReportMarkdown(data)` con titolo, 4–6 righe di numeri chiave e le note principali (contracts/business-report.md)
- [x] T012 [P] [US1] Test in `test/scripts/business-report/html.test.ts`: tutte le sezioni presenti in ordine con la fonte; nessun `<script>` né URL esterni; sotto 300 KB con 2.000 record; nessun dato vietato (FR-012: token finto, ID di run e dataset nei dati di prova non compaiono)
- [x] T013 [P] [US1] Test in `test/scripts/business-report/markdown.test.ts`: righe attese su un caso con run e uno senza
- [x] T014 [US1] `scripts/business-report.ts`: CLI che unisce argomenti, `loadSources`, `buildReportData`, i due render e la scrittura dei file; stampa i percorsi; codici d'uscita 0/1/2 (contracts/business-report.md)
- [x] T015 [US1] Test browser in `test/scripts/browser/business-report.test.ts`: pagina generata dalle fixture, viewport 390 × 844, `scrollWidth <= clientWidth`, i numeri chiave sono visibili senza scorrere (SC-003)

**Checkpoint**: report completo tranne i ricavi; MVP utilizzabile.

## Phase 4: User Story 2 - Ricavi stimati ed esatti (P1)

**Goal**: sezione ricavi con la stima sempre presente e i valori esatti dall'export di Insights.

**Independent Test**: l'esempio della spec (3 report, 139 attività) dà 0,3124–0,428 $ lordi e 0,2499–0,3424 $ per Marco; con l'export di esempio compaiono i valori esatti.

- [x] T016 [P] [US2] `scripts/business-report/revenue.ts`: `estimateRevenue(records, pricing)` per data-model.md `RevenueEstimate` (eventi da `charged` delle run dei clienti, fascia più economica e più cara, quota = 1 − `apifyMarginPercentage`, nessun arrotondamento nei valori); eventi senza prezzo contati e segnalati in nota
- [x] T017 [US2] Collegare la stima a `buildReportData` (`revenue`, ricavo nei numeri chiave) e alla pagina e al riepilogo, sempre etichettata come stima con i limiti di research R3
- [x] T018 [P] [US2] Test in `test/scripts/business-report/revenue.test.ts`: esempio della spec, nessun evento, evento sconosciuto, margine diverso da 0,2
- [ ] T019 [US2] **Bloccato finché Marco non fornisce un export** da Development > Insights > Analytics: salvarlo senza dati personali in `test/fixtures/business-report/insights-export.json`; `scripts/business-report/insights.ts`: `parseInsightsExport(json, period)` con schema Zod ricavato dal file per data-model.md `InsightsFigures` (compreso `InsightsFigures.periodMatches`)
- [ ] T020 [US2] Collegare l'export (`--insights`) a `buildReportData` e alla pagina: valori esatti al posto della stima, stima come confronto; export di altro periodo o non riconosciuto → stima e nota con il motivo (FR-007)
- [ ] T021 [P] [US2] Test in `test/scripts/business-report/insights.test.ts`: file di esempio riconosciuto, periodo diverso, formato sconosciuto, JSON non valido

**Checkpoint**: ricavi stimati sempre; esatti quando c'è l'export (T019–T021 dopo il file di Marco).

## Phase 5: User Story 3 - Cosa funziona e cosa chiedono i clienti (P2)

**Goal**: le tabelle della telemetria nella pagina coincidono con il riepilogo markdown della 013 e il testo ostile resta testo.

- [x] T022 [P] [US3] Test in `test/scripts/business-report/parity.test.ts`: sugli stessi record, esiti, motivi, moduli, lingue e impaginazione della pagina coincidono con quelli di `summaryMarkdown` della 013
- [x] T023 [P] [US3] Test in `test/scripts/business-report/html.test.ts`: una domanda con `<script>`, `<img onerror>`, `"` e istruzioni compare come testo e non aggiunge elementi alla pagina (SC-006); il numero di run dell'operatore escluse è indicato

## Phase 6: User Story 4 - Confronto con il periodo precedente (P3)

- [x] T024 [US4] In `metrics.ts`: variazioni di run dei clienti, quota riuscite e ricavo stimato rispetto al periodo precedente della stessa durata (data-model.md, Regole); senza record precedenti, `null` e "nessun confronto" nella pagina
- [x] T025 [P] [US4] Test in `test/scripts/business-report/metrics.test.ts`: novembre contro dicembre calcolato a mano; periodo di due mesi contro i due precedenti; nessun periodo precedente

## Phase 7: Polish e documenti

- [x] T026 [P] `docs/sviluppo.md`: sezione "Report sull'andamento a richiesta" con il comando, l'export di Insights, il costo (research R2) e la procedura per i thread (eseguire dal cloud, pubblicare `report.html` come artifact privato, rispondere con link e riepilogo)
- [x] T027 [P] `CLAUDE.md`: riga del comando nella sezione Commands
- [x] T028 [P] `docs/requisiti.md`: nuovo requisito L6 "Report sull'andamento a richiesta" che rimanda a `specs/015-on-demand-business-report/`
- [x] T029 [P] `docs/stato-progetto.md`: riga 015 e numeri delle spec dopo il lancio spostati di uno (`quality` diventa 016, e così via)
- [x] T030 Prova reale dal cloud (gratuita, solo letture): `NODE_USE_ENV_PROXY=1 npx tsx scripts/business-report.ts --from 2026-12 --exclude-days 2026-12-20`; controllare la pagina sul viewport da telefono e pubblicarla come artifact privato per Marco
- [ ] T031 `npm run check` verde, commit, PR verso `main` con i file allegati in chat; merge solo con l'ok di Marco

## Dependencies & Execution Order

- Setup (T001–T003) → Foundational (T004–T007) → US1 (T008–T015).
- US2: T016 e T018 dopo T006; T017 dopo T008 e T010; T019 aspetta il file di Marco, T020 dopo T019 e T017, T021 dopo T019.
- US3 dopo T010. US4 dopo T008 (e T017 per il ricavo).
- T030 dopo US1 e T017; T031 alla fine. Se l'export di Insights non arriva, la PR esce con T019–T021 aperti e segnati come in attesa, previa conferma di Marco.

## Parallel Example

```text
Dopo T006: T008 (metrics), T016 (revenue) e T011 (markdown, su ReportData finto) in parallelo, con i loro test T009, T018, T013.
```

## Implementation Strategy

1. MVP = US1 + stima dei ricavi (T001–T018): Marco può già chiedere il report in chat.
2. Poi US3 e US4 (solo test e confronto).
3. L'export di Insights (T019–T021) appena Marco scarica un file di esempio.

## Aggiunta del 2026-12-27: più actor (FR-014)

Richiesta di Marco del 2026-12-27 ("modifichiamo il report per includere anche Meta Ads").

- [x] T032 `scripts/business-report/sources.ts`: elenco `ACTORS` (chiave, ID, titolo, prefisso della telemetria, unità analizzata), lettura di ogni actor e della sua telemetria; record letti con uno schema largo comune (`UsageRecord`: `places` o `ads` come unità analizzata); prezzo attivo = l'ultimo già iniziato
- [x] T033 `scripts/business-report/args.ts`: `--actor gmaps|meta-ads`; `--file` solo insieme a `--actor`
- [x] T034 `metrics.ts`, `html.ts`, `markdown.ts`: totali di tutti gli actor in alto, poi una parte per actor con i suoi numeri chiave; consumi dell'account una volta
- [x] T035 Test: fixture reali di Meta Ads (`test/fixtures/business-report/meta-actor.json`, `meta-telemetry.json`), somma dei totali, confronto, `--actor`, sezioni della pagina; `npm run check` verde
- [x] T036 `docs/sviluppo.md`, CLAUDE.md, contratto; report vero su dicembre 2026 con i due actor

