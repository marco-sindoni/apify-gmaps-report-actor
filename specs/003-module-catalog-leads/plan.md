# Implementation Plan: Catalogo dei moduli e modulo `leads`

**Branch**: `003-module-catalog-leads` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Status**: Approvato (2026-12-13)

## Summary

Una nuova cartella `src/modules/` contiene il catalogo e il primo modulo. Il catalogo registra i moduli con una dichiarazione tipizzata: impostazioni in Zod, tabelle, metriche e schema del risultato. Dalla 001 ricava la disponibilità di ogni modulo, produce una descrizione compatta e senza dati per il compositore, controlla le richieste ed esegue i moduli. I risultati finiscono in un `ResultStore` con chiavi stabili (`leads.all`, `leads.metrics.leadCount`), che sarà la fonte di `get_report_data` (O8) e del controllo delle chiavi (O9).

Il modulo `leads` valuta cinque lacune (sito, scheda, telefono, orari, voto basso con molte recensioni) e calcola un punteggio 0–100: metà domanda, con le recensioni in scala logaritmica, e metà lacune, con pesi che si saturano. Le possibili catene perdono 15 punti. Il modulo restituisce la tabella completa, la selezione top-K con i testi marcati come non fidati, gli aggregati, le metriche e le note.

`main.ts` esegue i moduli disponibili con le impostazioni predefinite e scrive un riepilogo nel log. Non ci sono addebiti né output salvati.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: Zod 4, già presente (`z.toJSONSchema` per la descrizione delle impostazioni). Nessuna nuova dipendenza.

**Storage**: nessuno; i risultati restano in memoria. La scrittura è della spec 006.

**Testing**: Vitest sulle fixture reali di Milano e New York passate da `validateAndNormalize`, più casi sintetici costruiti con gli helper esistenti di `test/data/helpers.ts`.

**Target Platform**: container Apify (`apify/actor-node:22`)

**Project Type**: modulo interno dell'actor (`src/modules/`) più collegamento in `src/main.ts`

**Performance Goals**: 1.000 attività in meno di 1 s (SC-005), con algoritmo O(n log n) per l'ordinamento.

**Constraints**: descrizione del catalogo ≤ 1.500 token stimati; pacchetto per il compositore ≤ 2.000; nessun testo estratto verso l'LLM senza marcatura; funzioni pure.

**Scale/Scope**: fino a 1.000 attività (massimo di `maxPlaces`); un solo modulo registrato.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Punteggi, aggregati e metriche calcolati nel codice. All'LLM arrivano solo descrizione, profilo, aggregati e top-K, con tetti verificati dai test. Dati per riferimento tramite chiavi; metriche con nome per i segnaposto | ✅ |
| II. Validare prima, addebitare dopo | I moduli girano solo dopo la validazione accettata e se la 001 li dichiara eseguibili; nessun addebito | ✅ |
| III. Dati estratti non fidati | Nomi e categorie nella selezione come `UntrustedText`; descrizione del catalogo senza testi estratti; i testi non vengono mai interpretati (R3, R7) | ✅ |
| IV. Test sui dati reali | Test sulle due fixture reali con un calcolo indipendente dei lead; LLM assente | ✅ |
| V. Moduli piccoli, catalogo esplicito | È la specifica che introduce il catalogo: moduli con impostazioni e risultati in Zod, registrati esplicitamente; solo ciò che serve all'MVP (`quality` e `reviewThemes` non registrati) | ✅ |
| VI. Costi prevedibili | Nessuna chiamata a pagamento; i tetti di dimensione limitano i token della 004 | ✅ |

Nessuna violazione: la sezione Complexity Tracking non serve.

**Ricontrollo dopo la Fase 1**: data model e contratto non aggiungono dipendenze, rete o LLM. Il conflitto fra FR-004 e FR-017 sulle categorie è risolto senza esporre testi estratti (research R3). ✅

## Project Structure

### Documentation (this feature)

```text
specs/003-module-catalog-leads/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── modules.md
└── tasks.md             # da /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── main.ts                  # + runDefaultModules dopo la validazione, riepilogo nel log
└── modules/
    ├── index.ts             # API pubblica del contratto
    ├── types.ts             # ModuleDefinition, RunRequest, RunRefusal, ModuleResult, UntrustedText, Note
    ├── catalog.ts           # createCatalog: describe, check, run
    ├── describe.ts          # schema Zod → descrizione compatta delle impostazioni
    ├── store.ts             # ResultStore: chiavi, has/get/keys, composerPackage
    ├── tokens.ts            # estimateTokens, CATALOG_TOKEN_CAP
    ├── defaults.ts          # runDefaultModules
    └── leads/
        ├── index.ts         # leadsModule: dichiarazione + run
        ├── config.ts        # pesi, soglie, tetti
        ├── params.ts        # LeadsParams (Zod strict)
        ├── gaps.ts          # regole delle lacune, valutabilità, etichette
        ├── score.ts         # domanda, lacune, punteggio, ordine
        ├── chains.ts        # nomi ripetuti
        └── aggregate.ts     # byGap, byCategory, metriche, note

test/modules/
├── leads-fixtures.test.ts   # Milano e New York, calcolo indipendente, determinismo
├── leads-score.test.ts
├── leads-gaps.test.ts
├── leads-params.test.ts
├── catalog.test.ts
├── performance.test.ts
└── pipeline.test.ts
```

**Structure Decision**: progetto singolo; `src/modules/` accanto a `src/data/` (001) e `src/acquire/` (002). Ogni modulo futuro (`density`, `hours`, generico) avrà la sua cartella sotto `src/modules/` e una riga nella lista predefinita di `createCatalog`.

## Rischi e verifiche aperte

- **Pesi del punteggio**: sono una scelta di prodotto non validata con utenti. Stanno in un solo file e i test controllano le proprietà (SC-002, scenario 1), non i singoli valori, così si possono ritoccare dopo il lancio.
- **Catene**: l'euristica sul nome esatto lascia passare marchi con nomi diversi (le due "Farmacia Boots" di Milano sono in cima alla classifica). È dichiarato nella spec.
- **Categorie per il compositore**: la descrizione non le contiene. Come il compositore le riceverà, marcate come non fidate, lo decide la 004 (research R3).
- **Stima dei token**: è prudente ma approssimata (R4). Il controllo vero sul tetto di ogni chiamata resta alla 004 (A1.2).
