# Tasks: Meno impaginazioni standard

**Input**: documenti in `specs/012-layout-fallback-reduction/` (spec, plan, research, data-model, contracts/layout-repair.md, quickstart)

**Status**: Approvato (2026-12-19)

**Tests**: richiesti dalla spec (FR-017, SC-003, SC-005). LLM sempre simulato, nessuna rete; le prove reali sono task separati che partono solo con l'ok di Marco.

**Ordine di lavoro**: le storie sono tre P1 e una P2, ma la diagnosi (US3) viene prima perché le riparazioni delle espressioni (US1) dipendono dai casi raccolti. Ordine: Fase 1 → Fase 2 → US3 → prova diagnostica (gate) → US2 → US1 → US4 → rifinitura e prova finale.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Aggiornare `docs/stato-progetto.md`, riga 012: "Task approvati, implementazione in corso" (dopo l'ok di Marco ai task)
- [x] T002 [P] Aggiungere `MAX_DROPPED_STATEMENTS = 2` in `src/compose/config.ts` con commento che rimanda a research R7

---

## Phase 2: Foundational (blocca tutte le storie)

- [x] T003 Estendere `src/compose/types.ts`: `LayoutOrigin` con `llm-repaired`, `llm-corrected-repaired`, `llm-partial` (data-model.md LayoutOrigin); tipi `RepairKind` (data-model.md RepairKind) ed `ExpressionKind` (data-model.md ExpressionKind); `LayoutError.kind?` (data-model.md LayoutError.kind)
- [x] T004 Estendere il riepilogo in `src/output/summary.ts` e `.actor/dataset_schema.json`: enum `layout` con i tre valori nuovi e campo facoltativo `layoutRepairs` (data-model.md "Riepilogo v1 (aggiunte)"); `src/render/types.ts` accetta i nuovi esiti
- [x] T005 [P] Test del riepilogo in `test/output/` (file esistente del riepilogo): i nuovi valori passano lo schema, `layoutRepairs` assente quando non ci sono riparazioni, un riepilogo di oggi resta valido
- [x] T006 In `src/compose/layout/validate.ts` assegnare `kind` a ogni errore `forbidden-expression` (operatore, condizione, funzione con nome noto di lang-core altrimenti `function:other`, variabile, indice, numero, campo di qualcosa che non è una Query, riferimento, mutation, valori predefiniti, aggiornamento), senza cambiare i messaggi
- [x] T007 [P] Test in `test/compose/layout-validate.test.ts`: un caso per ogni `ExpressionKind`, e nessun testo del programma nel `kind`

**Checkpoint**: tipi, riepilogo e validatore pronti; `npm run check` verde.

---

## Phase 3: User Story 3 - L'operatore sa perché un'impaginazione viene rifiutata (P1, prima delle altre)

**Goal**: log con il tipo dell'espressione; opzione dell'operatore che salva le risposte rifiutate; corpus dei casi reali.

**Independent Test**: con l'LLM simulato, con l'opzione accesa le risposte rifiutate finiscono in `LAYOUT_REJECTED`, con l'opzione spenta no; il log normale non contiene testo generato.

- [x] T008 [US3] In `src/compose/compose.ts` aggiungere `kinds` alla voce `Layout rejected` (data-model.md "Voce del log `Layout rejected`")
- [x] T009 [US3] Creare `src/compose/diagnostics.ts`: lettura di `REPORT_LAYOUT_DIAGNOSTICS` (solo `on` accende), raccolta delle risposte rifiutate (data-model.md "Risposta rifiutata salvata") e avviso nel log quando è accesa; iniettato nel compositore come le altre dipendenze (logger, store) da `src/pipeline.ts` e `src/main.ts`
- [x] T010 [US3] Salvare `LAYOUT_REJECTED` nello store della run in `src/output/` (accanto a `report.html`), solo se ci sono risposte raccolte e l'opzione è accesa; mai nel dataset
- [x] T011 [P] [US3] Test in `test/compose/compose.test.ts` e `test/compose/pipeline.test.ts`: opzione accesa e spenta, valore diverso da `on`, log senza testo generato (cercando una stringa marcatore scritta dal falso LLM)
- [x] T012 [US3] In `scripts/real-runs.ts` aggiungere `--layout-diagnostics`: imposta la variabile sulla versione dell'actor privato prima della build, scarica `LAYOUT_REJECTED` di ogni run in `test/fixtures/layout-rejected/<n>-<tentativo>.json` con domanda, fixture, lingua e impostazioni effettive dal riepilogo, alla fine toglie la variabile (con nuova build se serve). Contare i nuovi esiti come "senza riserva" e aggiungere la quota `llm` + `llm-repaired` (SC-002)
- [x] T013 [P] [US3] Test delle parti pure dello script in `test/scripts/` (o file esistente dei test di `real-runs`): nome dei file del corpus, conteggio dei nuovi esiti
- [x] T014 [US3] **Prova diagnostica a pagamento, solo con l'ok di Marco** (circa 0,06 $): `NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --layout-diagnostics --confirm-paid-run 1 2 … 20` (solo le 20 domande, senza la ricerca a pagamento). Se escono meno di 8 risposte rifiutate, chiedere a Marco un secondo giro
- [x] T015 [US3] Analizzare il corpus e aggiornare `specs/012-layout-fallback-reduction/research.md` (R2 e R6): costrutti trovati con il loro numero, quali si riparano nel codice e quali vanno solo nel prompt; esito della prova in `docs/run-reali-012.md`

**Checkpoint**: corpus nel repository, elenco definitivo delle riparazioni fissato.

---

## Phase 4: User Story 2 - Il modello sbaglia meno già alla prima risposta (P1)

**Goal**: niente istruzioni in conflitto nel prompt, esempi sbagliato/giusto, correzione con suggerimenti.

**Independent Test**: il prompt generato non contiene le parole vietate; prompt e correzione contengono gli esempi; la richiesta resta sotto `LAYOUT_INPUT_CAP` su entrambe le fixture.

- [x] T016 [US2] In `scripts/build-openui-spec.ts` ripulire il prompt di lang-core (research R1): togliere regole di sintassi 8 e 10–15, righe su aggiornamento e `@Run`, sezioni "Mutation" e "Data Workflow", frase sui dati finti, riferimenti a `Mutation()` e `$binding`; passare il nostro esempio con `toolExamples`. La pulizia fallisce in modo esplicito se una sezione attesa non si trova (aggiornamento della libreria)
- [x] T017 [US2] Rigenerare `src/compose/openui/library.json` con `npx tsx scripts/build-openui-spec.ts`
- [x] T018 [P] [US2] Test in `test/compose/openui-library.test.ts`: assenti `@Count`, `@Each`, `@Filter`, `Mutation`, `$var`, `refreshInterval`, "mock data", "Ternary", "Arithmetic"; presenti le firme di tutti i componenti ammessi
- [x] T019 [US2] Riscrivere `RULES` in `src/compose/layout/prompt.ts` con le coppie SBAGLIATO/GIUSTO di research R5 (titolo con numero, ora nel testo, chiave usata come nome, funzioni e operatori, inizio del programma) più i costrutti trovati in T015; chiavi d'esempio generiche, nessuna cifra fuori dai segnaposto
- [x] T020 [US2] In `src/compose/correction.ts` aggiungere i suggerimenti fissi per codice d'errore e per `ExpressionKind` all'impaginazione (contracts/layout-repair.md "Messaggio di correzione"); mai testo della risposta; la correzione riceve il programma riparato e gli errori rimasti
- [x] T021 [P] [US2] Test in `test/compose/compose.test.ts` e `test/compose/untrusted.test.ts`: suggerimenti presenti per ogni codice, nessun testo della risposta nella correzione (marcatore del falso LLM)
- [x] T022 [P] [US2] Test dei token in `test/compose/performance.test.ts` (o test esistente dei tetti): richiesta d'impaginazione sotto `LAYOUT_INPUT_CAP` con tutti i moduli su Milano e New York; annotare la misura prima/dopo nel commento del test

**Checkpoint**: prompt più corto e coerente; test verdi.

---

## Phase 5: User Story 1 - Una parola sbagliata non butta l'impaginazione (P1)

**Goal**: riparazioni sicure dopo la prima risposta e dopo la correzione, senza chiamate in più.

**Independent Test**: ogni riparazione ha casi a mano e casi del corpus; il programma riparato passa `validateLayout`; il report non ha cifre fuori dai segnaposto.

- [x] T023 [P] [US1] Creare `src/compose/layout/numbers-in-text.ts`: riconoscere i numeri in un testo secondo la lingua del report (separatori, decimali, `%`, ore `22` e `22:00`) e trovare i segnaposto offerti che corrispondono per valore grezzo o per testo formattato con le funzioni di `src/render/format.ts`; restituire la corrispondenza solo se unica
- [x] T024 [P] [US1] Test in `test/compose/numbers-in-text.test.ts`: italiano e inglese, "1.000", "1,000", "4,5", "35%", ore, valore presente in due numeri (nessuna corrispondenza), nome di attività con cifre (nessuna corrispondenza)
- [x] T025 [US1] Aggiungere a `src/compose/layout/fallback.ts` un'uscita dei testi standard per titolo di modulo ed etichetta di colonna, disponibile solo per le lingue con testi standard (oggi `it` ed `en`), senza ripiego sull'inglese per le altre
- [x] T026 [US1] Creare `src/compose/layout/repair.ts` con `repairLayout` (contracts/layout-repair.md; data-model.md RepairResult.program, RepairResult.repairs, RepairResult.changed): `outside-text`, `digits-to-placeholder`, `text-dropped`, `standard-title`, `query-defaults`, `data-key-reference` (se confermata in T015) e le riparazioni fissate in T015; lavora sulle istruzioni di lang-core (`tokenize`, posizioni, `mergeStatements`), mai sul programma intero con espressioni regolari
- [x] T027 [P] [US1] Test in `test/compose/repair.test.ts`: un caso per ogni `RepairKind`, testo obbligatorio senza titolo standard (lingua tedesca: nessuna riparazione), riparazione che crea un nuovo errore (scartata), determinismo, nessun testo dei dati copiato
- [x] T028 [US1] In `src/compose/compose.ts` applicare l'ordine di contracts/layout-repair.md fino a `llm-corrected-repaired`: riparazione dopo la prima risposta (esito `llm-repaired`, nessuna correzione), correzione con programma riparato, riparazione dopo la correzione; voce di log `Layout repaired`; `layoutRepairs` passato al riepilogo
- [x] T029 [P] [US1] Test in `test/compose/compose.test.ts`: prima risposta riparabile (una sola chiamata), correzione riparabile, nessuna chiamata in più in nessun caso, note invariate
- [x] T030 [US1] Creare `test/compose/layout-corpus.test.ts`: per ogni file di `test/fixtures/layout-rejected/` ricostruire lo store dalla fixture e dalle impostazioni salvate, passare la risposta da validatore, riparazione e (dopo US4) ripiego parziale; stampare e verificare la quota che finisce in un'impaginazione dell'LLM (SC-003, almeno 70%)
- [x] T031 [P] [US1] Test di pagina in `test/render/browser/`: un report riparato in italiano e in inglese, senza cifre fuori dai segnaposto e senza testi nell'altra lingua (SC-005)

**Checkpoint**: le cifre nei testi non portano più al report standard nei casi riparabili.

---

## Phase 6: User Story 4 - Ripiego parziale invece del report tutto standard (P2)

**Goal**: con pochi elementi rotti dopo la correzione, toglierli e tenere il resto.

**Independent Test**: programmi con uno o due elementi rotti tengono il resto; ogni run mostra almeno una vista; oltre la soglia o con errori di programma intero si passa allo standard.

- [x] T032 [US4] Aggiungere a `src/compose/layout/fallback.ts` la sezione standard di una sola run con prefisso di identificatori (`fb…`), riusando `buildFallbackLayout`
- [x] T033 [US4] Creare `src/compose/layout/salvage.ts` con `salvageLayout` (contracts/layout-repair.md; data-model.md SalvageResult.program, SalvageResult.droppedStatements, SalvageResult.addedRuns): condizioni di rifiuto, rimozione delle istruzioni e dei riferimenti, sezioni standard per le run senza viste
- [x] T034 [P] [US4] Test in `test/compose/salvage.test.ts`: uno e due elementi tolti, tre (rifiutato), errore su `root`, `truncated`, run rimasta senza viste (sezione standard aggiunta), identificatori senza conflitti, risultato valido
- [x] T035 [US4] In `src/compose/compose.ts` completare l'ordine con `salvageLayout` dopo la riparazione della seconda risposta (esito `llm-partial`, nessuna nota all'utente, voce di log `Layout salvaged`, `droppedStatements` nel riepilogo)
- [x] T036 [P] [US4] Test in `test/compose/compose.test.ts` e un test di pagina in `test/render/browser/` per un report parziale in italiano

**Checkpoint**: tutte le storie funzionano con l'LLM simulato.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T037 [P] Aggiornare `scripts/render-preview.ts` con un caso riparato e uno parziale, e `scripts/compose-eval.ts` con i nuovi esiti
- [x] T038 [P] Aggiornare `CLAUDE.md` (variabile `REPORT_LAYOUT_DIAGNOSTICS`, opzione `--layout-diagnostics`) e la checklist di lancio della spec 010 in `specs/010-monetization-launch/spec.md` se presente su `main`, altrimenti una riga in `docs/stato-progetto.md` "In sospeso": controllare che la variabile non sia impostata prima della pubblicazione
- [x] T039 `npm run check` completo verde; `npm run build`
- [x] T039a Controllo della lingua dei testi (FR-016a): `src/compose/layout/text-language.ts` (lessici it/en, parole in comune escluse), errore `wrong-language` in `validate.ts` con la lingua del report, riparazione in `repair.ts`, motivi delle parti non coperte e lingua del report (italiano o inglese, inglese per le altre) in `select/plan.ts`, regola 4 del prompt e suggerimento di correzione; prove in `test/compose/text-language.test.ts`, `repair.test.ts`, `layout-corpus.test.ts` (06-1), `no-question.test.ts`, `compose.test.ts`
- [x] T040 **Prova reale finale a pagamento, solo con l'ok di Marco** (circa 0,06 $): `real-runs.ts --confirm-paid-run 1 2 … 20`; esito in `docs/run-reali-012.md` con SC-001, SC-002, SC-004
- [x] T041 Aggiornare `docs/stato-progetto.md` (riga 012 "PR in revisione", decisioni della 012) e `docs/requisiti.md` (A13); scarti dal piano in fondo a questo file; PR verso `main` con assegnatario e revisione chiesta a Marco

---

## Dependencies & Execution Order

- **Fase 1–2** prima di tutto.
- **US3** (T008–T015) dopo la Fase 2. T014 è un gate: si ferma finché Marco non dà l'ok; intanto si può lavorare su US2 (T016–T018, T022) e sulle parti di US1 che non dipendono dal corpus (T023–T025).
- **US2** dopo la Fase 2; T019 e T020 completano gli esempi dopo T015.
- **US1** dopo la Fase 2; T026 completa le riparazioni dopo T015; T030 dopo T014.
- **US4** dopo US1 (T028 prepara l'ordine nel compositore).
- **Fase 7** alla fine; T040 è un gate a pagamento.

## Parallel Example

```text
# Dopo la Fase 2, mentre T014 aspetta l'ok di Marco:
T016–T018 (prompt di lang-core) · T023–T024 (numeri nei testi) · T025 (testi standard)
```

## Implementation Strategy

1. Fase 1–2, poi US3 fino a T013 (senza costi).
2. Chiedere l'ok per T014; nel frattempo US2 e la base di US1.
3. Con il corpus: T015, completare US2 e US1, poi US4.
4. Rifinitura, ok per T040, PR.

MVP: US3 + US1 (le cifre nei testi sono la prima causa dei report standard); US2 e US4 completano.

## Scarti dal piano

1. `.actor/dataset_schema.json` non elenca i valori di `layout`: non è stato toccato; i tre nuovi valori (`llm-repaired`, `llm-corrected-repaired`, `llm-partial`) e `layoutRepairs` sono in `src/output/summary.ts` e nei suoi test.
2. Invece di un tokenizzatore (`tokenize`) le riparazioni usano una vista del testo del programma (`src/compose/layout/program-text.ts`: stringhe, chiamate, istruzioni), più semplice e sufficiente per modifiche puntuali.
3. Nuovo tipo di riparazione `inline-query` (Query scritta dentro un componente, spostata in un'istruzione a sé), emerso dal corpus.
4. Una riparazione che lascia il report senza dati (tutti gli elementi tolti) conta come rifiuto; la correzione riceve il programma riparato solo se ha meno errori dell'originale.
5. Il ripiego parziale rifiuta quando non resta nessuna vista scritta dall'LLM (sarebbe un report standard senza la nota).
6. Numeri ambigui (lo stesso valore in due segnaposto) non vengono mai sostituiti: il testo segue la regola dei testi con cifre.
7. FR-016a aggiunto durante l'implementazione su richiesta di Marco: controllo della lingua dei testi (errore `wrong-language`, riparazione senza traduzione) e lingue del report limitate a italiano e inglese, inglese per tutte le altre.
8. `CLAUDE.md` e la nota di lancio in `docs/stato-progetto.md` "In sospeso" (la spec 010 non è ancora su `main`).
