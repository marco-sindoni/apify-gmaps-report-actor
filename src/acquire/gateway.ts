import type { ScraperInput } from './types.js';

/** Outcome of a finished scraper run. */
export interface ScraperRun {
    runId: string;
    /** Apify run status, e.g. SUCCEEDED, FAILED, TIMED-OUT, ABORTED. */
    status: string;
    datasetId: string;
}

/**
 * Everything the acquisition needs from the Apify platform (research R7).
 * Deliberately has no charging method: the acquisition never charges (FR-014).
 */
export interface ApifyGateway {
    /** Starts the scraper as a child run aborted with this run, and waits for it to finish. */
    runScraper(input: ScraperInput, options: { timeoutSecs: number }): Promise<ScraperRun>;
    /** Dataset metadata, or undefined when it does not exist or is not accessible. */
    getDataset(datasetId: string): Promise<{ id: string; itemCount: number } | undefined>;
    /** First `limit` items of a dataset, in dataset order. */
    listItems(datasetId: string, limit: number): Promise<unknown[]>;
    /** Seconds left before this run times out, or undefined when it has no timeout (local runs). */
    secondsLeft(): number | undefined;
}
