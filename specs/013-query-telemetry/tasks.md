# Tasks: Registrazione anonima delle domande e degli esiti

**Input**: documenti in `specs/013-query-telemetry/` (spec, plan, research, data-model, contracts/telemetry.md, quickstart)

**Status**: Approvato (2026-12-19); implementato; prova reale fatta (`docs/run-reali-013.md`)

**Tests**: richiesti (spec SC-002–SC-004, costituzione IV). Nessun test usa la rete; il sink è sempre simulato. Le uniche azioni su Apify sono T034–T036: la configurazione e la prova a pagamento (circa 0,05 $), solo con l'ok di Marco.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 `docs/requisiti.md`: L3 rimanda a `specs/013-query-telemetry/`. `docs/stato-progetto.md` riga 013 "In corso": solo dopo il merge della 012 (che rinumera le righe), altrimenti alla fine prima della PR
- [x] T002 [P] Creare `src/telemetry/index.ts` e la cartella `test/telemetry/`

## Phase 2: Foundational (blocca tutte le storie)

- [x] T003 [P] `src/telemetry/config.ts`: `TELEMETRY_ENV` e `readTelemetryConfig(env)`, che restituisce la configurazione solo con `REPORT_TELEMETRY=on` e il token presente; accesa senza token = spenta con un problema da mettere nel log senza segreti (contracts/telemetry.md; data-model.md `TelemetryConfig`)
- [x] T004 [P] Test di `readTelemetryConfig` in `test/telemetry/config.test.ts`: spenta senza variabili, accesa, accesa senza token, prefisso predefinito e personalizzato, utente dell'operatore facoltativo
- [x] T005 [P] `src/telemetry/redact.ts`: `redact(text, max = 500)` e `redactDeep(value)` (research R8)
- [x] T006 [P] Test di `redact` in `test/telemetry/redact.test.ts`: almeno 20 domande in italiano e in inglese con email, telefoni italiani e internazionali (con spazi, punti, trattini, `+39`), link con parametri, `www.`, caratteri di controllo; anni, CAP e "1.000 recensioni" restano intatti; taglio a 500; `redactDeep` su oggetti e liste annidati (SC-003)
- [x] T007 `src/telemetry/record.ts`: `TelemetryRecordSchema` (strictObject, formatVersion 1, campi di data-model.md), `datasetName(prefix, date)` in UTC, tetto di 16 KB con taglio di `modules[].params` e `llm.calls` e `truncated: true`
- [x] T008 [P] Test in `test/telemetry/record.test.ts`: `datasetName` a cavallo di mese e d'anno in UTC; un record troppo grande viene tagliato e resta valido; un campo in più fa fallire lo schema

**Checkpoint**: config, oscuramento e schema pronti; `npm run check` verde.

## Phase 3: User Story 1 + 2 - Domande ed esiti nel record (P1) 🎯 MVP

**Goal**: ogni uscita della pipeline produce un record con i dati raccolti fino a lì.

**Independent Test**: con le dipendenze simulate, una run riuscita e ogni fallimento producono il record atteso.

### Tests

- [x] T009 [P] [US2] `test/telemetry/pipeline.test.ts`: una run per ogni riga della tabella "Esito e codice" di data-model.md (input non valido, limite di spesa, nessun risultato, dataset non trovato, scraper fallito, dati respinti, salvataggio fallito, eccezione imprevista in composizione e in rendering), con esito, fase e codice attesi (SC-002)
- [x] T010 [P] [US1] Nello stesso file: run riuscita su Milano con domanda e ricerca → domanda, lingua, sorgente oscurata, attività, moduli con impostazioni, parti non coperte, impaginazione, note, chiamate LLM con totale, eventi addebitati, tempi; run in modalità dataset senza domanda → `question: null`, `source: { mode: 'dataset' }`
- [x] T011 [P] [US2] Nello stesso file: impaginazione scartata due volte → `layout: 'fallback'` e `layoutRejections` con i codici dei due tentativi; impaginazione corretta → `llm-corrected` con i codici del primo
- [x] T012 [P] [US1] `test/telemetry/forbidden.test.ts`: su run riuscite di Milano e New York e su un fallimento, il JSON del record non contiene ID di run e di dataset, URL del report e del dettaglio, nessun nome, indirizzo, telefono o sito delle attività delle fixture, nessun testo generato dall'LLM simulato (dettagli delle note, motivi delle parti non coperte, testi dell'impaginazione), nessun messaggio di errore, nessun token (FR-004, SC-003)

### Implementation

- [x] T013 [US1] `src/compose/types.ts` e `src/compose/select/plan.ts`: `Composition.uncoveredParts: string[]` con il solo testo citato (`part`), mai il motivo
- [x] T014 [US2] `src/compose/types.ts` e `src/compose/compose.ts`: `Composition.layoutRejections: { attempt, codes }[]`, riempito dove oggi si scrive "Layout rejected" nel log (cambio minimo per non pestare la 012)
- [x] T015 [US2] `src/pipeline.ts`: `code` negli esiti falliti di `runPipeline` e `runActor` (`input-invalid`, `spending-limit`, motivi di acquisizione e di validazione, `deliver-failed`); i messaggi all'utente non cambiano; aggiornare i test esistenti che confrontano gli esiti
- [x] T016 [US2] `src/telemetry/trace.ts`: `createRunTrace(startedAt)` con `enter(stage)`, `fail(code)` e i campi raccolti (data-model.md `RunTrace`)
- [x] T017 [US2] `src/pipeline.ts`: `ActorDeps.trace?` e `PipelineDeps.trace?`; `trace.enter(...)` all'inizio di ogni fase e salvataggio di input, limite, provenienza, qualità, composizione, report, addebiti e tempi
- [x] T018 [US1] `src/telemetry/record.ts`: `buildTelemetryRecord(trace, { env, operatorUserId, now, error })`, funzione pura: esito dalla tabella, `errorName` solo per `unexpected-error`, oscuramento di domanda, termini, località e stringhe delle impostazioni, `operatorRun` da `APIFY_USER_ID`, `actorVersion` da `ACTOR_BUILD_NUMBER`; validazione con lo schema

**Checkpoint**: T009–T012 verdi; nessun cambio negli output esistenti (test di output e di pagina invariati).

## Phase 4: User Story 3 - Scrittura sicura e avviso (P1)

**Goal**: la scrittura non cambia mai la run; il cliente sa cosa viene registrato.

**Independent Test**: sink che fallisce o resta appeso: report, riepilogo, dettaglio e addebiti identici; README e schema con l'avviso.

### Tests

- [x] T019 [P] [US3] `test/telemetry/sink.test.ts`: `sendTelemetry` con sink che lancia, che resta appeso (timer finti, chiude a 5 s), record non valido → mai un'eccezione, un solo avviso senza token né contenuto del record; sink assente → nessuna chiamata
- [x] T020 [P] [US3] `test/telemetry/sink.test.ts`: `createApifyTelemetrySink` con un client finto: `getOrCreate(datasetName)` poi `pushItems(record)`, client creato con il token di telemetria, `maxRetries: 1` e timeout brevi (research R6)
- [x] T021 [P] [US3] Test in `test/telemetry/pipeline.test.ts`: la stessa run con sink funzionante, che fallisce e assente dà gli stessi output salvati e gli stessi addebiti (SC-004)
- [x] T022 [P] [US3] Test in `test/input.test.ts`: la descrizione di `question` in `.actor/input_schema.json` e in `src/input.ts` contiene la frase sull'avviso; README con la sezione `## Privacy` che nomina i 6 mesi

### Implementation

- [x] T023 [US3] `src/telemetry/sink.ts`: `createApifyTelemetrySink(config)` e `sendTelemetry(sink, buildRecord, logger, timeoutMs = 5000)`
- [x] T024 [US3] `src/main.ts`: `readTelemetryConfig`, avviso se accesa senza token, `createRunTrace`, `trace` nelle dipendenze, errore catturato, `finally` con `sendTelemetry` prima di `Actor.exit` (contracts/telemetry.md, `main.ts`); aggiornare il commento d'intestazione con la fase 9
- [x] T025 [P] [US3] README: sezione `## Privacy` (inglese) come in contracts/telemetry.md; `.actor/input_schema.json` e `src/input.ts`: frase in fondo alla descrizione di `question`

**Checkpoint**: storie 1–3 complete con sink simulato; `npm run check` verde.

## Phase 5: Cancellazione automatica (FR-011)

- [x] T026 [P] `actors/telemetry-cleanup/src/select.js`: `selectExpired(names, prefix, now, keepMonths = 6)` pura, con JSDoc
- [x] T027 [P] `test/telemetry/cleanup.test.ts`: con `now` a gennaio cancella luglio dell'anno prima e precedenti e tiene agosto–gennaio; nomi con altro prefisso o formato sbagliato ignorati; `keepMonths` personalizzato
- [x] T028 `actors/telemetry-cleanup/`: `.actor/actor.json` (privato, nome `gmaps-report-telemetry-cleanup`, input facoltativo `prefix`, `keepMonths`), `Dockerfile` (`apify/actor-node:22`), `package.json` (solo `apify`), `src/main.js` (elenco paginato dei dataset con nome, cancellazione, log dei nomi, run fallita se una cancellazione fallisce); esclusa da lint e build del progetto principale se serve

## Phase 6: User Story 4 - Lettura dei numeri (P2)

- [x] T029 [P] [US4] `test/fixtures/telemetry-records.json`: almeno 30 record finti validi su 3 mesi, con riuscite, rifiuti, errori, impaginazioni standard, run dell'operatore, due lingue
- [x] T030 [P] [US4] `test/scripts/telemetry-report.test.ts`: con `--file` e un periodo, esportazione con tutti i record del periodo e riepilogo con i conteggi attesi; run dell'operatore escluse dai numeri e marcate nell'esportazione; domande in blocchi di codice
- [x] T031 [US4] `scripts/telemetry-report.ts`: `--from`, `--to`, `--file`, `--delete-expired` (con elenco e conferma, stessa `selectExpired`); lettura dei dataset del periodo con `APIFY_TOKEN`; scrittura in `out/telemetry/<da>_<a>/` (contracts/telemetry.md)

## Phase 7: Documenti e chiusura

- [x] T032 [P] `CLAUDE.md`: comando `telemetry-report`, variabili `REPORT_TELEMETRY*`, cartella `actors/telemetry-cleanup/`, regola "il record non contiene identificativi né dati delle attività"
- [x] T033 `npm run check` verde; `docs/requisiti.md` L3 "Fatto (013)" dopo la prova reale; `docs/stato-progetto.md` (vedi T001)

## Phase 8: Configurazione e prova reale (con Marco)

- [x] T034 **Marco** crea il token con permessi limitati (solo Create sui dataset) e me lo comunica in modo sicuro, oppure lo inserisce lui come variabile segreta `REPORT_TELEMETRY_TOKEN` dell'actor privato (quickstart, passo 1–2). Io imposto `REPORT_TELEMETRY=on` e `REPORT_TELEMETRY_OPERATOR_USER_ID` via API
- [x] T035 Pubblicare `actors/telemetry-cleanup` (privato) e creare la pianificazione mensile `0 3 1 * *` Europe/Rome; un avvio a mano che finisce verde senza cancellare niente
- [x] T036 Prova reale a pagamento (circa 0,05 $, solo con l'ok di Marco): poche domande di `real-runs.ts` più un dataset incompatibile; verifica di un record per run, `operatorRun: true`, esiti e codici giusti, `getOrCreate` del token limitato su un dataset già esistente (rischio del plan); risultati in `docs/run-reali-013.md`

## Dipendenze

- Phase 2 prima di tutto. Phase 3 prima di Phase 4 (il sink scrive il record). Phase 5 e Phase 6 indipendenti da 3–4 (solo schema e `selectExpired`). Phase 8 dopo il codice e con l'ok di Marco.
- Dentro ogni fase i test `[P]` si scrivono prima dell'implementazione.
- Dopo l'implementazione: PR verso `main` con i documenti in anteprima; merge solo con l'ok di Marco.
