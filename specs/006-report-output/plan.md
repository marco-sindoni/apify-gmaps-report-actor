# Implementation Plan: Output e pipeline completa

**Branch**: `claude/project-thread-9u7lt5` (cartella `specs/006-report-output`) | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'approvazione di Marco

## Summary

Una nuova cartella `src/output/` aggiunge la fase 8 della pipeline: salva `report.html` e `places.json` nello store della run, scrive il riepilogo come unico elemento del dataset, addebita gli eventi e imposta il messaggio di stato. Come le altre fasi, lavora su interfacce iniettate (`OutputStore`, `Charger`), così l'intera run gira nei test senza rete. In produzione le interfacce usano l'SDK `apify` 4 che il progetto ha già: `Actor.setValue`, `Actor.pushData`, `KeyValueStore.getPublicUrl` (che firma il link da sola quando lo store è privato) e `Actor.charge`.

Prima dell'acquisizione si aggiunge un controllo del limite di spesa (fase 1b): con i prezzi della run e il limite fissato dall'utente calcolo quante attività sono coperte insieme all'evento `report`. Se sono meno di 10 (il minimo dell'input) la run si ferma senza addebito, se sono meno di `maxPlaces` il limite viene ridotto.

L'addebito avviene solo dopo il salvataggio dei tre output. Prima di addebitare sottraggo gli eventi già addebitati nella stessa run: l'SDK conserva il conteggio fra un riavvio e l'altro, quindi una run migrata non paga due volte. Se nessun modulo ha girato si addebita solo `report` (FR-013, decisione di Marco).

Il riepilogo è un oggetto con uno schema Zod, versione 1, in inglese e solo di dati: metriche di testata dei moduli come numeri, prime 5 righe delle tabelle con i soli campi dichiarati per il riepilogo, note come codice e messaggio fisso, link. Il dettaglio `places.json` contiene le attività normalizzate (con due campi nuovi, indirizzo e link a Google Maps) e i risultati per attività dei moduli.

Per la prima run reale uno script (`scripts/real-runs.ts --confirm-paid-run`) carica le due fixture come dataset, lancia le 12 run della prova LLM e una ricerca da 20 attività, legge riepiloghi e log e scrive un documento con esiti e costi. Per lanciarlo dal cloud serve che Marco aggiunga `api.apify.com` all'ambiente cloud (research R8).

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. `apify` 4.0 (`Actor.setValue`, `Actor.pushData`, `KeyValueStore.getPublicUrl`, `Actor.charge`, `Actor.getChargingManager`, `Actor.setStatusMessage`), `apify-client` 3 per lo script delle run reali, `zod` 4 per lo schema del riepilogo. L'Apify CLI per costruire l'actor si usa con `npx apify-cli`, senza aggiungerla alle dipendenze.

**Storage**: store e dataset predefiniti della run (`report.html`, `places.json`, un elemento nel dataset). Lo store `gmaps-report-usage` della mappa non cambia. Sull'account di Marco, due dataset con nome per le fixture (`gmaps-report-fixture-milano`, `gmaps-report-fixture-new-york`).

**Testing**: Vitest con `OutputStore` e `Charger` simulati (registrano scritture e addebiti in memoria). Test della pipeline completa sulle due fixture con LLM simulato. Un test di integrazione con l'SDK in locale e l'addebito simulato dell'SDK (`ACTOR_TEST_PAY_PER_EVENT`), senza rete. LLM, scraper e piattaforma sempre simulati nei test.

**Target Platform**: container Apify (`apify/actor-node:22`); console Apify per la scheda Output.

**Project Type**: modulo interno dell'actor (`src/output/`), modifiche a `src/pipeline.ts`, `src/main.ts`, `src/data/` (due campi di `Place`), `src/modules/` (campi del riepilogo nelle dichiarazioni delle tabelle), `.actor/`; uno script per le run reali.

**Performance Goals**: fase 8 sotto 2 s con 2.000 attività, escluse le scritture su rete; controllo del limite di spesa sotto 10 s anche nel caso di arresto (SC-003); run reale da 100 attività in modalità dataset sotto 3 minuti (SC-006).

**Constraints**: riepilogo < 20 KB (SC-004); `places.json` < 8 MB, sotto il limite di 9 MB per record dello store; nessun evento prima del salvataggio; nessun testo dell'LLM nel riepilogo né in `places.json`.

**Scale/Scope**: fino a 2.000 righe lette e 1.000 attività analizzate (massimo di `maxPlaces`); 2 eventi; 3 output; 13 run reali.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Riepilogo e dettaglio sono costruiti dal codice dai risultati dei moduli. Nessuna chiamata LLM nuova. La prova reale misura token e costo già registrati dalla 004 | ✅ |
| II. Validare prima, addebitare dopo | Nessun evento prima del salvataggio dei tre output. Il controllo del limite di spesa avviene prima dell'acquisizione e termina senza addebito. Gli eventi automatici della piattaforma (`apify-actor-start`, `apify-default-dataset-item`) non vanno nella configurazione dei prezzi (vincolo per la 010) | ✅ |
| III. Dati estratti non fidati | Il riepilogo contiene solo campi dati con schema chiuso. I testi estratti sono troncati e messi solo in campi dati, mai in campi descrittivi. Le note portano solo codice e messaggio fisso, senza i testi generati dall'LLM | ✅ |
| IV. Test sui dati reali | Pipeline completa sulle due fixture reali con LLM, store e addebito simulati. La run reale verifica il prodotto fuori dai test | ✅ |
| V. Moduli piccoli, catalogo esplicito | Il riepilogo usa le metriche di testata già dichiarate (004). I campi del riepilogo e la chiave per attività sono aggiunte compatibili alle dichiarazioni delle tabelle, così i moduli 007–009 li ottengono senza codice nuovo in `src/output/` | ✅ |
| VI. Costi prevedibili | Il limite di spesa dell'utente riduce `maxPlaces` prima di qualsiasi lavoro. Le run reali hanno una stima di costo prima del lancio e i costi misurati vanno in un documento per la 010 | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: i due campi nuovi di `Place` (`address`, `mapsUrl`) sono testi estratti e finiscono solo in `places.json`; non arrivano all'LLM né al riepilogo. ✅

## Project Structure

### Documentation (this feature)

```text
specs/006-report-output/
├── spec.md
├── plan.md              # questo file
├── research.md          # R1–R9
├── data-model.md        # RunSummary, PlacesDetail, ChargePlan, SpendingCap, RealRunOutcome
├── quickstart.md        # verifica locale e run reali
├── contracts/
│   └── output.md        # record dello store, elemento del dataset, eventi, messaggio di stato
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/
├── output/
│   ├── index.ts         # deliverReport(): fase 8 (salvataggio → riepilogo → addebito → stato)
│   ├── store.ts         # OutputStore: interfaccia e implementazione Apify (setValue, pushData, getPublicUrl)
│   ├── summary.ts       # buildSummary() e schema Zod del riepilogo (versione 1)
│   ├── details.ts       # buildPlacesDetail(): places.json
│   ├── charge.ts        # Charger: interfaccia, implementazione Apify, piano di addebito, eventi già addebitati
│   ├── budget.ts        # spendingCap(): attività coperte dal limite di spesa (fase 1b)
│   └── constants.ts     # nomi dei record e degli eventi, limiti di peso e di troncamento
├── pipeline.ts          # fase 1b prima dell'acquisizione, fase 8 dopo il rendering
├── main.ts              # crea OutputStore e Charger reali; via l'avviso "non ancora implementato"
├── data/normalize.ts    # Place: address, mapsUrl (nullable)
└── modules/types.ts     # TableDeclaration: summaryColumns, placeKey (facoltativi)

scripts/real-runs.ts     # PAGAMENTO: carica le fixture, lancia le 13 run, scrive docs/run-reali.md
test/output/             # summary, details, charge, budget, deliver; pipeline completa
.actor/                  # dataset_schema (vista summary estesa), actor.json (memoria)
docs/run-reali.md        # esiti e costi delle run reali (scritto dallo script, rivisto a mano)
```

**Structure Decision**: un modulo `src/output/` con lo stesso schema di `src/acquire/` (interfacce iniettate e implementazione Apify esclusa dai test unitari). La pipeline resta senza globali di Apify; `main.ts` collega le implementazioni reali.

## Fasi di lavoro

1. **Fondamenta**: costanti, schema del riepilogo e di `places.json`, interfacce `OutputStore` e `Charger` con le versioni simulate per i test; campi `address` e `mapsUrl` in `Place`; `summaryColumns` e `placeKey` nelle dichiarazioni delle tabelle (`leads.all`).
2. **US1 e US2** (P1): salvataggio del report, riepilogo, link firmati, messaggio di stato, schema del dataset.
3. **US3** (P1): limite di spesa (fase 1b), piano di addebito, eventi già addebitati, errori dell'addebito; test con l'addebito simulato dell'SDK.
4. **US4** (P2): `places.json`.
5. **Pipeline e main**: fase 8 collegata, log di fine run (pesi, eventi, durate), test della run completa sulle due fixture.
6. **US5** (P2), dopo il via di Marco su costo e accesso: script delle run reali, build privata sull'account di Marco, 13 run, verifica della scheda Output, `docs/run-reali.md` con SC-005 della 004 e i costi.
7. **Chiusura**: aggiornamento di `docs/requisiti.md` (O4, M1, M2 decisi; T5 fatto), `docs/stato-progetto.md`, PR verso `main`.

## Complexity Tracking

Nessuna violazione da giustificare.
