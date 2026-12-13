/**
 * Constants of the acquisition phase (spec 002, contracts/acquire.md).
 * Initial values, to be revised after the first real runs: change them here, never in the logic.
 */
export const ACQUIRE = Object.freeze({
    /** Google Maps Scraper by compass, launched as a child run in search mode. */
    scraperActorId: 'compass/crawler-google-places',
    /** Upper bound for the scraper run timeout, in seconds (research R4). */
    scraperMaxSecs: 900,
    /** Time kept for the later pipeline stages after the scraper finishes, in seconds. */
    safetyMarginSecs: 120,
    /** Below this budget the scraper is not started at all, in seconds. */
    minScraperSecs: 60,
    /** Dataset mode reads up to this many rows per requested place (FR-010). */
    datasetReadFactor: 2,
    /** Hard ceiling of rows read in dataset mode (FR-010). */
    maxDatasetRows: 2000,
    /** Language the scraper is always launched with (constitution, technical constraints). */
    scraperLanguage: 'en',
} as const);
