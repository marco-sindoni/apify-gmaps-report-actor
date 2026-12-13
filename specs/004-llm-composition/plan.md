# Implementation Plan: Composizione del report con LLM

**Branch**: `004-llm-composition` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa di approvazione

## Summary

Una nuova cartella `src/compose/` contiene il compositore. `compose()` fa due passi con l'LLM: la **scelta** dei moduli (output JSON strutturato, controllato dal catalogo della 003 e dall'elenco delle categorie) e l'**impaginazione** (programma OpenUI Lang, validato dal parser di `@openuidev/lang-core` e da controlli nostri su espressioni, chiavi dei dati, segnaposto e cifre nei testi). Ogni passo ha al massimo una correzione; poi si ripiega sulla scelta predefinita o su un'impaginazione di riserva costruita dal codice. Al massimo quattro chiamate per run, ciascuna con un tetto d'ingresso controllato prima dell'invio.

L'LLM si raggiunge con `fetch` dal proxy OpenRouter di Apify (`APIFY_TOKEN`), con il modello `anthropic/claude-haiku-5.5` e `deepseek/deepseek-v4.1-flash` come riserva di instradamento. Costo stimato ≈ 0,0014 $ per report tipico, ≈ 0,0055 $ nel caso peggiore (research R3). I testi estratti arrivano all'LLM solo come valori `{ "untrusted": … }` dentro JSON.

`main.ts` sostituisce `runDefaultModules` con `compose` e scrive nel log esecuzioni, origine, chiamate, token e costo. Nessun addebito, nessun output salvato.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: Zod 4 e SDK Apify 4 (presenti); nuova a runtime `@openuidev/lang-core` 1.3 (parser, senza React). Nuove di sviluppo: `@openuidev/react-ui` 0.20, `@openuidev/react-lang` 1.3, `@openuidev/react-headless`, `react`, `react-dom`, `zustand`, solo per generare `library.json` (servono anche alla 005). LLM via `fetch`, nessun SDK.

**Storage**: nessuno; la composizione resta in memoria (salvataggio nella 006).

**Testing**: Vitest con client LLM simulato e `fetch` simulato; fixture reali di Milano e New York; dataset con testi ostili costruito con gli helper di `test/modules/helpers.ts`.

**Target Platform**: container Apify (`apify/actor-node:22`); LLM tramite `https://openrouter.apify.actor/api/v1`

**Project Type**: modulo interno dell'actor (`src/compose/`) più collegamento in `src/main.ts` e piccole aggiunte a `src/modules/` e `src/input.ts`

**Performance Goals**: `compose` senza le attese dell'LLM sotto 1 s con 1.000 attività (SC-006); import del parser ≈ 80 ms

**Constraints**: ≤ 4 chiamate per run; tetti d'ingresso 5.000 (`select`) e 16.000 (`layout`) token stimati; uscita 800 e 1.500 (proxy: 2.048); 45 s per chiamata; nessuna riga del dataset e nessun testo estratto non marcato verso l'LLM

**Scale/Scope**: fino a 1.000 attività; un modulo nel catalogo (`leads`), struttura pronta per `density`, `hours` e il modulo generico

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | L'LLM riceve descrizione del catalogo, categorie con conteggi, pacchetti top-K e nomi dei dati; tetto d'ingresso per ogni chiamata controllato prima dell'invio (A1.2); dati per riferimento con `get_report_data` e chiavi verificate (A1.4, O9); numeri solo da segnaposto, cifre nei testi respinte, espressioni aritmetiche respinte (A1.5); token e costo registrati per chiamata (A1.7) | ✅ |
| II. Validare prima, addebitare dopo | La composizione parte solo dopo la validazione accettata; nessun addebito; la domanda troppo lunga è respinta all'input prima di ogni lavoro | ✅ |
| III. Dati estratti non fidati | Testi estratti solo come `{ untrusted }` in JSON (non possono chiudere la delimitazione); domanda in un blocco separato dalle regole; output dell'LLM sempre validato dal codice; nessuna istruzione nell'output per gli agenti (note da un elenco chiuso, spiegazioni del compositore marcate come testo generato) | ✅ |
| IV. Test sui dati reali | Test sulle due fixture reali con LLM simulato; nessuna rete; prova reale manuale e separata (SC-005) | ✅ |
| V. Moduli piccoli, catalogo esplicito | La parte generativa sceglie e compone moduli del catalogo, non calcola; la riserva si costruisce dalle dichiarazioni dei moduli, così i moduli futuri la ottengono senza codice nuovo | ✅ |
| VI. Costi prevedibili | Quattro chiamate al massimo, tetti d'ingresso e d'uscita, modello economico; costo per report stimato e registrato (R3), dato d'ingresso per i prezzi della 010 | ✅ |

Nessuna violazione: la sezione Complexity Tracking non serve.

**Ricontrollo dopo la Fase 1**: data model e contratto aggiungono una dipendenza di runtime (`@openuidev/lang-core`), giustificata dalla validazione A8 già decisa nello spike 001; le dipendenze React restano di sviluppo. Le aggiunte alla 003 (impostazioni nello store, `headline` nelle dichiarazioni) sono compatibili. ✅

## Project Structure

### Documentation (this feature)

```text
specs/004-llm-composition/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── compose.md
└── tasks.md             # da /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── main.ts                    # compose al posto di runDefaultModules; riepilogo nel log
├── input.ts                   # question: massimo 500 caratteri (+ .actor/input_schema.json maxLength)
├── modules/
│   ├── types.ts               # + headline nelle dichiarazioni
│   ├── store.ts               # + params nelle chiavi, numericKeys()
│   ├── catalog.ts             # passa le impostazioni effettive allo store
│   └── leads/index.ts         # + headline
└── compose/
    ├── index.ts               # API pubblica del contratto
    ├── compose.ts             # orchestrazione, transizioni del data model
    ├── config.ts              # tetti, limiti, tempi (R10)
    ├── budget.ts              # CallBudget, riduzione degli ingressi
    ├── categories.ts          # CategoryList (R5)
    ├── notes.ts               # UserNote, codici chiusi (R13)
    ├── types.ts               # Composition, PlannedRun, LlmCall, LayoutError
    ├── select/
    │   ├── schema.ts          # Selection (Zod) e JSON schema
    │   ├── prompt.ts          # messaggi del passo select
    │   └── check.ts           # controlli della scelta, riscrittura delle categorie
    ├── layout/
    │   ├── prompt.ts          # messaggi del passo layout
    │   ├── validate.ts        # validateLayout (R7)
    │   ├── placeholders.ts    # estrazione e controllo dei {{…}}
    │   └── fallback.ts        # buildFallbackLayout (R9)
    ├── openui/
    │   ├── library.json       # generato: schema, radice, prompt dei componenti
    │   ├── text-props.ts      # proprietà di testo libero per componente
    │   └── parser.ts          # createParser da library.json
    └── llm/
        ├── types.ts           # LlmClient, LlmRequest, LlmResult
        ├── openrouter.ts      # createOpenRouterClient (fetch, usage, errori)
        └── pricing.ts         # modelli e prezzi per la stima del costo

scripts/
├── build-openui-spec.ts       # rigenera src/compose/openui/library.json
└── compose-eval.ts            # prova reale SC-005 (solo con ok)

test/compose/
├── fake-llm.ts                # client simulato con risposte prefissate e ingressi registrati
├── select.test.ts
├── layout-validate.test.ts
├── fallback.test.ts
├── compose.test.ts
├── untrusted.test.ts
├── budget.test.ts
├── openrouter.test.ts
├── openui-library.test.ts
├── performance.test.ts
└── pipeline.test.ts
```

**Structure Decision**: progetto singolo; `src/compose/` accanto a `src/modules/`. Il compositore dipende dal catalogo e dallo store, mai il contrario. La 005 userà `library.json` e lo stesso elenco di componenti per il bundle; aggiungere un componente vuol dire aggiornare lo script di generazione e `text-props.ts`.

## Rischi e verifiche aperte

- **Qualità delle scelte e delle impaginazioni**: si misura solo con l'LLM vero (SC-005), dopo che i test simulati sono verdi. Se Haiku non basta, si cambia modello in `pricing.ts`; il costo resta comunque basso.
- **Proxy da fuori piattaforma**: la pagina dell'actor non dice se il proxy accetta chiamate locali con `APIFY_TOKEN`; per la prova locale serve una chiave OpenRouter, altrimenti la prova si fa sulla piattaforma (R2, R12).
- **`usage.cost` dal proxy**: non documentato per le chat; se manca, il costo è stimato dalla tabella dei prezzi e marcato come tale.
- **Etichette non fidate negli aggregati**: lo store le conserva come `{ untrusted }`; il fornitore di `get_report_data` della 005 dovrà servirle come stringhe con escape (nota nel data model).
- **Numeri in lettere**: non rilevabili dal controllo sulle cifre; vietati nelle istruzioni e da osservare nella prova reale.
- **Peso delle dipendenze di sviluppo**: React e la libreria OpenUI entrano in `devDependencies`; il container di produzione installa solo `lang-core`.
- **Prezzo di vendita**: il costo LLM stimato qui (R3) è un dato d'ingresso del calcolo del prezzo, segnato tra le cose da fare in `docs/stato-progetto.md` (spec 010).
