# Tasks: Scelta dei moduli con Haiku, in due passi

**Input**: documenti in `specs/011-haiku-module-choice/` (spec, plan, research, data-model, contracts/select.md, quickstart)

**Status**: Approvato (2026-12-19); implementato; prova reale fatta (20 su 20, 100% Haiku), SC-004 rispettato dopo aver tolto i limiti numerici dagli schemi (vedi `docs/run-reali-011.md`)

**Tests**: richiesti (spec FR-005, FR-018; costituzione IV). LLM sempre simulato; le prove a pagamento sono solo T036 e T037, con l'ok di Marco.

**Fatto prima dei task**: Fase A del piano (prova degli schemi, FR-006) con l'ok di Marco: i 5 schemi nuovi accettati da Haiku, lo schema unico rifiutato (`docs/run-reali-011.md`). `moduleChoiceJsonSchema` e `moduleParamsJsonSchema` sono già in `src/compose/select/schema.ts` (commit della prova).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Aggiornare `docs/stato-progetto.md`: riga 009 "Fatta, su main (PR 11, PR 12)" e nuova riga 011 "In corso"; in `docs/requisiti.md` A12 rimanda a `specs/011-haiku-module-choice/`

## Phase 2: Foundational (blocca tutte le storie)

- [x] T002 Aggiungere a `COMPOSE_CONFIG` in `src/compose/config.ts` `MAX_LLM_CALLS` 10, `LAYOUT_RESERVE` 2, `SELECT_MAX_OUTPUT` 400, `PARAMS_INPUT_CAP` 4000, `PARAMS_MAX_OUTPUT` 500, `PROVIDER_MAX_OPTIONAL_FIELDS` 24, `PROVIDER_MAX_UNION_FIELDS` 16 (data-model.md, Configurazione)
- [x] T003 [P] Aggiungere il passo `params` a `LlmStep` in `src/compose/llm/types.ts` e il campo facoltativo `module` a `LlmCall` in `src/compose/types.ts` (data-model.md `LlmCall.step`, `LlmCall.module`)
- [x] T004 Estendere `CallBudget` in `src/compose/budget.ts`: `remaining()`, `module` nel `CallSpec` copiato nella chiamata registrata, indice della chiamata riservato all'avvio così che l'ordine registrato resti quello di partenza anche con chiamate in parallelo (research R8)
- [x] T005 [P] Test di `CallBudget` in `test/compose/budget.test.ts`: tetto 10 anche con chiamate in parallelo, `remaining()`, ordine stabile, `module` registrato
- [x] T006 [P] Aggiungere i codici di nota `run-params-invalid` e `run-params-default` a `UserNoteCode` in `src/compose/types.ts`, i messaggi inglesi in `src/compose/notes.ts` e le traduzioni en/it in `NOTE_TEXTS` di `src/render/texts.ts` (data-model.md, Note nuove)

**Checkpoint**: tipi, tetti e budget pronti; `npm run check` verde.

## Phase 3: User Story 1 - La scelta la fa il modello principale (P1) 🎯 MVP

**Goal**: due passi con schemi piccoli, passo 2 in parallelo, un modulo per richiesta.

**Independent Test**: con l'LLM simulato, ogni richiesta `params` porta lo schema e la descrizione di un solo modulo; ogni schema rispetta i limiti del fornitore.

### Tests

- [x] T007 [P] [US1] Nuovo `test/compose/schema.test.ts`: per lo schema del passo 1 e per ogni modulo del catalogo, campi facoltativi (contando gli annidati) ≤ `PROVIDER_MAX_OPTIONAL_FIELDS` e campi con `anyOf` o tipo a lista ≤ `PROVIDER_MAX_UNION_FIELDS`; il passo 1 ha zero campi facoltativi e `module` è un `enum` degli id del catalogo (contracts/select.md, Limiti dello schema). Spostare qui il controllo dei limiti oggi in `test/compose/select.test.ts`
- [x] T008 [P] [US1] Estendere `test/compose/fake-llm.ts` perché risponda per passo (`select`, `params`, `layout`) e, per `params`, per modulo, e registri le richieste ricevute
- [x] T009 [P] [US1] Test dei messaggi in `test/compose/select.test.ts`: il passo 1 contiene il catalogo compatto (nessuna chiave `params`, `tables`, `aggregates`, `metrics`) e la domanda come blocco non fidato; il passo 2 contiene la descrizione del solo modulo, le categorie, la parte da coprire e le altre esecuzioni; entrambi sotto `SELECT_INPUT_CAP` e `PARAMS_INPUT_CAP` con 40 categorie, su Milano e New York, senza riduzione (spec FR-015)
- [x] T010 [P] [US1] Test del flusso in `test/compose/select-flow.test.ts`: domanda a un modulo = 1 chiamata `select` + 1 `params`; domanda a due moduli = 1 + 2, con lo schema giusto per ciascuna; stesso modulo due volte = due richieste e nome automatico `explore2`; zero esecuzioni = nessuna richiesta `params` e report predefinito con le parti non coperte

### Implementation

- [x] T011 [US1] Togliere da `src/compose/select/schema.ts` `selectionJsonSchema` e il `SelectionSchema` unico; aggiungere `ModuleChoiceSchema` (Zod) per la risposta del passo 1 con `part` troncato a `MAX_GENERATED_CHARS` (data-model.md `ModuleChoice.runs`, `ModuleChoice.language`, `ModuleChoice.uncovered`); aggiornare il commento sulla nota della 009. `scripts/schema-probe.ts` tiene lo schema unico di oggi come controllo con una copia locale
- [x] T012 [US1] Scrivere in `src/compose/select/prompt.ts` `choiceMessages(question, description, categories)` (catalogo compatto, regole della scelta senza impostazioni, campo `part`) e `paramsMessages(question, module, categories, part, others)` (regole delle impostazioni: solo il modulo, categorie copiate dalla lista e, per una domanda generica, la categoria generica; ogni numero della domanda espresso con un'impostazione; regola del testo non fidato) (research R2, R4)
- [x] T013 [US1] Dividere `src/compose/select/check.ts` in `checkChoice` (formato, `no-runs`, `too-many-runs`, `unknown-module`, `module-unavailable`) e `checkRunParams` (solo chiavi del modulo, valori vuoti tolti, categorie riscritte, `catalog.check`), più `assembleRuns` per i nomi automatici della seconda esecuzione (research R5; data-model.md `RunParamsRequest`)
- [x] T014 [US1] Riscrivere `chooseRuns` in `src/compose/select/plan.ts`: passo 1, poi le richieste `params` in parallelo con `Promise.all`, ognuna con `moduleParamsJsonSchema`, `PARAMS_INPUT_CAP`, `PARAMS_MAX_OUTPUT` e `module`; assemblaggio delle esecuzioni valide (contracts/select.md)
- [x] T015 [US1] Aggiornare `test/compose/select.test.ts` e `test/compose/compose.test.ts` al nuovo flusso (risposte simulate dei due passi) senza perdere i casi esistenti

**Checkpoint**: US1 funziona con l'LLM simulato; `npm run check` verde.

## Phase 4: User Story 3 - Errori e ripieghi controllati (P1)

**Goal**: correzioni mirate, esecuzioni saltate con nota, riserva per l'impaginazione.

**Independent Test**: con l'LLM simulato si provano tutti i ripieghi della spec.

### Tests

- [x] T016 [P] [US3] In `test/compose/select-flow.test.ts`: errore al passo 1 → una correzione del passo 1 prima di ogni `params`; dopo la correzione ancora errore → report predefinito con le note di oggi
- [x] T017 [P] [US3] In `test/compose/select-flow.test.ts`: due esecuzioni, una con impostazioni non valide → correzione solo di quella, con i soli suoi errori; ancora non valida → salta con nota `run-params-invalid` (o `category-not-found` se la causa è una categoria) e l'altra gira; tutte non valide → report predefinito con `selection-fallback`
- [x] T018 [P] [US3] In `test/compose/select-flow.test.ts`: con il tetto vicino, nessuna richiesta `params` parte se `remaining() <= LAYOUT_RESERVE`; le esecuzioni rimaste girano con le impostazioni predefinite e la nota `run-params-default`; l'impaginazione ha sempre la sua chiamata
- [x] T019 [P] [US3] In `test/compose/select-flow.test.ts`: modello principale che non risponde su una richiesta `params` → risposta della riserva per quella sola richiesta, `primaryError` registrato; errore di entrambi → l'esecuzione salta con nota

### Implementation

- [x] T020 [US3] In `src/compose/select/plan.ts`: correzione del passo 1 (al più una) con `correctionMessages`; correzione per esecuzione (al più una) nel passo 2; esecuzioni saltate con nota; nessuna esecuzione valida → `fallback` con `selection-fallback`; origine `llm-corrected` se almeno una correzione è stata accettata (data-model.md `PlannedRun`; research R5)
- [x] T021 [US3] In `src/compose/select/plan.ts`: controllo della riserva prima di ogni chiamata del passo 2 e impostazioni predefinite con nota `run-params-default` (research R7)
- [x] T022 [US3] Aggiornare `logSelectionRejected` in `src/compose/select/plan.ts` con il passo e l'indice dell'esecuzione, senza testi scritti dal modello

**Checkpoint**: tutti i ripieghi coperti; `npm run check` verde.

## Phase 5: User Story 2 - Scelte buone come oggi (P1)

**Goal**: controllo dei numeri sull'insieme, domande di prova nel nuovo flusso.

**Independent Test**: le 20 domande di prova passano con risposte simulate dei due passi.

### Tests

- [x] T023 [P] [US2] In `test/compose/numbers.test.ts` o `test/compose/select-flow.test.ts`: numero non usato → correzione solo dell'esecuzione il cui `part` contiene il numero; nessun `part` lo contiene → tutte, nei limiti della riserva; accettata solo se i numeri mancanti calano; altrimenti nota `question-number-unused` (research R6)
- [x] T024 [P] [US2] In `test/compose/compose.test.ts`: le 20 domande di `scripts/compose-eval.ts` con risposte simulate dei due passi danno la scelta attesa e le impostazioni stampate nel report come oggi (spec SC-005)

### Implementation

- [x] T025 [US2] Spostare il controllo dei numeri in `src/compose/select/plan.ts` dopo l'assemblaggio, con la tornata di correzione mirata di research R6
- [x] T026 [US2] Aggiornare `scripts/compose-eval.ts` al nuovo flusso (risposte simulate per passo, conteggio delle chiamate per passo e del modello che ha risposto)

**Checkpoint**: domande di prova verdi con LLM simulato.

## Phase 6: User Story 4 - L'operatore vede cosa è successo (P2)

**Goal**: ogni chiamata dice passo e modulo; la prova reale misura la quota di Haiku.

**Independent Test**: con l'LLM simulato, le righe `LLM call` hanno passo, modulo, modello, token e costo.

- [x] T027 [P] [US4] Test in `test/compose/pipeline.test.ts`: una composizione con due esecuzioni registra `select`, due `params` con `module`, `layout`, ognuna con modello, token, costo, durata, esito
- [x] T028 [US4] Verificare che `src/pipeline.ts` registri `module` nelle righe `LLM call` e che il `Composition summary` conti le chiamate per passo (campo aggiunto, compatibile)
- [x] T029 [US4] In `scripts/real-runs.ts`: leggere le righe `LLM call` dal log, aggiungere per ogni run il numero di chiamate `select`/`params` risposte da `PRIMARY_MODEL` e il totale con la quota (SC-001) e il tempo medio della composizione (SC-004) al documento scritto; il documento della 011 è `docs/run-reali-011.md`

## Phase 7: Polish & Cross-Cutting

- [x] T030 [P] Test di pagina in `test/render/browser/` (o `test/render/texts.test.ts`): le note `run-params-invalid` e `run-params-default` in italiano e in inglese, senza testi dell'altra lingua (regola della lingua del report)
- [x] T031 [P] Aggiornare `test/compose/untrusted.test.ts`: domanda ostile in entrambi i passi; `part` troncato e mai nel report né nel riepilogo
- [x] T032 [P] Aggiornare `specs/004-llm-composition/contracts/compose.md` con un rimando a `specs/011-haiku-module-choice/contracts/select.md` e `CLAUDE.md` (sezione Layout, `src/compose/`) con i due passi
- [x] T033 Togliere il codice morto della scelta unica (`paramsJsonSchema` resta solo se usato da `moduleParamsJsonSchema`; `ownSettings` sostituito dal filtro delle chiavi in `checkRunParams`)
- [x] T034 `npm run check` completo verde (typecheck, lint, test node e browser)
- [x] T035 Aggiornare `docs/requisiti.md` (A12 "Fatto (011)") e `docs/stato-progetto.md` (011 "Fatta, PR in revisione")
- [x] T036 Prova reale delle 20 domande (Fase C, a pagamento, circa 0,02 $): **solo con l'ok di Marco**; esito in `docs/run-reali-011.md`, confronto con l'ultimo giro completo per SC-001–SC-005
- [x] T037 (non servita: nessuna scelta sbagliata) Se T036 mostra problemi di scelta legati al prompt (per esempio categorie troppo larghe), una sola tornata di correzione del prompt con nuova prova delle domande sbagliate, **solo con l'ok di Marco**
- [x] T038 Aprire la PR verso `main` con il riepilogo, gli scostamenti in fondo a questo file e l'esito delle prove; mai unire senza l'ok di Marco

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (Phase 3) → US3 (Phase 4) e US2 (Phase 5) → US4 (Phase 6) → Polish.
- US3 e US2 dipendono dal flusso di US1 (`plan.ts`), toccano lo stesso file: si fanno in sequenza, prima US3.
- T036 dipende da T034; T037 da T036; T038 da T035 e, se fatta, T036.

## Parallel Opportunities

- Phase 2: T003, T005, T006 insieme dopo T002.
- US1: T007, T008, T009, T010 insieme (file di test diversi o sezioni nuove), poi T011 → T012 → T013 → T014 → T015.
- US3: T016–T019 insieme, poi T020 → T021 → T022.
- Polish: T030, T031, T032 insieme.

## Implementation Strategy

1. MVP = Phase 1–3: Haiku sceglie in due passi con LLM simulato.
2. Poi ripieghi (US3) e numeri (US2), che rendono il flusso sicuro come quello di oggi.
3. Registrazione (US4) e pulizia; prova reale solo con l'ok di Marco; PR.

## Scostamenti

1. **Note con il nome del modulo tradotto** (correzione chiesta da Marco sulla PR): `run-params-invalid` e `run-params-default` portano il modulo; la pagina lo nomina con il suo titolo nella lingua del report (gli stessi titoli tradotti delle impostazioni stampate e dell'impaginazione di riserva, es. "Esplora i dati"), il riepilogo JSON con il titolo inglese. Testi: "Questa analisi richiesta non si è potuta impostare e non viene mostrata: Esplora i dati".
2. **Ripieghi per motivo**: se tutte le richieste del passo 2 falliscono, la nota segue il motivo come nella scelta in un passo (`input-too-large` se la richiesta supera il tetto anche ridotta, `llm-unavailable` se il modello non risponde, altrimenti `selection-fallback` con le categorie mancanti). Un'esecuzione sola senza risposta salta con `run-params-invalid`.
3. **`checkSelection` resta** come controllo di una risposta intera nella forma di un passo (moduli con impostazioni): usa gli stessi controlli dei due passi e serve ai test dei controlli sulle impostazioni. Il falso LLM dei test traduce una risposta in quella forma nelle due risposte dei passi, così i casi di prova esistenti girano sul nuovo flusso senza riscriverli.
4. **T024**: nessun test a parte con le 20 domande; le domande di prova per modulo (`test/compose/select-flow.test.ts`: leads, density, hours, explore, numeri) girano già sul nuovo flusso con il falso LLM. La verifica sulle 20 domande è la prova reale T036.
5. **T028**: la riga `Composition summary` non conta le chiamate per passo; passo e modulo sono nelle righe `LLM call`, da cui `scripts/real-runs.ts` conta la quota di Haiku. Il tempo della composizione viene da `timingsMs.compose` della riga `Run output saved`.
6. **T030**: coperto dal test generico `test/render/texts.test.ts`, che controlla per ogni codice di nota il testo italiano, quello inglese uguale al messaggio base e l'assenza di cifre.
7. **Prompt del passo 2**: aggiunta la regola "per una parola generica (es. restaurants) preferisci la categoria generica della lista", dopo la prova degli schemi, dove Haiku ha elencato tutte le categorie di ristoranti.
8. **Numeri della tabella di marcia**: in `docs/stato-progetto.md` le specifiche dopo il lancio passano da 011–016 a 012–017, perché il numero 011 è andato a questa spec.
9. **`scripts/real-runs.ts`** scrive ancora `docs/run-reali.md` per un giro completo; l'esito della 011 si copia in `docs/run-reali-011.md`.
10. **Schemi senza limiti numerici** (scelta di Marco dopo T036, "prova a snellire lo schema"): con i limiti la prima richiesta di `explore` impiegava 5–16 s, senza 1,5 s (`docs/run-reali-011.md`, prova dei tempi). `plainNode` tiene solo tipo, valori ammessi e descrizione; i limiti restano nel catalogo e nella descrizione del modulo. `scripts/schema-probe.ts` ha l'opzione `--latency` per ripetere la misura.
