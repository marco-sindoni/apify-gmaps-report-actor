# Implementation Plan: Validazione e normalizzazione dei dati

**Branch**: `001-data-validation` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Una funzione pura `validateAndNormalize(rows, { maxPlaces })` riceve le righe del Google Maps Scraper e restituisce o un rifiuto motivato (senza alcun effetto collaterale, quindi senza addebiti) o l'elenco delle attività normalizzate con un riepilogo di qualità e i moduli di analisi eseguibili. Il cuore tecnico è un piccolo parser degli orari (italiano e inglese) che produce una griglia settimanale in minuti. Nessuna rete, nessun LLM, nessuna dipendenza nuova.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: Zod 4 (schemi e tipi). Nessuna nuova dipendenza.

**Storage**: N/A (funzione pura in memoria; la lettura del dataset Apify è nella spec 002)

**Testing**: Vitest; fixture reale `test/fixtures/milano-ristoranti-farmacie.json` più fixture sintetiche in `test/fixtures/synthetic/`

**Target Platform**: container Apify (`apify/actor-node:22`), Linux

**Project Type**: libreria interna dell'actor (modulo `src/data/`)

**Performance Goals**: 1.000 attività validate e normalizzate in meno di 5 s (SC-004); atteso molto meno (lavoro lineare in memoria)

**Constraints**: nessuna rete, nessuna eccezione per dati sbagliati (solo per bug), testi del dataset mai trasformati

**Scale/Scope**: fino a 1.000 attività per run (massimo di `maxPlaces`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Nessuna chiamata LLM; il `DatasetProfile` (solo coperture e lingua) è il dato pensato per essere passato all'LLM in seguito | ✅ |
| II. Validare prima, addebitare dopo | Campione controllato prima di tutto; rifiuto come valore di ritorno, nessun effetto collaterale; moduli eseguibili decisi dalla copertura | ✅ |
| III. Dati estratti non fidati | Testi copiati come stringhe senza interpretazione; nessun HTML generato qui | ✅ |
| IV. Test sui dati reali | Fixture reale di Milano come test principale, fixture sintetiche per i casi rari, nessuna rete nei test | ✅ |
| V. Moduli piccoli, catalogo esplicito | File separati per campione, orari, normalizzazione, profilo, qualità; un'unica funzione d'ingresso | ✅ |
| VI. Costi prevedibili | Rispetto di `maxPlaces` (FR-018) | ✅ |

Nessuna violazione: la sezione Complexity Tracking non serve.

**Ricontrollo dopo la Fase 1**: il design (vedi data-model e contratto) non introduce dipendenze, rete o LLM. ✅

## Project Structure

### Documentation (this feature)

```text
specs/001-data-validation/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── validate-and-normalize.md
└── tasks.md             # da /speckit-tasks
```

### Source Code (repository root)

```text
src/data/
├── index.ts             # validateAndNormalize(): punto d'ingresso pubblico
├── thresholds.ts        # tutte le soglie in un posto (campione, 80%, minimo 5, moduli)
├── raw-schema.ts        # schema Zod della riga grezza (minimo + campi facoltativi)
├── sample-check.ts      # controllo del campione, motivi di rifiuto
├── language.ts          # rilevamento lingua (campo language, poi nomi dei giorni)
├── hours/
│   ├── days.ts          # nomi dei giorni it/en → indice 0..6
│   ├── parse-day.ts     # testo di un giorno → DayHours (o intervallo oltre mezzanotte)
│   └── parse-week.ts    # elenco {day, hours} → WeekHours, con riporto al giorno dopo
├── normalize.ts         # RawPlace → Place, esclusioni, duplicati, limite
├── profile.ts           # coperture dei campi + moduli eseguibili
├── quality.ts           # QualityReport
└── types.ts             # tipi derivati dagli schemi

scripts/
└── validate-file.ts     # prova manuale: stampa esito e riepilogo di un file JSON

test/
├── fixtures/
│   ├── milano-ristoranti-farmacie.json
│   └── synthetic/       # en (AM/PM), non Google Maps, malformate, chiuse, duplicati, oltre mezzanotte
└── data/
    ├── milano.test.ts
    ├── hours.test.ts
    ├── reject.test.ts
    ├── normalize.test.ts
    ├── modules.test.ts
    └── performance.test.ts
```

**Structure Decision**: progetto singolo; il nuovo codice vive in `src/data/`, una cartella per fase della pipeline come le successive (`src/modules/`, `src/report/`…). `main.ts` non viene modificato: l'integrazione è nella spec 006.

## Rischi e verifiche aperte

- **Formato inglese degli orari**: dedotto dalla documentazione (`11 AM to 9:30 PM`), non ancora da dati reali. Mitigazione: fixture sintetica ora; prima della spec 002, una run di prova dello scraper con lingua inglese per sostituirla con dati reali.
- **Soglie**: valori iniziali (spec, Assumptions), centralizzati in `thresholds.ts` per poterli cambiare senza toccare la logica.
