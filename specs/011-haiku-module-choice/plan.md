# Implementation Plan: Scelta dei moduli con Haiku, in due passi

**Branch**: `claude/project-thread-nezrdq` (cartella `specs/011-haiku-module-choice`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'ok di Marco

## Summary

La chiamata di scelta di oggi (una richiesta, schema con le 30 impostazioni di tutti i moduli) diventa due passi:

1. **Passo 1, `select`**: una richiesta con la descrizione **compatta** del catalogo (per ogni modulo: id, titolo, descrizione, domande tipiche, disponibilità, senza impostazioni né tabelle), la lista delle categorie e la domanda. Lo schema chiede solo `runs: [{ module, part }]`, `language` e `uncovered`. Il modulo è un `enum` degli id del catalogo e tutti i campi sono obbligatori: **zero campi facoltativi**.
2. **Passo 2, `params`**: una richiesta per ogni esecuzione scelta, **in parallelo**. Porta la descrizione completa del solo modulo, la lista delle categorie, la domanda e la parte da coprire (`part`), più le altre esecuzioni scelte (modulo e parte), così che ognuna sappia cosa non deve fare. Lo schema è l'oggetto delle impostazioni del solo modulo: al più 18 campi facoltativi (`explore`), nessun tipo alternativo.

I controlli di oggi restano e si dividono fra i due passi: moduli, disponibilità e numero di esecuzioni sul passo 1; categorie e impostazioni (catalogo, 003 FR-006) su ogni esecuzione del passo 2; nome automatico della seconda esecuzione e controllo dei numeri sull'insieme. Ogni passo ha al più una correzione, e la correzione del passo 2 riguarda solo l'esecuzione sbagliata. Un'esecuzione ancora sbagliata dopo la correzione salta con una nota tradotta.

**Prima di scrivere il codice** (FR-006), uno script `scripts/schema-probe.ts` crea un actor temporaneo su Apify, manda ad Haiku i 5 schemi nuovi più lo schema unico di oggi come controllo, stampa chi li accetta e cancella l'actor. Costo stimato sotto 0,01 $. Gira solo con l'ok di Marco; se uno schema è rifiutato ci si ferma e si propone una riduzione.

Costo stimato della scelta con i prezzi in `pricing.ts` (Haiku 0,10 $/M in entrata, 0,50 $/M in uscita): passo 1 circa 2.300 token, passo 2 circa 1.500–2.500 token per esecuzione. Con una o due esecuzioni la scelta costa circa 0,0006–0,0009 $, nello stesso ordine di oggi (DeepSeek con lo schema unico, più la chiamata rifiutata ad Haiku). La composizione intera resta intorno a 0,002–0,003 $ per report, ben sotto la soglia di 0,05 $ (SC-003).

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. `zod` 4 (`z.toJSONSchema` per gli schemi per modulo), `apify-client` già presente (solo per lo script della prova).

**Storage**: nessuno.

**Testing**: Vitest con LLM simulato (`test/compose/`), con il falso client che risponde per passo e per modulo; test di pagina in Chromium per le due note nuove in italiano e in inglese.

**Target Platform**: container Apify (`apify/actor-node:22`).

**Project Type**: modifica di `src/compose/select/` (prompt, schema, controllo, piano), `src/compose/` (configurazione, tipi, budget, note), `src/compose/llm/types.ts` (passo `params`), `src/render/texts.ts` (note tradotte), script `compose-eval.ts`, `real-runs.ts` e nuovo `schema-probe.ts`.

**Performance Goals**: tempo della composizione al più +5 s rispetto all'ultimo giro (SC-004): il passo 2 parte in parallelo, quindi aggiunge circa una chiamata (2–4 s) al percorso.

**Constraints**: ogni schema ≤ 24 campi facoltativi e ≤ 16 campi con tipi alternativi (test); ingresso del passo 1 ≤ `SELECT_INPUT_CAP`, del passo 2 ≤ `PARAMS_INPUT_CAP`, con 40 categorie e senza riduzione su entrambe le fixture; `MAX_LLM_CALLS` 4 → 10, con 2 chiamate sempre riservate all'impaginazione.

**Scale/Scope**: al più 4 esecuzioni (`MAX_RUNS`), quindi al più 4 richieste del passo 2 per composizione.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Nessun numero passa all'LLM oltre a quelli di oggi. Il passo 1 riceve meno di oggi (niente impostazioni); il passo 2 riceve un solo modulo. Ogni richiesta ha il suo tetto in entrata controllato prima dell'invio. Token e costo di ogni chiamata registrati, ora con passo e modulo | ✅ |
| II. Validare prima, addebitare dopo | Impostazioni ancora controllate dal catalogo prima dell'esecuzione. Eventi a pagamento invariati | ✅ |
| III. Dati estratti non fidati | Categorie marcate come oggi; la domanda resta delimitata come dato non fidato in entrambi i passi; il testo `part` è scritto dal modello, ha un tetto di lunghezza, va solo al passo 2 come dato e non compare mai nel report | ✅ |
| IV. Test sui dati reali | Test su entrambe le fixture (tetti di token, schemi), tutti i ripieghi con LLM simulato, le 20 domande di prova nel nuovo flusso. Prova reale solo con l'ok di Marco | ✅ |
| V. Moduli piccoli, catalogo esplicito | Lo schema del passo 2 nasce dallo schema Zod di ogni modulo: un modulo nuovo porta il suo schema, e il test dei limiti lo controlla | ✅ |
| VI. Costi prevedibili | Fino a 10 chiamate per composizione (caso peggiore), di solito 3–4. Stima per report sotto 0,003 $; la misura reale va nella 010 | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: il nuovo testo `part` non contiene dati estratti (lo scrive il modello dalla domanda); per sicurezza viene troncato a `MAX_GENERATED_CHARS` e passato al passo 2 dentro il blocco della domanda non fidata. ✅

## Project Structure

### Documentation (this feature)

```text
specs/011-haiku-module-choice/
├── spec.md
├── plan.md              # questo file
├── research.md          # decisioni R1–R9
├── data-model.md        # scelta del passo 1, richiesta del passo 2, chiamata registrata
├── quickstart.md        # come verificare (test, prova degli schemi, prova reale)
├── contracts/select.md  # contratto dei due passi: messaggi, schemi, controlli, ripieghi
└── tasks.md             # da /speckit-tasks, dopo l'ok al piano
```

### Source Code (repository root)

```text
src/compose/
├── config.ts            # MAX_LLM_CALLS 10, LAYOUT_RESERVE 2, PARAMS_INPUT_CAP, PARAMS_MAX_OUTPUT, SELECT_MAX_OUTPUT
├── types.ts             # LlmCall.module?, note 'run-params-invalid' e 'run-params-default'
├── budget.ts            # remaining(), indice registrato all'avvio (ordine stabile in parallelo), modulo nella chiamata
├── notes.ts             # messaggi inglesi delle due note nuove
├── llm/types.ts         # LlmStep 'select' | 'params' | 'layout'
└── select/
    ├── prompt.ts        # messaggi del passo 1 (catalogo compatto) e del passo 2 (un modulo)
    ├── schema.ts        # moduleChoiceJsonSchema(ids), moduleParamsJsonSchema(module); limiti del fornitore
    ├── check.ts         # checkChoice (passo 1), checkRunParams (passo 2), assemblaggio con nomi automatici
    ├── numbers.ts       # invariato
    └── plan.ts          # chooseRuns in due passi, correzioni mirate, riserva per l'impaginazione

src/render/texts.ts      # NOTE_TEXTS en/it per le due note nuove

scripts/
├── schema-probe.ts      # NUOVO: prova a pagamento degli schemi su Haiku (FR-006), solo con --confirm-paid-run
├── compose-eval.ts      # risposte simulate per passo; conteggio del modello che risponde
└── real-runs.ts         # colonna "scelta da Haiku" e quota sulle chiamate select/params (SC-001)

test/compose/
├── select.test.ts       # passo 1, passo 2, correzioni, ripieghi, tetti di token, numeri
├── schema.test.ts       # NUOVO o esteso: limiti del fornitore per ogni schema
├── budget.test.ts       # tetto 10, riserva, ordine in parallelo
└── compose.test.ts      # flusso completo con LLM simulato
```

**Structure Decision**: tutto resta in `src/compose/select/`. Lo schema unico (`selectionJsonSchema`, `paramsJsonSchema`) sparisce insieme alla pulizia delle impostazioni di altri moduli (`ownSettings`), che non serve più perché ogni richiesta del passo 2 vede solo il suo modulo; resta un filtro difensivo sulle chiavi ammesse.

## Fasi

**Fase A, prova degli schemi (FR-006, a pagamento, solo con l'ok di Marco)**: `schema-probe.ts` genera dal codice lo schema del passo 1 e i 4 schemi del passo 2, più lo schema unico di oggi come controllo che deve essere rifiutato. Crea un actor privato temporaneo con un solo file sorgente che manda ogni richiesta ad Haiku (solo modello principale, nessuna riserva) tramite il proxy di Apify, ne registra stato, messaggio del fornitore e risposta, poi lo script cancella l'actor. I messaggi della prova sono quelli veri sulla fixture di Milano con una domanda fissa. Esito scritto in `docs/run-reali-011.md`. **Se uno schema nuovo è rifiutato, ci si ferma e si propone a Marco come ridurlo** (vedi R7).

**Fase B, implementazione con LLM simulato**: schemi e test dei limiti; prompt dei due passi; controlli divisi; piano in due passi con correzioni, controllo dei numeri e riserva; budget e registrazione; note tradotte; script di valutazione.

**Fase C, prova reale (a pagamento, solo con l'ok di Marco)**: `real-runs.ts --confirm-paid-run` con le 20 domande (circa 0,02 $ di LLM più il calcolo, come i giri della 009), esito in `docs/run-reali-011.md`, confronto con l'ultimo giro completo per SC-001, SC-002, SC-004 e SC-005.

## Complexity Tracking

| Scelta | Perché serve | Alternativa più semplice scartata perché |
|---|---|---|
| Due passi invece di uno | Lo schema unico supera i limiti del fornitore | Schema unico ridotto: provato in 5 giri della 009, sempre rifiutato o con scelte peggiori |
| Richieste del passo 2 in parallelo | Tenere il tempo entro +5 s (SC-004) | In sequenza: fino a 4 chiamate in fila, 8–16 s in più |
| Tetto di chiamate 10 con riserva di 2 | Il caso peggiore ha più chiamate di oggi | Tetto fisso basso: con 4 esecuzioni e una correzione l'impaginazione resterebbe senza chiamata |
