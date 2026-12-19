# Prova reale della telemetria (spec 013)

Data: 2026-12-19, con l'ok di Marco. Actor privato `google-maps-market-report` (build 0.1.32) sull'account del gestore, variabili `REPORT_TELEMETRY=on`, `REPORT_TELEMETRY_TOKEN` (token con permessi limitati: solo "Create" sui dataset, segreto) e `REPORT_TELEMETRY_OPERATOR_USER_ID`.

## Run

| Run | Ingresso | Esito della run | Record |
|---|---|---|---|
| Domanda 1 | dataset Milano, "farmacie senza sito web" | riuscita, impaginazione `llm-repaired` | `delivered` / `done`, modulo `leads`, costo LLM 0,0017 $ |
| Ricerca | pizza @ Bergamo, 20 attività | riuscita, impaginazione `llm` | `delivered` / `done`, moduli `leads`, `density`, `hours`, sorgente con termini e località |
| Rifiuto | dataset inesistente, "farmacie aperte la notte, chiamami al 333 1234567" | fallita senza addebito | `rejected` / `acquire` / `dataset-not-found`, domanda con `[phone]`, nessun ID del dataset |

Dettaglio delle prime due in `docs/run-reali-2026-12-19-domande-1-21.md`.

## Verifiche

- Un record per run nel dataset `gmaps-report-telemetry-2026-12`, tutti con `operatorRun: true` e `actorVersion` uguale al numero di build.
- Il token limitato crea il dataset del mese e ci riscrive nelle run successive (`getOrCreate` su un nome esistente funziona): il rischio del plan è chiuso.
- Nessun avviso "Telemetry not saved" nei log; durata della scrittura non visibile nei tempi della run.
- Numero di telefono oscurato, nessun ID di run, utente o dataset nei record.
- `scripts/telemetry-report.ts --from 2026-12` legge i record con il token di Marco.

## Pulizia automatica

- Actor privato `gmaps-report-telemetry-cleanup` pubblicato (build 0.1.2) con lo stesso token limitato come variabile segreta.
- Prima versione: elencava i dataset con il token della run e falliva con 403 (`insufficient-permissions`), perché gli actor nuovi girano con permessi limitati. Corretta senza dare permessi pieni: l'actor prova a cancellare per nome i mesi scaduti (da M−6 a M−35) con il token limitato, che ha pieno accesso solo ai dataset che ha creato.
- Prova: dataset di prova `gmaps-report-telemetry-probe-2026-05` creato con il token limitato, poi l'actor avviato con il prefisso `gmaps-report-telemetry-probe`: "Deleted 1 expired telemetry dataset(s)", dataset sparito. Avvio con il prefisso vero: nessun mese scaduto, run verde.
- Pianificazione Apify `gmaps-report-telemetry-cleanup`: `0 3 1 * *`, Europe/Rome, attiva; prossimo avvio 2027-01-01 03:00.

## Costo

Circa 0,09 $ in tutto: scraper della ricerca 0,08 $, run e LLM circa 0,005 $, build e run di pulizia meno di 0,001 $. La telemetria in sé costa meno di 0,0001 $ per run.
