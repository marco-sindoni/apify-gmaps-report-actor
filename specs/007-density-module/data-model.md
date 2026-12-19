# Data Model: Modulo `density`

Tipi nuovi in `src/modules/density/`; aggiunte compatibili in `src/data/`, `src/modules/types.ts`, `src/render/`. Tutti gli schemi in Zod. Regole di calcolo in [research.md](./research.md) (R1–R5).

## Aggiunte alle entità esistenti

- **Place** (001): `postalCode: string | null`, `neighborhood: string | null`, copiati come arrivano dalla riga dello scraper (`null` se assenti o vuoti). Testi estratti: arrivano al compositore solo dentro i nomi di zona marcati come non fidati; vanno in `places.json` con gli altri campi.
- **ModuleContext** (003): `collection: { truncatedByLimit: number; searchLimitReached: boolean }` (R9). Valore predefinito nei test: `{ truncatedByLimit: 0, searchLimitReached: false }`.
- **TableDeclaration** (003/006): `zoneValue?: string` (colonna numerica predefinita della `ZoneMap` nell'impaginazione di riserva; richiede le colonne `south`, `west`, `north`, `east`) e `internal?: boolean` (tabella solo per `places.json`: fuori dalla descrizione per il compositore, dalle chiavi dell'impaginazione e dalla riserva). Controllati da `checkTableDeclarations`.
- **Libreria dei componenti** (005): `ZoneMap(rows, value, caption?)`.

## DensityParams

| Campo | Tipo | Predefinito | Note |
|---|---|---|---|
| `categories` | string[] (≤ 10, 1–80 caratteri) | `[]` | definizione condivisa con `leads`; vuoto = tutte le attività sono offerta |
| `cellSizeMeters` | int 200–10.000 | assente | assente = automatico (R2) |
| `topK` | int 1–25 | 5 | zone nella selezione per il compositore |

`{}` è valido; schema chiuso (`strictObject`).

## Zone (riga di `density.zones`)

| Campo | Tipo | Note |
|---|---|---|
| `ref` | string | riferimento di griglia, "B3" |
| `label` | string | nome dai dati (R6) o `ref` |
| `places` | int ≥ 1 | `offer + context` |
| `offer` | int ≥ 0 | attività della categoria cercata |
| `context` | int ≥ 0 | altre attività |
| `offerDensity` | number | `offer` per km² |
| `reviews` | int ≥ 0 | recensioni delle attività di offerta |
| `reviewsPerPlace` | number \| null | `null` se `offer = 0` |
| `avgRating` | number \| null | voto medio dell'offerta, `null` se nessun voto |
| `judgeable` | boolean | `places ≥ MIN_ZONE_PLACES` |
| `score` | int 0–100 \| null | `null` se non giudicabile |
| `underserved` | boolean | `score ≥ UNDERSERVED_MIN` |
| `lat`, `lng` | number | centro della zona |
| `south`, `west`, `north`, `east` | number | confini in gradi |

Ordine: riga, poi colonna. `zoneValue = "places"`.

## RankedZone (riga di `density.ranking`)

I campi di `Zone` per le sole zone giudicabili, più:

| Campo | Tipo | Note |
|---|---|---|
| `rank` | int ≥ 1 | ordine di R4 |
| `reasons` | `Reason[]` | può essere vuoto |

`zoneValue = "score"`; `summaryColumns = [rank, ref, label, score, reasons, offer, context, reviewsPerPlace]`.

## Reason

| Campo | Tipo | Note |
|---|---|---|
| `code` | `'noOffer' \| 'lowShare' \| 'highDemand'` | lista chiusa (R4) |
| `label` | string | testo fisso in inglese, senza numeri |
| `values` | oggetto | numeri del motivo: `context`; oppure `offer`, `context`, `zoneShare`, `areaShare`; oppure `offer`, `reviewsPerPlace`, `areaMedian` |

## PossibleGap (riga di `density.gaps`)

| Campo | Tipo | Note |
|---|---|---|
| `ref` | string | |
| `populatedNeighbors` | int 3–4 | |
| `lat`, `lng`, `south`, `west`, `north`, `east` | number | |

Al massimo 20 righe (R5). `zoneValue = "populatedNeighbors"`.

## PlaceZone (riga di `density.placeZones`, interna)

| Campo | Tipo | Note |
|---|---|---|
| `id` | string | id dell'attività (`placeKey`) |
| `zone` | string \| null | `ref` della zona; `null` per le isolate escluse (`placeColumns = [zone]`) |

## Selection row (per il compositore)

`rank`, `ref`, `label` (`{ untrusted }`), `score`, `reasons` (soli codici), `offer`, `context`, `reviewsPerPlace`. Al massimo `topK` righe; nessuna riga di attività.

## Aggregato `byZone`

`AggregateRow` (003): `key` = `ref`, `label` = nome `{ untrusted }`, `count` = `offer`. Le 10 zone con più offerta, a parità per riferimento.

## Metriche

| Nome | Formato | Descrizione |
|---|---|---|
| `placesAnalyzed` | count | attività analizzate |
| `isolatedExcluded` | count | attività isolate escluse (R3) |
| `offerPlaces` | count | attività della categoria cercata |
| `contextPlaces` | count | altre attività |
| `cellSizeMeters` | count | lato delle zone in metri |
| `zonesWithPlaces` | count | zone con almeno un'attività |
| `judgeableZones` | count | zone giudicabili |
| `underservedZones` | count | zone con punteggio ≥ 60 |
| `possibleGaps` | count | possibili vuoti |
| `areaReviewsPerPlace` | decimal | mediana delle recensioni per attività sulle zone giudicabili |
| `areaShare` | percent | quota dell'offerta sull'area (0–1); solo modo contesto |
| `topScore` | score | punteggio più alto |

Testata (`headline`): `underservedZones` "Underserved zones", `judgeableZones` "Zones compared", `possibleGaps` "Possible gaps", `cellSizeMeters` "Zone size, meters".

## Note (lista chiusa)

| Codice | Quando |
|---|---|
| `relative-measure` | sempre quando c'è la classifica (FR-016) |
| `no-context` | modo sola domanda |
| `no-matching-category` | nessuna attività con le categorie cercate: nessuna classifica |
| `too-few-zones` | meno di 2 zone giudicabili o meno di `MIN_PLACES` (10) attività: nessuna classifica |
| `isolated-excluded` | almeno un'attività isolata esclusa |
| `possibly-incomplete` | `truncatedByLimit > 0` o `searchLimitReached` |
| `possible-gaps` | almeno un possibile vuoto |
| `cell-size-raised` | lato richiesto o candidato oltre `MAX_GRID_CELLS`, alzato |

## Configurazione (`src/modules/density/config.ts`)

`MIN_PLACES` 10, `MIN_ZONE_PLACES` 3, `MIN_DEMAND_OFFER` 2, `CANDIDATE_SIZES` [250, 500, 1000, 2000, 5000, 10000], `MAX_GRID_CELLS` 2.500, `MIN_CONTEXT_SHARE` 0,1, `WEIGHTS` { demand 0,5, scarcity 0,5 }, `UNDERSERVED_MIN` 60, `HIGH_DEMAND_D` 0,75, `LOW_SHARE_S` 0,5, `ISOLATION` { minKm 15, iqrFactor 3, maxShare 0,05 }, `MAX_GAPS` 20, `GAP_MIN_NEIGHBORS` 3, `BY_ZONE_ROWS` 10.
