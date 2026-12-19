# Contratto: limite di spesa con lo scraper (FR-006–FR-008)

## Fase 1b, modalità autonoma

Ingressi: prezzi del gestore degli addebiti (livello del cliente), limite `ACTOR_MAX_TOTAL_CHARGE_USD`, già addebitato, `maxPlaces`, numero dei termini di ricerca, `ScraperPrice`.

| Caso | Esito |
|---|---|
| nessun limite o actor non a eventi | come oggi: nessuna riduzione, run dello scraper senza limite |
| il limite copre `maxPlaces` | `none`, run dello scraper con `maxTotalChargeUsd = scraperBudgetUsd` |
| il limite copre da 10 a `maxPlaces − 1` attività | `reduced`, `maxPlaces` applicato ridotto, nota nel report e nel riepilogo, limite alla run dello scraper |
| il limite copre meno di 10 attività | `insufficient`: fallimento prima dello scraper, nessun addebito, messaggio sotto |

Modalità da dataset: invariata (spec 006), nessuna quota per lo scraper.

## Messaggi (inglese, rivolti a persone e agenti)

- Riduzione (log e nota): `Maximum places reduced from {requested} to {applied} so that the Google Maps Scraper run and this report together stay within your maximum cost per run ({limit} $).`
- Limite insufficiente: `Your maximum cost per run ({limit} $) does not cover the Google Maps Scraper run and a report with at least 10 places: set it to at least {required} $.`
- Prezzo dello scraper non letto (solo log): `Could not read the Google Maps Scraper price list; using the highest known price ({price} $ per place) to reserve the budget.`

## Run dello scraper

`Actor.call('compass/crawler-google-places', input, { abortWithParent: true, timeout, maxTotalChargeUsd })` con `maxTotalChargeUsd` presente solo quando c'è un limite. Se lo scraper termina per il limite, le attività ottenute si analizzano come oggi (spec 002: meno attività del richiesto).

## Riepilogo e telemetria

Il campo della riduzione per limite di spesa già presente (006, 013) resta invariato nella forma (`requested`, `applied`); il motivo copre anche la quota dello scraper. Nessun campo nuovo nel riepilogo v1.
