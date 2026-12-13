# Contratto – `acquire`

Interfaccia pubblica di `src/acquire/index.ts`, usata dalla pipeline (`main.ts`, poi spec 006).

```ts
export function toAcquisitionRequest(input: ActorInput): AcquisitionRequest;
export function buildScraperInput(request: SearchRequest): ScraperInput;
export function acquire(request: AcquisitionRequest, gateway: ApifyGateway): Promise<AcquisitionResult>;

export interface ApifyGateway {
    /** Starts the scraper as a child run (abortWithParent) and waits for it to finish. */
    runScraper(input: ScraperInput, options: { timeoutSecs: number }): Promise<{ runId: string; status: string; datasetId: string }>;
    /** Dataset metadata, or undefined when it does not exist or is not accessible. */
    getDataset(datasetId: string): Promise<{ id: string; itemCount: number } | undefined>;
    /** First `limit` items of a dataset, in dataset order. */
    listItems(datasetId: string, limit: number): Promise<unknown[]>;
    /** Seconds left before the run times out, or undefined when the run has no timeout (local). */
    secondsLeft(): number | undefined;
}

export function createApifyGateway(): ApifyGateway; // real implementation on the Apify SDK
export function parseInputOrError(raw: unknown): { ok: true; input: ActorInput } | { ok: false; message: string };
```

Garanzie:

1. **Nessun addebito**: né `acquire` né il gateway registrano eventi a pagamento (FR-014). Il gateway non espone metodi di addebito.
2. **Mai un'eccezione per errori previsti**: input sbagliato, dataset assente, scraper fallito, zero risultati diventano un valore `failed` (o `{ ok: false }` per l'input). Le eccezioni restano ai bug e agli errori di rete imprevisti.
3. **Scraper mai lanciato senza bisogno**: in modalità dataset e negli errori d'input `runScraper` non viene chiamato (SC-003).
4. **Tetti rispettati**: `rows.length ≤ maxPlaces` in ricerca, `≤ min(2 × maxPlaces, 2000)` in dataset (SC-001).
5. **Righe intatte**: le righe arrivano alla validazione nell'ordine del dataset e senza modifiche (FR-012).
6. **Messaggi in inglese**, con cosa è successo e cosa fare, e l'ID della raccolta quando c'è.

## Input dello scraper (valori fissi)

```json
{
  "searchStringsArray": ["<termini>"],
  "locationQuery": "<località>",
  "language": "en",
  "maxCrawledPlacesPerSearch": "<ceil(maxPlaces / termini)>",
  "skipClosedPlaces": false,
  "scrapePlaceDetailPage": false,
  "maxReviews": 0,
  "maxImages": 0,
  "maxQuestions": 0,
  "scrapeReviewsPersonalData": false,
  "scrapeContacts": false,
  "scrapeDirectories": false,
  "includeWebResults": false,
  "scrapeTableReservationProvider": false,
  "scrapeOrderOnline": false,
  "scrapeImageAuthors": false,
  "enableCompetitorAnalysis": false,
  "maximumLeadsEnrichmentRecords": 0
}
```

Costanti (`src/acquire/constants.ts`): `SCRAPER_ACTOR_ID = 'compass/crawler-google-places'`, `SCRAPER_MAX_SECS = 900`, `SAFETY_MARGIN_SECS = 120`, `MIN_SCRAPER_SECS = 60`, `DATASET_READ_FACTOR = 2`, `MAX_DATASET_ROWS = 2000`.
