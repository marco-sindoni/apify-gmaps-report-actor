import { Actor, log } from 'apify';
import { createApifyGateway } from './acquire/index.js';
import { createOpenRouterClient } from './compose/llm/openrouter.js';
import { runPipeline } from './pipeline.js';
import { createMapDeps, MAP_ENV, readMapConfig } from './render/index.js';

/**
 * Entry point. Pipeline (each stage is specified in specs/ before it is implemented):
 *   1. input          → parse and validate actor input                         (spec 002)
 *   2. acquire        → run Google Maps Scraper, or read an existing dataset   (spec 002)
 *   3. validate       → format check on a sample, field coverage, reject without charging (spec 001)
 *   4. normalize      → Place model, opening-hours parsing, closed places excluded        (spec 001)
 *   5. analyze        → module catalog runs analysis modules in code (spec 003)
 *   6. compose        → LLM picks modules and layout from aggregates only (spec 004)
 *   7. render         → self-contained HTML report (spec 005)
 *   8. output/charge  → key-value store, summary JSON, pay-per-event, only after validation succeeded (spec 006)
 * Stages 1–7 live in pipeline.ts. Nothing before stage 8 charges: every failure ends the run with Actor.fail
 * and no event.
 */
await Actor.init();

try {
    // Street map background: off unless the operator turned it on (spec 005 FR-023c). Never logs secrets.
    const map = readMapConfig(process.env);
    if (map.problems.length > 0) {
        log.warning(`Map background (${MAP_ENV.switch}) left off: ${map.problems.join('; ')}`);
    }
    const mapDeps = createMapDeps(map.config);
    const outcome = await runPipeline(await Actor.getInput(), {
        gateway: createApifyGateway(),
        llm: createOpenRouterClient(),
        logger: log,
        ...(mapDeps ? { map: mapDeps } : {}),
    });
    if (outcome.status === 'failed') {
        await Actor.fail(outcome.message);
    } else {
        // Stage 8 is not implemented yet: see specs/.
        log.warning('Saving the report and charging are not implemented yet: they come with spec 006.');
    }
} catch (err) {
    await Actor.fail(err instanceof Error ? err.message : String(err));
}

await Actor.exit();
