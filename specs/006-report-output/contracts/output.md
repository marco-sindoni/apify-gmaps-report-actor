# Contratto: output della run

Ciò che un utente, un agente o la console vedono di una run riuscita. Cambiare un nome o un campo qui è un cambio di versione.

## Store predefinito della run

| Chiave | Tipo di contenuto | Contenuto |
|---|---|---|
| `report.html` | `text/html; charset=utf-8` | il documento della 005, identico byte per byte |
| `places.json` | `application/json` | `PlacesDetail` versione 1 ([data-model.md](../data-model.md#placesdetail-placesjson-versione-1)) |
| `APIFY_ACTOR_CHARGING_STATE` | JSON | gestito dall'SDK (conteggio degli eventi fra i riavvii), non nostro |

## Dataset predefinito

Un solo elemento: `RunSummary` versione 1 ([data-model.md](../data-model.md#runsummary-riepilogo-versione-1)). Esempio ridotto:

```json
{
  "formatVersion": 1,
  "query": "Which steak houses have no website?",
  "language": "en",
  "source": { "kind": "dataset", "datasetId": "aBc123" },
  "placesAnalyzed": 100,
  "places": { "rowsRead": 100, "invalid": 0, "permanentlyClosed": 0, "temporarilyClosed": 0, "duplicates": 0, "overLimit": 0 },
  "limitReduced": null,
  "modules": [{ "runId": "leads", "module": "leads", "params": { "categories": ["Steak house"], "gaps": ["noWebsite"] } }],
  "layout": "llm",
  "keyFindings": [{ "runId": "leads", "metric": "leadCount", "label": "Leads", "value": 4 }],
  "topRows": [{ "runId": "leads", "table": "all", "rows": [{ "rank": 1, "name": "…", "category": "Steak house", "score": 72, "gaps": ["noWebsite"], "contact": "phone", "rating": 4.1, "reviewsCount": 310 }] }],
  "notes": [],
  "reportUrl": "https://api.apify.com/v2/key-value-stores/…/records/report.html",
  "detailsUrl": "https://api.apify.com/v2/key-value-stores/…/records/places.json",
  "generatedAt": "2026-12-20T10:00:00.000Z",
  "retention": "Links work as long as this run's storage is kept (data retention of your Apify plan)."
}
```

Una run fallita non scrive nulla nel dataset.

## Eventi a pagamento

| Evento | Quantità per run | Quando |
|---|---|---|
| `report` | 1 | dopo il salvataggio dei tre output |
| `place-analyzed` | attività analizzate (0 se nessun modulo ha girato) | subito dopo `report` |

Nessun altro evento. Prezzi e titoli degli eventi si fissano nella configurazione della monetizzazione (010); `apify-actor-start` e `apify-default-dataset-item` non si usano.

## Messaggio di stato

- riuscita: `Report ready: <n> places analyzed. <reportUrl>`
- limite insufficiente: `Your maximum cost per run (<X> $) does not cover a report with at least 10 places: set it to at least <Y> $.`
- altri fallimenti: il messaggio già previsto dalle spec 001–005.

## Output schema e vista del dataset

`output_schema.json` resta com'è (report, riepilogo, dettaglio). La vista `summary` di `dataset_schema.json` mostra `query`, `placesAnalyzed`, `keyFindings`, `reportUrl`, `detailsUrl`.
