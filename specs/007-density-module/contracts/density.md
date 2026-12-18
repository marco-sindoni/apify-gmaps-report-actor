# Contract: modulo `density` e componente `ZoneMap`

## Catalogo

- `id`: `density`; `requires`: `['location']`; disponibilità dalla 001 (coordinate ≥ 90%), invariata.
- Chiavi dei dati servite a `get_report_data` (O8, O9):
  - `density.zones`, `density.ranking`, `density.gaps` (tabelle);
  - `density.byZone` (aggregato);
  - `density.metrics.<nome>` (metriche di [data-model.md](../data-model.md#metriche));
  - `density.notes`, `density.params`.
- `density.placeZones` è interna: non compare nella descrizione per il compositore né fra le chiavi ammesse nell'impaginazione; la legge solo `places.json`.
- Con un secondo run (`as: "density2"`) le chiavi usano il nome del run, come per `leads`.

## Descrizione per il compositore (estratto atteso)

```json
{
  "id": "density",
  "title": "Underserved zones",
  "description": "Splits the area into equal square zones, counts places per zone and ranks zones that look underserved compared with the rest of the area: many reviews per place, or many other businesses and few of the searched category. Relative measure, no population data.",
  "questions": ["Where should I open a new shop?", "Which areas have few pharmacies?", "Where are restaurants concentrated?", "Which neighborhood has the fewest gyms?"],
  "params": { "categories": "...", "cellSizeMeters": "...", "topK": "..." },
  "tables": [
    { "key": "density.zones", "columns": ["ref", "label", "places", "offer", "..."] },
    { "key": "density.ranking", "columns": ["rank", "ref", "label", "score", "reasons", "..."] },
    { "key": "density.gaps", "columns": ["ref", "populatedNeighbors", "..."] }
  ],
  "aggregates": ["density.byZone"]
}
```

I testi esatti si fissano nell'implementazione, entro `CATALOG_TOKEN_CAP`.

## `ZoneMap`

Firma OpenUI (posizionale): `ZoneMap(rows, value, caption?)`.

| Prop | Tipo | Regola |
|---|---|---|
| `rows` | Query di una tabella intera | la tabella dichiara `south`, `west`, `north`, `east`, `label` |
| `value` | string | nome di una colonna numerica (con `format`) della stessa tabella |
| `caption` | string, facoltativa | testo libero dell'LLM, sottoposto a escape |

Esempio: `zq = Query("get_report_data", {key: "density.ranking"}, [])` poi `ZoneMap(zq, "score", "Underserved zones")`.

Errori di validazione (004), in inglese, con le alternative ammesse:

- `ZoneMap needs a whole table Query with south, west, north and east columns, e.g. ZoneMap(q, "score") with q reading one of: density.zones, density.ranking, density.gaps.`
- `ZoneMap value "<v>" is not a numeric column of <key>: use one of: places, offer, offerDensity, score, ...`

Comportamento nella pagina:

- una cella per riga con confini validi; righe senza confini validi non disegnate e contate nella didascalia, come in `PlaceMap`;
- 5 classi a intervalli uguali fra minimo e massimo dei valori non nulli (una classe sola se sono tutti uguali); valori `null` in grigio tratteggiato con la voce "zona non giudicabile" in legenda;
- legenda con i limiti delle classi formattati secondo il formato della colonna e la lingua del report;
- nome della zona e valore formattato al passaggio del mouse (`<title>`) e nella didascalia al tocco;
- stessi controlli di ingrandimento e trascinamento e stessa mappa di sfondo di `PlaceMap`; con sfondo neutro, la stessa nota.

## Riepilogo e dettaglio (006)

- `keyFindings`: le quattro metriche di testata.
- `topRows["density.ranking"]`: prime 5 righe con `summaryColumns`; `reasons` come soli codici; `label` troncato come gli altri testi estratti.
- `places.json`: per ogni attività `results.density.zone` (riferimento o `null`), più i nuovi campi `postalCode` e `neighborhood` di `Place`.
- Eventi a pagamento invariati.
