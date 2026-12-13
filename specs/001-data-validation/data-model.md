# Modello dei dati – 001 Validazione e normalizzazione

Tutti i tipi sono derivati da schemi Zod. Nomi in inglese come nel codice.

## RawPlace (input, riga dello scraper)

Campi obbligatori per la validità (FR-002):

| Campo | Tipo | Regola |
|---|---|---|
| `placeId` | string | non vuoto |
| `title` | string | non vuoto |
| `categoryName` | string | presente |
| `location.lat` | number | −90 … 90 |
| `location.lng` | number | −180 … 180 |
| `permanentlyClosed` | boolean | presente |
| `temporarilyClosed` | boolean | presente |

Campi facoltativi letti (tipi permissivi, `null` o assenti ammessi): `categories: string[]`, `totalScore: number`, `reviewsCount: number`, `reviewsDistribution: {oneStar, twoStar, threeStar, fourStar, fiveStar}`, `website: string`, `phone: string`, `claimThisBusiness: boolean`, `openingHours: {day, hours}[]`, `additionalOpeningHours: Record<string, {day, hours}[]>`, `additionalInfo: Record<string, Record<string, boolean>[]>`, `reviews: {text?}[]`, `language: string`. Gli altri campi vengono ignorati.

## Place (output, attività normalizzata)

| Campo | Tipo | Origine |
|---|---|---|
| `id` | string | `placeId` |
| `name` | string | `title` |
| `category` | string | `categoryName` |
| `categories` | string[] | `categories` (vuoto se assente) |
| `location` | `{ lat, lng }` | `location` |
| `rating` | number \| null | `totalScore` |
| `reviewsCount` | number \| null | `reviewsCount` |
| `reviewsDistribution` | `[n1, n2, n3, n4, n5]` \| null | `reviewsDistribution` |
| `website` | string \| null | `website` (stringa vuota ⇒ null) |
| `phone` | string \| null | `phone` |
| `unclaimed` | boolean \| null | `claimThisBusiness` |
| `hours` | WeekHours \| null | `openingHours` (null se assente o vuoto) |
| `serviceHours` | Record<string, WeekHours> | `additionalOpeningHours` |
| `attributes` | Record<string, Record<string, boolean>> | `additionalInfo` appiattito per sezione |
| `hasReviewTexts` | boolean | almeno una recensione con testo |

Le attività con `permanentlyClosed` o `temporarilyClosed` veri non diventano `Place` (FR-015).

## WeekHours

Array di 7 `DayHours`, indice 0 = lunedì … 6 = domenica.

## DayHours

Unione discriminata:

- `{ status: 'closed' }`
- `{ status: 'open24h' }`
- `{ status: 'open', intervals: Interval[] }` — intervalli ordinati e non sovrapposti
- `{ status: 'unknown', raw: string }` — testo originale conservato (FR-012)

## Interval

`{ start: number, end: number }` in minuti dalla mezzanotte, `0 ≤ start < end ≤ 1440`.

Transizioni: un intervallo `start > end` (es. 18:00–02:00) diventa `start–1440` sul giorno e `0–end` sul giorno successivo (domenica → lunedì); se il giorno successivo era `closed`, diventa `open` con il solo intervallo riportato; se era `open24h` resta invariato; se era `unknown` resta `unknown`.

## DatasetProfile

| Campo | Tipo |
|---|---|
| `language` | `'it' \| 'en' \| 'unsupported'` |
| `placeCount` | number |
| `coverage` | Record<CoverageField, number> (0–1) |

`CoverageField` = `location`, `rating`, `reviewsCount`, `reviewsDistribution`, `website`, `phone`, `unclaimed`, `hours`, `hoursParsed`, `attributes`, `reviewTexts`.
`hoursParsed` = quota di attività con orari presenti e nessun giorno `unknown`.

## ModuleAvailability

`Record<ModuleId, { available: boolean, reason?: string }>` con `ModuleId` = `density`, `leads`, `hours`, `quality`, `reviewThemes`. Regole in FR-006; soglie in un unico file di configurazione.

## QualityReport

| Campo | Tipo |
|---|---|
| `rowsRead` | number |
| `rowsValid` | number |
| `rowsInvalid` | number |
| `excluded` | `{ permanentlyClosed, temporarilyClosed, duplicates }` |
| `truncatedByLimit` | number |
| `profile` | DatasetProfile |
| `modules` | ModuleAvailability |
| `hoursWarnings` | `{ placesWithUnknownDays: number, unknownSamples: string[] }` (massimo 10 esempi) |

## ValidationResult

- `{ status: 'accepted', places: Place[], quality: QualityReport }`
- `{ status: 'rejected', reason: RejectReason, message: string, details: Record<string, number> }`

`RejectReason` = `empty`, `not-google-maps`, `too-few-valid-rows`, `too-few-places`.
