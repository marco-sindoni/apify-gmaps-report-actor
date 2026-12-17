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
