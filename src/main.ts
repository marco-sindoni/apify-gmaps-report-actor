import { Actor, log } from 'apify';
import { parseInput } from './input.js';

/**
 * Entry point. Pipeline (each stage is specified in specs/ before it is implemented):
 *   1. input          → parse and validate actor input
 *   2. acquire        → run Google Maps Scraper, or read an existing dataset
 *   3. validate       → format check on a sample, field coverage, reject without charging
 *   4. normalize      → Place model, opening-hours parsing, closed places excluded
 *   5. analyze        → analysis modules compute aggregates and selections in code
 *   6. compose        → LLM picks modules and layout from aggregates only
 *   7. render/output  → self-contained HTML report, summary JSON, details JSON
 *   8. charge         → pay-per-event, only after validation succeeded
 */
await Actor.init();

try {
    const input = parseInput(await Actor.getInput());
    log.info('Input accepted', {
        mode: input.datasetId ? 'dataset' : 'search',
        maxPlaces: input.maxPlaces,
    });

    // Stages 2–8 are not implemented yet: see specs/.
    log.warning('Pipeline not implemented yet.');
} catch (err) {
    await Actor.fail(err instanceof Error ? err.message : String(err));
}

await Actor.exit();
