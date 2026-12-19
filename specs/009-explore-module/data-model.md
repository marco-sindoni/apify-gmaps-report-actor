# Data Model: Modulo `explore`

Tipi in Zod in `src/modules/explore/params.ts` e `schema.ts`; nomi in inglese nel codice. Valori numerici in `src/modules/explore/config.ts`.

## ExploreParams

Schema `strictObject`; `{}` è valido (attività per categoria principale, ordinate per numero).

| Campo | Tipo | Limiti | Predefinito |
|---|---|---|---|
| `categories` | string[] | schema condiviso (≤ 10, 1–80 caratteri) | `[]` |
| `excludeCategories` | string[] | come `categories` | `[]` |
| `rating` | `{ atLeast?, below? }` (number) | 1–5 | assente |
| `reviews` | `{ atLeast?, below? }` (integer) | 0–100.000 | assente |
| `has` | (`website`\|`phone`\|`hours`\|`claimed`)[] | ≤ 4, senza ripetizioni | `[]` |
| `lacks` | stesso tipo di `has` | ≤ 4, senza ripetizioni | `[]` |
| `postalCodes` | string[] | ≤ 10, 1–20 caratteri | `[]` |
| `neighborhoods` | string[] | ≤ 10, 1–80 caratteri | `[]` |
| `nameContains` | string | 2–40 caratteri | assente |
| `groupBy` | `category`\|`postalCode`\|`neighborhood`\|`ratingBand`\|`reviewsBand`\|`website`\|`phone`\|`claimed`\|`none` | — | `category`; `none` se `sortBy` è `rating` o `reviews` |
| `sortBy` | con gruppi: `count`\|`avgRating`\|`totalReviews`\|`medianReviews`\|`websiteShare`\|`claimedShare`\|`name`; senza: `rating`\|`reviews`\|`name` | — | `count` / `reviews` |
| `order` | `desc`\|`asc` | — | `desc` |
| `minGroupSize` | integer | 1–100 | 1 |
| `topK` | integer | 1–25 | 10 |

Rifiuti (`superRefine`, messaggio con i valori ammessi): `rating.atLeast ≥ rating.below`; `reviews.atLeast ≥ reviews.below`; un campo sia in `has` sia in `lacks`; una categoria sia in `categories` sia in `excludeCategories`; `sortBy` non ammesso per il `groupBy` scelto; `minGroupSize > 1` con `groupBy: none`.

## GroupRow (tabella `groups`)

| Campo | Tipo | Note |
|---|---|---|
| `rank` | integer \| null | 1…n; `null` per `notGiven` e `others` |
| `key` | string | valore normalizzato o codice fisso |
| `code` | string \| null | codice fisso (fasce, `yes`, `no`, `notGiven`, `others`) per la traduzione; `null` per testo estratto |
| `label` | string \| UntrustedText | etichetta inglese se `code`, altrimenti `{ untrusted }` |
| `count` | integer | ≥ 1 |
| `share` | number | 0–1, sul totale trovato |
| `avgRating` | number \| null | 2 decimali |
| `totalReviews` | integer | somma dei valori noti |
| `medianReviews` | number \| null | |
| `websiteShare` | number \| null | `null` se il campo non è stato raccolto |
| `claimedShare` | number \| null | sui valori noti |
| `fewPlaces` | boolean | `count < FEW_PLACES` |

Invariante: somma dei `count` (compresi `notGiven` e `others`) = `matchedPlaces` meno le attività dei gruppi esclusi da `minGroupSize`.

## PlaceRow (tabella `places`)

`rank`, `placeId`, `name` (UntrustedText), `category` (UntrustedText), `rating` (number | null), `reviewsCount` (integer | null), `website`, `phone` (boolean), `claimed` (boolean | null), `postalCode`, `neighborhood` (UntrustedText | null), `lat`, `lng`, `mapsUrl` (string | null). Una riga per attività trovata, nell'ordine scelto.

## MatchRow (tabella interna `matches`)

`placeId`, `matched` (boolean), `rank` (integer | null). Una riga per ogni attività analizzata; solo per `places.json`.

## Aggregato `byGroup`

`{ key, label, count }` per ogni riga di `groups`, stesso ordine; `label` come in `GroupRow` (con `code` per la traduzione).

## Metriche

| Nome | Formato | Testata |
|---|---|---|
| `placesAnalyzed` | count | |
| `matchedPlaces` | count | sì |
| `matchedShare` | percent | sì |
| `avgRating` | rating | sì |
| `medianReviews` | decimal | |
| `groupCount` | count | sì (0 senza gruppi) |
| `missingExcluded` | count | |

## Note

| Codice | Quando | `values` |
|---|---|---|
| `no-match` | nessuna attività trovata | — |
| `missing-values` | attività escluse da un filtro per dato mancante | `count`, `field` |
| `field-not-collected` | filtro su un campo con copertura 0, non applicato | `field` |
| `group-field-sparse` | `notGiven` > 20% delle trovate | `count`, `coverage` |
| `small-groups-excluded` | gruppi sotto `minGroupSize` | `groups`, `places`, `minGroupSize` |
| `groups-merged` | più di `MAX_GROUPS` gruppi | `groups`, `maxGroups` |
| `few-places` | almeno un gruppo con `fewPlaces` | `groups`, `fewPlaces` |
| `collection-incomplete` | raccolta forse incompleta (come la 007) | `truncated` |

## Configurazione (`config.ts`)

`MAX_GROUPS` 30 · `FEW_PLACES` 3 · `SPARSE_GROUP_SHARE` 0,2 · fasce di voto `[3, 4, 4.5]` · fasce di recensioni `[1, 10, 100, 1000]` · `NAME_MIN`/`NAME_MAX` 2/40.

## Modifiche a tipi condivisi

- `MODULE_IDS` (001): `explore`; `computeModules`: sempre disponibile.
- `ModuleMeta.inDefaultReport?: boolean` (003): `false` esclude il modulo dal report senza domanda.
- `TableDeclaration.emptyByDesign?: boolean` (003): la riserva salta la tabella quando è vuota.

**Modifica dopo le run reali (2026-12-19, scelta di Marco)**: le soglie piatte `ratingAtLeast`/`ratingBelow`/`reviewsAtLeast`/`reviewsBelow` sono diventate `rating: { atLeast, below }` e `reviews: { atLeast, below }`, perché il modello di scelta metteva "voto sotto 4,5" in `reviewsBelow`. Segnaposto: `explore.params.rating.below`. `groupBy` senza valore diventa `none` quando si ordina per voto o recensioni.
