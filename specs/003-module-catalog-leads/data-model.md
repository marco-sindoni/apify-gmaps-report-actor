# Modello dei dati – 003 Catalogo dei moduli e modulo `leads`

Tutti i tipi sono derivati da schemi Zod. I nomi sono in inglese come nel codice. In ingresso arrivano `Place[]` e `QualityReport` della 001.

## Catalogo

### ModuleDefinition<P, R>

| Campo | Tipo | Note |
|---|---|---|
| `id` | `ModuleId` della 001 | `leads` in questa spec |
| `title` | string | breve, in inglese |
| `description` | string | 1–2 frasi |
| `questions` | string[] | domande tipiche, al massimo 4 |
| `requires` | `CoverageField[]` | campi da cui dipende (solo descrittivo: la disponibilità viene dalla 001) |
| `paramsSchema` | schema Zod strict di `P` | con valori predefiniti; `{}` deve essere valido |
| `tables` | `{ name, description, columns: { name, description }[] }[]` | dichiarate, verificate sul risultato |
| `metrics` | `{ name, description }[]` | nomi stabili per i segnaposto |
| `resultSchema` | schema Zod di `R` | verifica del risultato (FR-007) |
| `run` | `(places, params, ctx) => R` | pura, sincrona, senza rete né LLM |

### ModuleContext

`{ profile: DatasetProfile }`: serve a capire quali lacune si possono valutare (FR-022).

### RunRequest

| Campo | Tipo | Regola |
|---|---|---|
| `module` | string | deve essere registrato (altrimenti `unknown-module`) |
| `params` | unknown | validato con `paramsSchema` (altrimenti `invalid-params`) |
| `as` | string, facoltativo | `^[a-z][A-Za-z0-9]{0,31}$`; obbligatorio dalla seconda esecuzione dello stesso modulo; unico (`duplicate-run-id`) |

### RunRefusal

`{ status: 'refused', code: 'unknown-module' | 'module-unavailable' | 'invalid-params' | 'duplicate-run-id' | 'invalid-run-id', message: string }`. Il messaggio è in inglese e indica cosa è ammesso: l'elenco dei moduli, il motivo della 001, le impostazioni con tipi e intervalli.

### ModuleResult (comune a tutti i moduli)

| Campo | Tipo |
|---|---|
| `tables` | `Record<string, Row[]>` (nomi dichiarati) |
| `selection` | righe top-K per il compositore, con testi `UntrustedText` |
| `aggregates` | `Record<string, AggregateRow[]>` |
| `metrics` | `Record<string, number>` (nomi dichiarati, tutti presenti) |
| `notes` | `Note[]` |

`AggregateRow` = `{ key: string, label: string, count: number }`. `UntrustedText` = `{ untrusted: string }`. `Note` = `{ code: string, message: string }`.

### ResultStore

Raccoglie le esecuzioni riuscite: `add(runId, moduleId, result)`, `has(key)`, `get(key)`, `keys()`, `composerPackage(runId)`. Le chiavi sono descritte in research R6.

### CatalogDescription (per il compositore)

```
{ dataset: { language, placeCount, coverage },
  modules: [{ id, title, description, questions, available, reason?,
              params: { <nome>: { type, enum?, min?, max?, default, description } },
              tables: [{ key: "<id>.<tabella>", columns: [nome] }],
              metrics: [nome] }] }
```

Non contiene righe né testi estratti. La sua dimensione stimata (research R4) resta sotto `CATALOG_TOKEN_CAP = 1500`.

## Modulo `leads`

### LeadsParams

| Campo | Tipo | Predefinito | Limiti |
|---|---|---|---|
| `categories` | string[] | `[]` (tutte) | al massimo 10 valori, ognuno da 1 a 80 caratteri |
| `gaps` | `GapCode[]` | tutte | almeno 1, senza ripetizioni |
| `minReviews` | intero | 0 | 0–100.000 |
| `topK` | intero | 10 | 1–25 |

### GapCode

`noWebsite` · `unclaimed` · `noPhone` · `noHours` · `lowRating`. Regole: `website === null`; `unclaimed === true`; `phone === null`; `hours === null`; `rating !== null && rating < 4.0 && reviewsCount >= 20`.

Una lacuna non è valutabile quando la copertura del suo campo nel profilo è 0. In quel caso è esclusa e genera la nota `gap-not-evaluable`. Vale per `unclaimed` (copertura `unclaimed`), `noPhone` (`phone`), `noWebsite` (`website`) e `noHours` (`hours`). La 001 rende già `leads` non eseguibile senza nessun sito.

### Gap (nel lead)

`{ code: GapCode, label: string, values?: { rating?: number, reviewsCount?: number } }`

### Lead (riga della tabella `all`)

| Campo | Tipo |
|---|---|
| `rank` | intero da 1 |
| `id`, `name`, `category` | string |
| `rating`, `reviewsCount` | number \| null |
| `score` | intero 0–100 |
| `gaps` | Gap[] (ordinate per peso decrescente) |
| `contact` | `'phone' \| 'website' \| 'none'` |
| `phone`, `website` | string \| null |
| `possibleChain` | boolean |
| `lat`, `lng` | number |

### LeadSelectionRow (selezione per il compositore)

`{ rank, name: UntrustedText, category: UntrustedText, score, gaps: GapCode[], reviewsCount, rating }`, cioè solo i campi di FR-021.

### Aggregati

- `byGap`: una riga per ogni lacuna valutata, con il numero di lead che la hanno (in un lead possono essere più d'una).
- `byCategory`: lead per categoria principale. Le prime 8 per numero di lead (a parità di numero vale il nome), le altre sommate in `other`.

### Metriche (`leads.metrics.<nome>`)

`placesAnalyzed`, `leadCount`, `noWebsite`, `unclaimed`, `noPhone`, `noHours`, `lowRating` (lead per lacuna), `withoutWebsiteShare` (0–1, su tutte le attività), `noContact`, `possibleChains`, `excludedByCategory`, `excludedByMinReviews`, `topScore`.

### Ordine

Punteggio decrescente, poi `reviewsCount` decrescente (null = 0), poi nome (`localeCompare` con locale `en`), poi `id`.

## Configurazione (`src/modules/leads/config.ts`)

`GAP_WEIGHTS` (40/30/15/15/25), `GAP_SATURATION = 60`, `DEMAND_CAP_REVIEWS = 1000`, `DEMAND_WEIGHT = 0.5`, `LOW_RATING_BELOW = 4.0`, `LOW_RATING_MIN_REVIEWS = 20`, `CHAIN_PENALTY = 15`, `MAX_CATEGORY_GROUPS = 8`, `COMPOSER_TOKEN_CAP = 2000`.
