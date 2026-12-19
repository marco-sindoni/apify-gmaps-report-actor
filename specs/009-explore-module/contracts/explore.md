# Contratto: modulo `explore`

## Chiavi dei dati (per `Query("get_report_data", {key})` e i segnaposto)

Con il nome dell'esecuzione `explore` (o quello in `as`):

| Chiave | Contenuto |
|---|---|
| `explore.groups` | righe `GroupRow` (vuota con `groupBy: none`) |
| `explore.places` | righe `PlaceRow` (vuota con raggruppamento) |
| `explore.byGroup` | aggregato `{ key, label, count }` |
| `explore.metrics.<nome>` | metriche di `data-model.md` |
| `explore.params.<nome>` | impostazioni usate (004, FR-011) |
| `explore.notes` | note |

`explore.matches` è interna: non è descritta al compositore e non si legge dalle impaginazioni.

## Descrizione per il compositore (forma, testo definitivo nel codice)

```json
{
  "id": "explore",
  "title": "Explore: filter, group, sort",
  "description": "Fallback for simple questions no other module answers: filter places, group them by one field (or list them), sort. Never use it instead of leads, density or hours.",
  "questions": ["How many pharmacies per postal code?", "Which categories have the best average rating?", "Places with 1,000+ reviews and a rating below 4"],
  "available": true,
  "params": { "...": "da describeParams" },
  "tables": [{ "key": "explore.groups", "columns": ["rank", "label", "count", "..."] }, { "key": "explore.places", "columns": ["..."] }],
  "aggregates": ["explore.byGroup"],
  "metrics": { "matchedPlaces": "Places that pass the filters", "...": "..." }
}
```

Obiettivo: ≤ 900 token stimati per la voce di `explore`; descrizione del catalogo ≤ 3.300 (`CATALOG_TOKEN_CAP`), chiamata di scelta ≤ 6.000 (`SELECT_INPUT_CAP`) con 40 categorie.

## Rifiuti del catalogo (esempi di messaggio)

- `groupBy: "city"` → `Invalid settings for module "explore": groupBy: Invalid option: expected one of "category"|"postalCode"|…`
- `sortBy: "avgRating"` con `groupBy: "none"` → `sortBy "avgRating" needs a grouping; for a list use rating, reviews or name.`
- `rating: { atLeast: 4.5, below: 4 }` → `rating.below: atLeast must be lower than below` (soglie raggruppate dopo le run reali, vedi data-model.md)

## Impaginazione di riserva

Card del modulo: titolo, indicatori di testata (`matchedPlaces`, `matchedShare`, `avgRating`, `groupCount`), poi:

- con gruppi: `HorizontalBarChart(byGroup.label, [Series(<"Attività"/"Places">, byGroup.count)])` e `Table` di `groups`;
- senza gruppi: `Table` di `places` e `PlaceMap(places)`;
- note.

Le tabelle `emptyByDesign` vuote non compaiono. Testi fissi in italiano o inglese secondo la lingua del report.

## Testi fissi nella pagina

| Codice | en | it |
|---|---|---|
| `ratingBelow3` | Below 3 | Sotto 3 |
| `rating3` | 3–3.9 | 3–3,9 |
| `rating4` | 4–4.4 | 4–4,4 |
| `rating45` | 4.5–5 | 4,5–5 |
| `notGiven` | Not given | Non indicato |
| `reviews0` | No reviews | Nessuna recensione |
| `reviews1` | 1–9 | 1–9 |
| `reviews10` | 10–99 | 10–99 |
| `reviews100` | 100–999 | 100–999 |
| `reviews1000` | 1,000+ | 1.000+ |
| `yes` / `no` | Yes / No | Sì / No |
| `others` | Others | Altri |

Celle booleane di tutte le tabelle: "Yes"/"No" o "Sì"/"No".

## Output (006)

- Riepilogo: `keyFindings` con le quattro metriche di testata; `topRows` per `groups` (`rank`, `label`, `count`, `avgRating`) e `places` (`rank`, `name`, `category`, `rating`, `reviewsCount`), la tabella vuota con `rows: []`.
- `places.json`: per ogni attività `results.<runId> = { matched, rank }`.
- Eventi: invariati (`report` + `place-analyzed`, anche quando gira solo `explore`).
