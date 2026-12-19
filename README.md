# Google Maps Market Report

Actor Apify che trasforma i dati del Google Maps Scraper in un report interattivo generato con AI: zone poco servite, lead da contattare per primi, fasce orarie scoperte.

> Stato: in sviluppo. Il README pubblico per lo Store verrà scritto prima del lancio.

## Sviluppo

```bash
npm ci
npm run check
npm run start:dev
```

Il progetto segue [spec-kit](https://github.com/github/spec-kit): principi in `.specify/memory/constitution.md`, requisiti in `docs/requisiti.md`, specifiche in `specs/`.

## Mappa con sfondo stradale (facoltativa)

Spenta per impostazione: i report mostrano le attività su sfondo neutro. Per accenderla, variabili d'ambiente dell'actor (segrete dove indicato):

| Variabile                  | Valore                                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------- |
| `REPORT_MAP_TILES`         | `on` per accendere, `off` (predefinito) per spegnere                                                  |
| `GEOAPIFY_API_KEY`         | Chiave Geoapify (segreta)                                                                             |
| `REPORT_MAP_USAGE_TOKEN`   | Token Apify del gestore, per il contatore giornaliero dei crediti (segreto)                           |
| `REPORT_MAP_DAILY_CREDITS` | Tetto giornaliero di crediti su tutte le run, predefinito 2500; oltre il tetto lo sfondo torna neutro |

Ogni report usa al massimo 6 crediti; a Geoapify vanno solo zoom e numeri delle tessere, mai i dati delle attività.

## Privacy

To improve the service, each run saves one anonymous record in the developer's Apify account:

- **What is saved**: your question and your search terms and location, with e-mail addresses and phone numbers removed and links cut to their domain; the language of the report; how many places were analyzed; which analyses ran and with which settings; whether the run succeeded or why it stopped; durations, AI usage and cost, and the events charged.
- **What is never saved**: your Apify account, user or run IDs, your dataset IDs, the places found (names, addresses, phone numbers, reviews), the report itself or its links.
- **How long**: 6 months, then the records are deleted automatically.
- **Who sees it**: only the developer of this Actor. The records are not sold or shared.

## Registrazione anonima (spec 013)

Accesa solo con le variabili d'ambiente dell'actor; senza, nessuna scrittura. Un record per run nel dataset con nome del mese (`gmaps-report-telemetry-AAAA-MM`) sull'account del gestore; dettagli in `specs/013-query-telemetry/`.

| Variabile                           | Valore                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `REPORT_TELEMETRY`                  | `on` per accendere, `off` (predefinito) per spegnere                               |
| `REPORT_TELEMETRY_TOKEN`            | Token Apify del gestore con permessi limitati, solo "Create" sui dataset (segreto) |
| `REPORT_TELEMETRY_DATASET_PREFIX`   | Prefisso dei dataset, predefinito `gmaps-report-telemetry`                         |
| `REPORT_TELEMETRY_OPERATOR_USER_ID` | User id del gestore: le sue run sono marcate come "run dell'operatore" nei record  |

Cancellazione dopo 6 mesi: actor privato `actors/telemetry-cleanup` (con lo stesso token segreto), avviato da una pianificazione mensile. Lettura: `npx tsx scripts/telemetry-report.ts --from AAAA-MM`.
