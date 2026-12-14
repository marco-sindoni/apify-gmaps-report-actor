import { Actor, log } from 'apify';
import { createApifyGateway } from './acquire/index.js';
import { createOpenRouterClient } from './compose/llm/openrouter.js';
import { runPipeline } from './pipeline.js';

/**
 * Entry point. Pipeline (each stage is specified in specs/ before it is implemented):
 *   1. input          → parse and validate actor input                         (spec 002)
 *   2. acquire        → run Google Maps Scraper, or read an existing dataset   (spec 002)
 *   3. validate       → format check on a sample, field coverage, reject without charging (spec 001)
 *   4. normalize      → Place model, opening-hours parsing, closed places excluded        (spec 001)
 *   5. analyze        → module catalog runs analysis modules in code (spec 003)
 *   6. compose        → LLM picks modules and layout from aggregates only (spec 004)
 *   7. render/output  → self-contained HTML report, summary JSON, details JSON
 *   8. charge         → pay-per-event, only after validation succeeded
 * Stages 1–6 live in pipeline.ts. Nothing before stage 8 charges: every failure ends the run with Actor.fail
 * and no event.
 */
await Actor.init();

try {
    const outcome = await runPipeline(await Actor.getInput(), {
        gateway: createApifyGateway(),
        llm: createOpenRouterClient(),
        logger: log,
    });
    if (outcome.status === 'failed') {
        await Actor.fail(outcome.message);
    } else {
        // Stages 7–8 are not implemented yet: see specs/.
        log.warning('The report is not implemented yet: rendering, output and charging come with specs 005-006.');
    }
} catch (err) {
    await Actor.fail(err instanceof Error ? err.message : String(err));
}

await Actor.exit();
