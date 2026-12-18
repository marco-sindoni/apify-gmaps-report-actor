# Implementation Plan: Modulo `density` (zone poco servite)

**Branch**: `claude/project-thread-8k64ob` (cartella `specs/007-density-module`) | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'approvazione di Marco

## Summary

Un nuovo modulo `src/modules/density/` si registra nel catalogo accanto a `leads`. Divide l'area in una griglia di quadrati uguali con una proiezione locale. Il lato è scelto in automatico fra 250 m e 10 km: vince quello che permette di confrontare più zone, cioè quelle con almeno 3 attività. Sulle fixture questo dà 1 km a Milano e 2 km a New York. Ogni zona prende il nome dal codice postale più frequente e, dove c'è, dal quartiere. Per questo la normalizzazione della 001 conserva i due campi.

Il punteggio 0–100 combina due segnali, entrambi relativi all'area:

- **domanda per attività**: recensioni per attività della categoria cercata rispetto alla mediana delle zone, in scala logaritmica;
- **scarsità**: quota della categoria cercata nella zona rispetto alla quota nell'area. Si usa solo se il dataset ha anche altre categorie.

Le zone con meno di 3 attività restano fuori dalla classifica. Le zone vuote non vi entrano mai: quelle circondate da zone con attività sono elencate a parte come "possibili vuoti". Le attività isolate lontane dal gruppo vengono escluse con una nota.

Il renderer guadagna un componente `ZoneMap(rows, value, caption?)`: celle SVG colorate in 5 classi con legenda, sulla stessa mappa di sfondo di `PlaceMap`, di cui riusa cornice e controlli. Il componente entra nella libreria per il compositore, nella validazione dell'impaginazione e nell'impaginazione di riserva.

Riepilogo e `places.json` della 006 si ottengono dalle dichiarazioni delle tabelle già esistenti (`summaryColumns`, `placeKey`), con un'aggiunta `internal` per la tabella che serve solo al dettaglio. Due domande di prova nuove e una cambiata portano le domande della composizione a 14, tutte verificate con l'LLM simulato. Nessuna chiamata LLM nuova, nessun costo nuovo, nessuna run reale necessaria.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. `zod` 4 (schemi di impostazioni e risultati), `@openuidev/lang-core` (libreria dei componenti, `library.json` rigenerato), React e il renderer di OpenUI già nel bundle della pagina.

**Storage**: nessuno nuovo; i risultati vanno nello store dei risultati (003) e negli output della 006.

**Testing**: Vitest su fixture reali e casi costruiti; test di pagina in Chromium (Playwright 1.63) per `ZoneMap`; LLM sempre simulato.

**Target Platform**: container Apify (`apify/actor-node:22`); report aperto in browser su telefono e computer, senza rete.

**Project Type**: modulo dell'actor (`src/modules/density/`), modifiche a `src/data/`, `src/modules/` (tipi, catalogo, parametri condivisi), `src/compose/` (validazione e riserva), `src/render/` (componente, mappa di sfondo, testi), `src/pipeline.ts` (contesto della raccolta), script di valutazione e anteprima.

**Performance Goals**: modulo sotto 1 s con 2.000 attività (SC-004); peso del report che cresce di pochi KB per la mappa per zone.

**Constraints**: descrizione del catalogo sotto `CATALOG_TOKEN_CAP` (1.500 token stimati) con due moduli; programma di impaginazione entro i limiti della 004; massimo 2.500 celle per griglia; massimo 24 tessere di sfondo (invariato).

**Scale/Scope**: fino a 1.000 attività analizzate; tipicamente 10–60 zone con attività; 4 tabelle (una interna), 1 aggregato, 12 metriche, 8 codici di nota, 3 codici di motivo.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Zone, punteggi, motivi e metriche sono calcolati dal codice in modo deterministico. Al compositore arrivano solo la descrizione del catalogo, le metriche e le prime `topK` zone, senza righe di attività. Nei testi i numeri restano segnaposto | ✅ |
| II. Validare prima, addebitare dopo | Il modulo gira solo se la 001 lo dichiara eseguibile (coordinate ≥ 90%). Le classifiche non giustificate non escono: troppo poche attività, nessuna categoria trovata, zone vuote. La raccolta forse incompleta è dichiarata. Eventi a pagamento invariati | ✅ |
| III. Dati estratti non fidati | Codici postali e quartieri arrivano al compositore solo come `{ untrusted }` nei nomi di zona. Nella pagina sono escapati come ogni valore e mostrati nel `<title>` SVG come testo, mai come HTML | ✅ |
| IV. Test sui dati reali | Test del modulo sulle due fixture reali e su casi costruiti con risposta nota; pipeline completa con LLM simulato; pagina in Chromium | ✅ |
| V. Moduli piccoli, catalogo esplicito | Il modulo ha impostazioni e risultati in Zod ed è registrato in `MVP_MODULES`. Le aggiunte alle dichiarazioni (`zoneValue`, `internal`) sono generiche e servono anche ai moduli futuri | ✅ |
| VI. Costi prevedibili | Nessuna chiamata esterna né LLM in più; la mappa di sfondo resta sotto il tetto di crediti esistente | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: i due campi nuovi di `Place` (`postalCode`, `neighborhood`) sono testi estratti. Arrivano al compositore solo marcati come non fidati, e nel riepilogo solo troncati dentro `label`. La didascalia di `ZoneMap` è testo dell'LLM, trattato come le didascalie di `PlaceMap`. ✅

## Project Structure

### Documentation (this feature)

```text
specs/007-density-module/
├── spec.md
├── plan.md              # questo file
├── research.md          # R1–R11
├── data-model.md        # DensityParams, Zone, RankedZone, Reason, PossibleGap, PlaceZone, metriche, note
├── quickstart.md        # verifica locale e prova facoltativa con l'LLM vero
├── contracts/
│   └── density.md       # chiavi dei dati, descrizione per il compositore, ZoneMap, output
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/
├── modules/
│   ├── density/
│   │   ├── index.ts      # densityModule: dichiarazione e run
│   │   ├── params.ts     # DensityParamsSchema
│   │   ├── schema.ts     # schemi dei risultati (Zone, RankedZone, Reason, PossibleGap, PlaceZone, selezione)
│   │   ├── config.ts     # soglie e pesi
│   │   ├── grid.ts       # proiezione, lato automatico, celle, riferimenti, confini
│   │   ├── isolated.ts   # esclusione delle attività isolate
│   │   ├── score.ts      # segnali, punteggio, motivi, ordine
│   │   ├── gaps.ts       # possibili vuoti
│   │   └── labels.ts     # nome delle zone da codice postale e quartiere
│   ├── shared.ts         # definizione condivisa di categories (e matchesCategories) con leads
│   ├── types.ts          # ModuleContext.collection; TableDeclaration.zoneValue e internal
│   └── catalog.ts        # registra densityModule; internal fuori da describe; controlli delle dichiarazioni
├── data/normalize.ts     # Place.postalCode, Place.neighborhood
├── compose/layout/       # validate.ts (ZoneMap), fallback.ts (ZoneMap per tabelle con confini), prompt/fields (internal)
├── render/
│   ├── components-spec.ts            # ZoneMap nella libreria e nel gruppo Maps
│   ├── browser/components/ZoneMap.tsx
│   ├── browser/components/MapStage.tsx  # cornice e controlli comuni a PlaceMap e ZoneMap
│   ├── map/tiles.ts      # mapPoints legge anche i confini
│   ├── program.ts        # collectMaps raccoglie ZoneMap
│   └── texts.ts          # testi fissi nuovi it/en
└── pipeline.ts           # collection dal riepilogo di qualità e dalla provenienza, passato a compose

scripts/compose-eval.ts, scripts/real-runs.ts   # 14 domande
scripts/render-preview.ts                       # anteprime con una domanda sulle zone
test/modules/density/   # grid, isolated, score, gaps, labels, fixture, casi costruiti, prestazioni
test/render/, test/compose/   # ZoneMap (validazione, riserva, pagina in Chromium), domande nuove
```

**Structure Decision**: stessa forma di `src/modules/leads/`, una cartella per modulo con file piccoli e puri. Il componente della mappa per zone condivide con `PlaceMap` la cornice in un file comune invece di duplicarla.

## Fasi di lavoro

1. **Fondamenta**: `postalCode` e `neighborhood` in `Place`; `ModuleContext.collection` passato dalla pipeline; `zoneValue` e `internal` nelle dichiarazioni con i controlli; `categories` condivisa con `leads`; schemi e configurazione di `density`.
2. **US2 e US1** (P1): griglia e lato automatico, isolate, nomi delle zone, tabella `zones`; segnali, punteggio, motivi, classifica; test sulle fixture e sui casi costruiti.
3. **US4** (P2): possibili vuoti, note (`relative-measure`, `possibly-incomplete`, `too-few-zones`, …).
4. **US3** (P2): impostazioni `categories`, `cellSizeMeters`, `topK`; rifiuti del catalogo.
5. **US5** (P1): registrazione nel catalogo, descrizione entro il tetto, metriche di testata, selezione; `placeZones` in `places.json`; riepilogo.
6. **ZoneMap**: componente e cornice comune, libreria e `library.json`, validazione dell'impaginazione, riserva, mappa di sfondo, testi; test di pagina in Chromium.
7. **Composizione**: domande di prova nuove (14), risposte dell'LLM simulato, test della pipeline completa con una domanda sulle zone; anteprime aggiornate pubblicate come artifact per Marco.
8. **Chiusura**: `docs/requisiti.md` (A2: `density` fatto), `docs/stato-progetto.md`, PR verso `main`. Prova con l'LLM vero solo se Marco dà l'ok (facoltativa, circa 0,005 $).

## Complexity Tracking

Nessuna violazione da giustificare.
