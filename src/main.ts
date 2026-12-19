import { Actor, log } from 'apify';
import { createApifyGateway } from './acquire/index.js';
import { LAYOUT_DIAGNOSTICS_ENV, layoutDiagnosticsOn } from './compose/diagnostics.js';
import { createOpenRouterClient } from './compose/llm/openrouter.js';
import { createApifyCharger, createApifyOutputStore } from './output/index.js';
import { runActor } from './pipeline.js';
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
 *   8. output/charge  → report.html, places.json, summary item, pay-per-event after the three are saved (spec 006)
 * Before acquisition (stage 1b) the user's spending limit may reduce maxPlaces or stop the run without charging.
 * All stages live in pipeline.ts (runActor). Nothing before stage 8 charges: every failure ends the run with
 * Actor.fail and no event.
 */
await Actor.init();

try {
    // Street map background: off unless the operator turned it on (spec 005 FR-023c). Never logs secrets.
    const map = readMapConfig(process.env);
    if (map.problems.length > 0) {
        log.warning(`Map background (${MAP_ENV.switch}) left off: ${map.problems.join('; ')}`);
    }
    const mapDeps = createMapDeps(map.config);
    // Operator layout diagnostics (spec 012): saves rejected layout answers; only for tests on the project fixtures.
    const layoutDiagnostics = layoutDiagnosticsOn(process.env);
    if (layoutDiagnostics) log.warning(`${LAYOUT_DIAGNOSTICS_ENV} is on: rejected layout answers are saved.`);
    const outcome = await runActor(await Actor.getInput(), {
        gateway: createApifyGateway(),
        llm: createOpenRouterClient(),
        logger: log,
        output: createApifyOutputStore(),
        charger: createApifyCharger(),
        runId: Actor.configuration.actorRunId ?? 'local',
        ...(mapDeps ? { map: mapDeps } : {}),
        ...(layoutDiagnostics ? { layoutDiagnostics } : {}),
    });
    if (outcome.status === 'failed') await Actor.fail(outcome.message);
} catch (err) {
    await Actor.fail(err instanceof Error ? err.message : String(err));
}

await Actor.exit();
