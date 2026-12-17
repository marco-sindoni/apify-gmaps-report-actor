# Data Model: Rendering del report

Tipi TypeScript in `src/render/` salvo dove indicato. Le aggiunte a tipi esistenti sono compatibili.

## NumberFormat (`src/modules/types.ts`)

`'count' | 'rating' | 'score' | 'percent' | 'decimal' | 'coordinate'` (research R3).

- `MetricDeclaration.format?: NumberFormat`: predefinito `decimal`.
- `ColumnDeclaration.format?: NumberFormat`: solo per le colonne numeriche; senza formato la colonna è testo.
- `leads`: `leadCount`, `placeCount` e simili `count`; `avgRating` `rating`; `score` `score`; `reviewsCount` `count`; `rating` `rating`; `lat`/`lng` `coordinate`; `rank` `count`.

## RunMetadata

Dati della run forniti dalla pipeline.

| Campo | Tipo | Note |
|---|---|---|
| `source` | `{ kind: 'search', terms: string[], location: string } \| { kind: 'dataset', datasetId: string }` | Mostrato nell'intestazione come testo |
| `placeCount` | number | Attività analizzate, dopo la normalizzazione |
| `generatedAt` | string ISO | Data della run; unica fonte di tempo (determinismo) |

## ReportLocale

`{ language: string; numberLocale: string; texts: 'it' | 'en' }`, derivato da `Composition.language`: `it*` → `it-IT`, testi `it`; `en*` → `en-US`, testi `en`; altre lingue → `numberLocale` = lingua se `Intl` la supporta, altrimenti `en-US`, testi `en`.

## PreparedProgram

Risultato di `program.ts`, prima dell'assemblaggio.

| Campo | Tipo | Note |
|---|---|---|
| `program` | string | Senza istruzioni irraggiungibili, segnaposto sostituiti, `Col` annotate con `format` |
| `dataKeys` | string[] | Chiavi lette dalle `Query`, ordinate |
| `missingPlaceholders` | string[] | Sostituiti con "—" (FR-014), per il log |
| `prunedStatements` | string[] | Id delle istruzioni tolte |
| `maps` | `{ statementId: string; dataKey: string }[]` | Usi di `PlaceMap` |

## EmbeddedData

`Record<string, unknown>` con le sole chiavi di `dataKeys`, valori dallo `ResultStore` con ogni `{ untrusted: s }` sostituito da `s` (FR-018: il testo è comunque mostrato come testo). Codificato secondo R5.

## Basemap

| Campo | Tipo | Note |
|---|---|---|
| `kind` | `'tiles' \| 'neutral'` | |
| `reason` | `'no-map' \| 'disabled' \| 'not-configured' \| 'no-points' \| 'area-too-large' \| 'daily-cap' \| 'usage-unavailable' \| 'provider-error'` | Solo per `neutral` |
| `zoom` | number | Solo per `tiles` |
| `origin` | `{ x: number; y: number }` | Pixel globali dell'angolo in alto a sinistra a quello zoom |
| `tiles` | `{ x: number; y: number; dataUri: string }[]` | Ordinate per (x, y), al massimo 24 |
| `attribution` | string | Testo fisso (R7) |
| `credits` | number | Crediti prenotati |

Uno sfondo per documento, calcolato sull'unione dei punti di tutte le `PlaceMap` (di solito una sola). `reason` `provider-error`, `daily-cap` e `usage-unavailable` aggiungono la nota `map-basemap-unavailable`; `no-map` (impaginazione senza mappa), `disabled`, `not-configured`, `no-points` e `area-too-large` vanno solo nel log.

## MapConfig (`map/config.ts`)

`{ requested: boolean; enabled: boolean; apiKey?: string; dailyCredits: number; usageToken?: string }` dalle variabili di R8; `requested` dice se l'interruttore è acceso (distingue `disabled` da `not-configured`); `enabled` vale solo con tutti i campi validi.

## MapUsage (store `gmaps-report-usage`, chiave `map-credits-AAAA-MM-GG`)

`{ credits: number; runs: number }`. Transizioni: assente → `{0,0}`; prenotazione → `credits += n, runs += 1` solo se `credits + n ≤ dailyCredits`.

## RenderedReport

Valore restituito da `renderReport`.

| Campo | Tipo | Note |
|---|---|---|
| `html` | string | Il documento |
| `bytes` | number | Peso in UTF-8 |
| `layoutOrigin` | `LayoutOrigin \| 'render-fallback'` | Dalla composizione, o riserva usata dal renderer |
| `locale` | ReportLocale | |
| `basemap` | `{ kind; reason?; credits }` | Senza le tessere |
| `notes` | `UserNote[]` | Quelle della composizione più `render-fallback` e `map-basemap-unavailable` |
| `warnings` | string[] | Segnaposto mancanti, istruzioni potate (solo log) |

## UserNoteCode (`src/compose/types.ts`)

Aggiunti `render-fallback` e `map-basemap-unavailable`, con testi fissi in italiano e inglese in `texts.ts`.

## LayoutErrorCode (`src/compose/types.ts`)

Aggiunti `unknown-field` e `invalid-map` (`PlaceMap` su un dato che non è una tabella con `lat`/`lng`).

## Testi fissi (`texts.ts`)

Elenco chiuso con chiavi come `header.source.search`, `header.places`, `footer.notes`, `footer.provenance`, `table.empty`, `table.page`, `chart.other`, `map.notShown`, `map.neutral`, `section.unavailable`, più i messaggi delle note. Ogni chiave esiste in `it` e `en` (test).
