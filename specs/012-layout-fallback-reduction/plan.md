# Implementation Plan: Meno impaginazioni standard

**Branch**: `claude/project-thread-f8tqa1` (cartella `specs/012-layout-fallback-reduction`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: Approvato (2026-12-19)

## Summary

Tre interventi sul passo d'impaginazione della composizione, senza chiamate in più all'LLM:

1. **Capire** (Fase A): il log dei rifiuti dice il tipo di ogni espressione vietata; un'opzione dell'operatore (`REPORT_LAYOUT_DIAGNOSTICS=on`, mai nell'input) salva le risposte rifiutate nello store della run; una prova a pagamento sulle fixture (circa 0,06 $, solo con l'ok di Marco) raccoglie i casi reali, che diventano casi di test.
2. **Prevenire** (Fase B): il prompt generico di OpenUI, che oggi insegna operatori, `@Count`, `@Each`, `Mutation` e dati finti in contrasto con le nostre regole (research R1), viene ripulito alla generazione; le nostre regole hanno coppie sbagliato/giusto; la correzione dà un suggerimento fisso per ogni tipo di errore.
3. **Riparare** (Fase C): `repairLayout` sistema i casi sicuri (numero → segnaposto se corrisponde a un solo numero offerto, testo con cifre tolto o titolo standard tradotto, testo fuori dal programma, valori predefiniti delle Query, chiave dei dati usata come nome) sia dopo la prima risposta sia dopo la correzione; `salvageLayout` toglie al più 2 istruzioni rotte dopo la correzione e, se una run resta senza viste, aggiunge la sua sezione standard. L'impaginazione standard resta l'ultimo ripiego.

Il prompt si accorcia (circa 900 token in meno, research R1 e R5): la prima chiamata costa un po' meno, e ogni correzione evitata risparmia circa 0,0012 $ e 3 s (R4).

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. `@openuidev/lang-core` già presente: `tokenize`, divisione in istruzioni con le posizioni, `mergeStatements` per riparare e togliere istruzioni.

**Storage**: con la sola opzione diagnostica, chiave `LAYOUT_REJECTED` nello store della run. Corpus dei casi reali in `test/fixtures/layout-rejected/` (fixture del progetto).

**Testing**: Vitest con LLM simulato; casi scritti a mano per ogni riparazione e ripiego; casi reali della Fase A ripassati senza rete (SC-003); test di pagina in Chromium per un report riparato e uno parziale in italiano e in inglese.

**Target Platform**: container Apify (`apify/actor-node:22`).

**Project Type**: modifica di `src/compose/layout/` (validatore, prompt, nuovi `repair.ts` e `salvage.ts`), `src/compose/compose.ts`, `src/compose/correction.ts`, `src/compose/types.ts`, `src/output/summary.ts` e schemi in `.actor/`, `scripts/build-openui-spec.ts`, `scripts/real-runs.ts`.

**Performance Goals**: tempo e costo medio della composizione non crescono (SC-004); attesi in calo per le correzioni evitate.

**Constraints**: `MAX_LLM_CALLS`, `LAYOUT_RESERVE`, `LAYOUT_INPUT_CAP` invariati; nessuna cifra fuori dai segnaposto dopo le riparazioni; nessun testo in un'altra lingua (titoli standard solo dove `fallbackTexts` ha la lingua); nessun testo generato nei log normali.

**Scale/Scope**: un programma d'impaginazione per report, al più 80 istruzioni e 8.000 caratteri; le riparazioni sono lineari nella sua lunghezza.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Le riparazioni usano solo segnaposto già offerti all'LLM e valori calcolati nel codice; nessun numero scritto nei testi. Il prompt si accorcia | ✅ |
| II. Validare prima, addebitare dopo | Ogni programma riparato o ridotto passa lo stesso controllo completo; eventi a pagamento invariati | ✅ |
| III. Dati estratti non fidati | Le riparazioni non copiano mai testo dai dati; un nome con cifre copiato in un testo viene tolto. I log normali restano senza testo generato; i programmi si salvano solo con l'opzione dell'operatore, sulle fixture | ✅ |
| IV. Test sui dati reali | Corpus di risposte reali rifiutate sulle due fixture; prove reali solo con l'ok di Marco | ✅ |
| V. Moduli piccoli, catalogo esplicito | Titoli ed etichette standard vengono dalle dichiarazioni e dai testi tradotti dei moduli; un modulo nuovo non richiede codice di riparazione | ✅ |
| VI. Costi prevedibili | Nessuna chiamata in più; tetti invariati; prompt più corto | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: l'opzione diagnostica è una variabile d'ambiente della versione dell'actor, che gli utenti dell'actor pubblico non possono impostare; lo script la toglie a fine prova e la checklist della 010 lo verifica. ✅

## Project Structure

### Documentation (this feature)

```text
specs/012-layout-fallback-reduction/
├── spec.md
├── plan.md                 # questo file
├── research.md             # R1–R9
├── data-model.md           # riparazione, esito, risposta rifiutata salvata, voce del log
├── quickstart.md           # come verificare
├── contracts/layout-repair.md  # repairLayout, salvageLayout, ordine nel compositore, log e riepilogo
└── tasks.md                # da /speckit-tasks, dopo l'ok al piano
```

### Source Code (repository root)

```text
src/compose/
├── compose.ts           # ordine: controllo → riparazione → correzione → riparazione → ripiego parziale → standard
├── correction.ts        # suggerimenti fissi per codice e tipo di espressione (impaginazione)
├── config.ts            # MAX_DROPPED_STATEMENTS = 2
├── types.ts             # LayoutOrigin + 'llm-repaired' | 'llm-corrected-repaired' | 'llm-partial'; RepairKind; ExpressionKind
├── diagnostics.ts       # NUOVO: lettura di REPORT_LAYOUT_DIAGNOSTICS, salvataggio di LAYOUT_REJECTED
└── layout/
    ├── validate.ts      # tipo dell'espressione vietata negli errori (elenco chiuso)
    ├── prompt.ts        # regole con coppie sbagliato/giusto
    ├── repair.ts        # NUOVO: repairLayout
    ├── salvage.ts       # NUOVO: salvageLayout
    ├── numbers-in-text.ts  # NUOVO: riconoscimento dei numeri nel testo secondo la lingua, confronto con i segnaposto
    └── fallback.ts      # prefisso degli identificatori e sezione di una sola run

src/compose/openui/library.json   # rigenerato: prompt ripulito
src/output/summary.ts    # enum layout esteso, layoutRepairs facoltativo
.actor/dataset_schema.json        # stessi valori

scripts/
├── build-openui-spec.ts # pulizia del prompt di lang-core, toolExamples nostri
└── real-runs.ts         # --layout-diagnostics, download del corpus, nuovi esiti e SC-002

test/compose/
├── repair.test.ts       # NUOVO: ogni riparazione, casi ambigui, lingue senza testi standard
├── salvage.test.ts      # NUOVO: soglia, run senza viste, errori di programma intero
├── layout-corpus.test.ts  # NUOVO: casi reali della Fase A (SC-003)
├── openui-spec.test.ts  # parole vietate assenti dal prompt
└── compose.test.ts      # ordine e esiti con LLM simulato
test/fixtures/layout-rejected/   # NUOVO: corpus
```

**Structure Decision**: riparazione e ripiego parziale sono moduli separati dal validatore, che resta l'unico giudice: ogni loro uscita ripassa da `validateLayout`.

## Fasi

**Fase A, diagnosi (prima parte senza costi, poi a pagamento con l'ok di Marco)**: tipo dell'espressione nel log; opzione diagnostica e salvataggio; `real-runs.ts --layout-diagnostics`. Poi la prova sulle 20 domande (circa 0,06 $). Con i casi raccolti si aggiorna `research.md` (costrutti trovati, quali si riparano) prima della Fase C. Se escono meno di 8 risposte rifiutate, si chiede a Marco un secondo giro.

**Fase B, prevenzione**: pulizia del prompt di lang-core con test delle parole vietate; regole ed esempi; suggerimenti della correzione; misura dei token sulle due fixture.

**Fase C, riparazione**: `numbers-in-text.ts`, `repair.ts`, `salvage.ts`, ordine nel compositore, esiti, riepilogo e schemi; test a mano e sul corpus (SC-003).

**Fase D, prova reale finale (a pagamento, solo con l'ok di Marco)**: 20 domande, circa 0,06 $, esito in `docs/run-reali-012.md` con SC-001, SC-002 e SC-004; aggiornamento di `docs/stato-progetto.md` e PR verso `main`.

## Complexity Tracking

| Scelta | Perché serve | Alternativa più semplice scartata perché |
|---|---|---|
| Opzione diagnostica dell'operatore | Senza vedere i programmi rifiutati le riparazioni delle espressioni sono al buio | Registrare il programma nel log: vietato (principio III) |
| Pulizia del prompt di lang-core dopo la generazione | Le opzioni della libreria non tolgono le sezioni in conflitto | Prompt dei componenti scritto a mano: perde l'allineamento con la libreria, oggi garantito da un test |
| Ripiego parziale con soglia 2 | Gli errori residui sono di solito in un solo elemento | Solo riparazioni: i casi non riparabili tornano al report tutto standard |
