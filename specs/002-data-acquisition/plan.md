# Implementation Plan: Acquisizione dei dati

**Branch**: `002-data-acquisition` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Status**: Approvato (2026-12-13)

## Summary

Un modulo `src/acquire/` trasforma l'input dell'actor in una richiesta di acquisizione e la esegue in una delle due modalità. In modalità ricerca lancia il Google Maps Scraper come run figlia (inglese, limite ripartito tra i termini, niente pagina di dettaglio né add-on, chiuse saltate, interrotto insieme alla nostra run) e ne legge al massimo `maxPlaces` righe. In modalità dataset legge un dataset esistente fino a `min(2 × maxPlaces, 2000)` righe. Restituisce le righe intatte più l'origine dei dati, oppure un errore motivato, senza mai addebitare. Tutta la parte che parla con Apify sta dietro un'interfaccia `ApifyGateway`, così i test girano con le fixture reali e senza rete. `main.ts` viene collegato fino alla validazione della 001, per poter fare la prova reale.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: SDK `apify` 4.0.0 (già presente: `Actor.call` con `abortWithParent`, `Actor.apifyClient`, `Actor.configuration.timeoutAt`), Zod 4. Nessuna nuova dipendenza.

**Storage**: dataset Apify (lettura del dataset dell'utente o di quello prodotto dallo scraper); nessuna scrittura in questa specifica.

**Testing**: Vitest con un finto `ApifyGateway` che serve `test/fixtures/new-york-restaurants.json` e `milano-ristoranti-farmacie.json`; nessuna rete, nessuna run reale nei test.

**Target Platform**: container Apify (`apify/actor-node:22`), Linux

**Project Type**: modulo interno dell'actor (`src/acquire/`) più collegamento in `src/main.ts`

**Performance Goals**: acquisizione di 100 posti in meno di 10 minuti (SC-004), dominata dallo scraper; la parte nostra è trascurabile.

**Constraints**: nessun addebito; scraper interrotto con la nostra run; tempo dello scraper entro il tempo rimasto meno 120 s; tetti sulle righe lette.

**Scale/Scope**: fino a 1.000 posti in ricerca, fino a 2.000 righe lette in modalità dataset.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Nessuna chiamata LLM | ✅ |
| II. Validare prima, addebitare dopo | L'acquisizione non addebita mai; le righe vanno alla 001 anche quando le raccoglie l'actor stesso; errori d'input prima di lanciare lo scraper | ✅ |
| III. Dati estratti non fidati | Termini, località e righe trattati come dati, passati senza interpretazione; l'origine dei dati va mostrata con escape (spec 005) | ✅ |
| IV. Test sui dati reali | Scraper e dataset simulati con le due fixture reali; nessuna rete nei test | ✅ |
| V. Moduli piccoli | Un modulo per fase (`src/acquire/`), funzioni pure per input, input dello scraper e origine; un solo punto con effetti (il gateway) | ✅ |
| VI. Costi prevedibili | Limite ripartito tra i termini e righe troncate al limite; niente add-on a pagamento né pagina di dettaglio; chiuse saltate; scraper interrotto con la run | ✅ |

Nessuna violazione: la sezione Complexity Tracking non serve.

**Ricontrollo dopo la Fase 1**: il design (data model e contratto) non aggiunge dipendenze né LLM; l'unico punto con rete è `createApifyGateway`, escluso dai test. ✅

## Project Structure

### Documentation (this feature)

```text
specs/002-data-acquisition/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── acquire.md
└── tasks.md             # da /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── input.ts             # esteso: termini ripuliti, località obbligatoria con i termini, messaggi leggibili
├── main.ts              # collegato: input → acquire → validateAndNormalize → log (niente addebito)
└── acquire/
    ├── index.ts         # acquire(): punto d'ingresso pubblico, API del contratto
    ├── constants.ts     # ID dello scraper, tempi, tetti
    ├── request.ts       # ActorInput → AcquisitionRequest
    ├── scraper-input.ts # SearchRequest → ScraperInput (funzione pura)
    ├── search.ts        # modalità ricerca
    ├── dataset.ts       # modalità dataset
    ├── provenance.ts    # DataProvenance (anche dai campi delle righe)
    ├── gateway.ts       # interfaccia ApifyGateway + implementazione reale sull'SDK
    └── types.ts

.actor/input_schema.json # descrizioni aggiornate (limite totale, località obbligatoria con i termini)

test/
├── input.test.ts        # esteso
└── acquire/
    ├── fake-gateway.ts  # finto gateway: fixture reali, stati della run configurabili, registro chiamate
    ├── scraper-input.test.ts
    ├── search.test.ts
    ├── dataset.test.ts
    └── pipeline.test.ts # fixture di New York dallo scraper finto fino a validateAndNormalize
```

**Structure Decision**: progetto singolo; il nuovo codice vive in `src/acquire/`, accanto a `src/data/` della 001. A differenza della 001, `main.ts` viene collegato (input, acquisizione, validazione, log), perché senza non si può fare la prova reale di SC-004; il resto della pipeline e l'addebito restano alle spec 003–010.

## Rischi e verifiche aperte

- **Chi paga lo scraper**: dedotto dalla documentazione (research R3), non scritto in modo esplicito. Si verifica nella prova reale del quickstart e del tutto con il requisito T4.
- **Interruzioni forzate**: `abortWithParent` non copre un'interruzione forzata, un timeout o un crash della nostra run; in quei casi lo scraper continua fino al suo timeout (al massimo 15 minuti). Il timeout dato allo scraper limita il danno.
- **Parametri dello scraper**: presi dallo schema pubblico di oggi; se compass li cambia, la 001 se ne accorge sui dati (principio II). I valori stanno in un'unica funzione pura con test.
- **Prova reale**: costa poco (100 posti, meno di 1 $), ma è a pagamento: si fa solo con l'ok di Marco, a fine implementazione.
