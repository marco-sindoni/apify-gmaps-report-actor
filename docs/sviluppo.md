# Sviluppo

Istruzioni per chi sviluppa l'actor (il README alla radice è la pagina dello Store, in inglese). Vedi anche `CLAUDE.md`, i principi in `.specify/memory/constitution.md` e i requisiti in `docs/requisiti.md`.

## Comandi

```bash
npm ci
npm run check
npm run start:dev
```

Il progetto segue [spec-kit](https://github.com/github/spec-kit): principi in `.specify/memory/constitution.md`, requisiti in `docs/requisiti.md`, specifiche in `specs/`.

## Mappa con sfondo stradale (spec 014)

Accesa per impostazione, gratis e senza account: durante la run l'actor scarica da OpenFreeMap (`tiles.openfreemap.org`) le tessere vettoriali dell'area delle mappe (di solito 2–6, al massimo 24, 4 richieste in parallelo, User-Agent `gmaps-market-report/<build> (Apify Actor)`), le disegna in un unico SVG (stile chiaro Positron: strade, acqua, verde, nomi) e lo incorpora nel report. A OpenFreeMap vanno solo livello e numeri delle tessere, mai dati delle attività.

| Variabile          | Valore                                                                 |
| ------------------ | ---------------------------------------------------------------------- |
| `REPORT_MAP_TILES` | `on` o assente (predefinito): accesa; `off`: spenta, nessuna richiesta |

Se OpenFreeMap non risponde entro 20 s, risponde in modo inatteso o il disegno supera 700 KB anche col dettaglio ridotto, la mappa usa lo sfondo neutro con una nota al lettore. Le vecchie variabili di Geoapify (`GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN`, `REPORT_MAP_DAILY_CREDITS`) sono ignorate e si possono togliere dall'actor.

Tessere dei test: `test/fixtures/map-tiles/` (Milano e New York, versione dei dati in `tilejson.json`), rigenerabili con `npx tsx scripts/fetch-map-fixtures.ts` (dal cloud: `--on-apify --confirm-paid-run`, meno di 0,001 $). Anteprime con la mappa: `npx tsx scripts/render-preview.ts --map-fixtures`.

## Registrazione anonima (spec 013)

Accesa solo con le variabili d'ambiente dell'actor; senza, nessuna scrittura. Un record per run nel dataset con nome del mese (`gmaps-report-telemetry-AAAA-MM`) sull'account del gestore; dettagli in `specs/013-query-telemetry/`.

| Variabile                           | Valore                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `REPORT_TELEMETRY`                  | `on` per accendere, `off` (predefinito) per spegnere                               |
| `REPORT_TELEMETRY_TOKEN`            | Token Apify del gestore con permessi limitati, solo "Create" sui dataset (segreto) |
| `REPORT_TELEMETRY_DATASET_PREFIX`   | Prefisso dei dataset, predefinito `gmaps-report-telemetry`                         |
| `REPORT_TELEMETRY_OPERATOR_USER_ID` | User id del gestore: le sue run sono marcate come "run dell'operatore" nei record  |

Cancellazione dopo 6 mesi: actor privato `actors/telemetry-cleanup` (con lo stesso token segreto), avviato da una pianificazione mensile. Lettura: `npx tsx scripts/telemetry-report.ts --from AAAA-MM`.

## Prezzi

Listino di riferimento in `scripts/pricing/prices.ts`; dopo un cambio di prezzo nella console aggiornare il file e rigenerare le tabelle di `docs/prezzi.md` e `README.md` con `npx tsx scripts/pricing/build-tables.ts` (un test controlla che siano aggiornate). Passi di pubblicazione in `docs/lancio.md`.
