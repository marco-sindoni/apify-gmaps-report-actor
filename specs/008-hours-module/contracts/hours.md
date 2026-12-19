# Contract: modulo `hours`, componente `WeekGrid` e formati orari

## Catalogo

- `id`: `hours`; `requires`: `['hoursParsed']`; disponibilità dalla 001 (orari leggibili ≥ 50%, lingua it/en), invariata.
- Chiavi dei dati servite a `get_report_data` (O8, O9):
  - `hours.week`, `hours.bands`, `hours.coverers` (tabelle);
  - `hours.byDay` (aggregato);
  - `hours.metrics.<nome>` (metriche di [data-model.md](../data-model.md#metriche));
  - `hours.notes`, `hours.params`.
- `hours.placeHours` è interna: non compare nella descrizione per il compositore né fra le chiavi ammesse nell'impaginazione; la legge solo `places.json`.
- Con un secondo run (`as: "hours2"`) le chiavi usano il nome del run, come per gli altri moduli.

## Descrizione per il compositore (estratto atteso)

```json
{
  "id": "hours",
  "title": "Uncovered opening hours",
  "description": "Counts how many places are open in each hour of the week and ranks the time bands where the searched places are often closed: fewer open than on other days at the same hour, or other businesses open and few of the searched ones. Declared regular hours only. Days 0 = Monday; time bands are numbers with format weekband, shown through placeholders or tables, never written in text.",
  "questions": ["When are pharmacies closed?", "Which hours lack open restaurants?", "Who is open on Sunday?", "Should I open late in the evening?"],
  "params": { "categories": "...", "days": "...", "fromHour": "...", "toHour": "...", "topK": "..." },
  "tables": [
    { "key": "hours.week", "columns": ["day", "hour", "offerOpen", "offerShare", "..."] },
    { "key": "hours.bands", "columns": ["rank", "band", "score", "reasons", "..."] },
    { "key": "hours.coverers", "columns": ["name", "bandsCovered", "weeklyHours", "..."] }
  ],
  "aggregates": ["hours.byDay"]
}
```

I testi esatti si fissano nell'implementazione, entro `CATALOG_TOKEN_CAP` (2.400 con tre moduli).

## Formati `weekday`, `hour`, `weekband`

Nuovi valori di `NumberFormat`, accettati ovunque lo sono gli altri (colonne, metriche, segnaposto).

| Formato | Valore | it | en |
|---|---|---|---|
| `weekday` | 0–6 | "lun" … "dom" | "Mon" … "Sun" |
| `hour` | 0–24 | "8", "20", "24" | "8 AM", "8 PM", "12 AM" |
| `weekband` | `d1·10⁶ + d2·10⁴ + h1·10² + h2`, con `h2` fino a 30 per le fasce che passano la mezzanotte | "lun–ven 20–24", "dom 8–10", "sab 22–2" | "Mon–Fri 8 PM–12 AM", "Sun 8 AM–10 AM", "Sat 10 PM–2 AM" |

Valori non validi (giorno fuori 0–6, ore invertite, non interi) → "—", come i valori mancanti. Esempio di testo dell'LLM: `"La fascia più scoperta è {{hours.metrics.topBand}}"`.

## `WeekGrid`

Firma OpenUI (posizionale): `WeekGrid(rows, value, caption?)`.

| Prop | Tipo | Regola |
|---|---|---|
| `rows` | Query di una tabella intera | la tabella dichiara `day` e `hour` |
| `value` | string | nome di una colonna numerica (con `format`) della stessa tabella |
| `caption` | string, facoltativa | testo libero dell'LLM, sottoposto a escape, senza cifre |

Esempio: `wq = Query("get_report_data", {key: "hours.week"}, [])` poi `WeekGrid(wq, "offerShare", "Pharmacies open")`.

Errori di validazione (004), in inglese, con le alternative ammesse:

- `WeekGrid needs a whole table Query with day and hour columns, e.g. WeekGrid(q, "offerShare") with q reading one of: hours.week.`
- `WeekGrid value "<v>" is not a numeric column of <key>: use one of: offerOpen, offerShare, contextShare, score, ...`

Comportamento nella pagina:

- una cella per riga con `day` 0–6 e `hour` 0–23; righe non valide o ripetute ignorate e contate nella didascalia;
- 5 classi con i colori di `ZoneMap`: con formato `percent` limiti fissi 0, 20, 40, 60, 80, 100%; altrimenti intervalli uguali fra minimo e massimo dei valori non nulli; `null` in grigio tratteggiato con la voce "fascia non attiva";
- se la tabella ha la colonna `uncovered`, le celle con `true` hanno un bordo arancione spesso e la legenda ha la voce "fascia scoperta";
- giorni e ore con i formati `weekday` e `hour` nella lingua del report; giorno, ora e valore formattato al passaggio del mouse e nella didascalia al tocco;
- fino a 480 px di larghezza: giorni in colonna e ore in riga; oltre: giorni in riga e 24 colonne, etichette delle ore ogni 3.

## Impaginazione di riserva

Per ogni run di `hours`: metriche di testata, grafico a barre di `byDay`, `WeekGrid(week, "offerShare")` al posto della tabella `week`, tabella `bands` (con `band` come prima colonna), tabella `coverers` con la sua `PlaceMap`, note.

## Riepilogo e dettaglio (006)

- `keyFindings`: le quattro metriche di testata.
- `topRows["hours.bands"]`: prime 5 righe con `summaryColumns`; `label` in inglese fisso, `reasons` come soli codici.
- `places.json`: per ogni attività `results.hours` con `weeklyHours`, `hoursComplete`, `sunday`, `late`, `open24h`, `bandsCovered`.
- Eventi a pagamento invariati.
