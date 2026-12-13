import { Actor, log } from 'apify';
import { acquire, createApifyGateway, toAcquisitionRequest } from './acquire/index.js';
import { validateAndNormalize } from './data/index.js';
import { parseInputOrError } from './input.js';
import { createCatalog, runDefaultModules } from './modules/index.js';

/**
 * Entry point. Pipeline (each stage is specified in specs/ before it is implemented):
 *   1. input          → parse and validate actor input                         (spec 002)
 *   2. acquire        → run Google Maps Scraper, or read an existing dataset   (spec 002)
 *   3. validate       → format check on a sample, field coverage, reject without charging (spec 001)
 *   4. normalize      → Place model, opening-hours parsing, closed places excluded        (spec 001)
 *   5. analyze        → module catalog runs analysis modules in code (spec 003)
 *   6. compose        → LLM picks modules and layout from aggregates only
 *   7. render/output  → self-contained HTML report, summary JSON, details JSON
 *   8. charge         → pay-per-event, only after validation succeeded
 * Nothing before stage 8 charges: every failure below ends the run with Actor.fail and no event.
 */
await Actor.init();

try {
    const parsed = parseInputOrError(await Actor.getInput());
    if (!parsed.ok) {
        await Actor.fail(parsed.message);
    } else {
        const request = toAcquisitionRequest(parsed.input);
        if (request.mode === 'dataset' && request.ignoredSearch) {
            log.warning('Both a dataset ID and search terms were given: using the dataset, the search is ignored.');
        }
        log.info('Acquiring data', { mode: request.mode, maxPlaces: request.maxPlaces });

        const acquired = await acquire(request, createApifyGateway());
        if (acquired.status === 'failed') {
            log.error('Data acquisition failed', { reason: acquired.reason, ...acquired.details });
            await Actor.fail(acquired.message);
        } else {
            log.info('Data acquired', { ...acquired.provenance });

            const validation = validateAndNormalize(acquired.rows, { maxPlaces: request.maxPlaces });
            if (validation.status === 'rejected') {
                log.error('Dataset rejected', { reason: validation.reason, ...validation.details });
                await Actor.fail(validation.message);
            } else {
                log.info('Dataset accepted', {
                    places: validation.places.length,
                    language: validation.quality.profile.language,
                    modules: validation.quality.modules,
                });
                // Stage 5 with default settings; question-driven module choice comes with spec 004.
                const { summary } = runDefaultModules(createCatalog(), validation.places, validation.quality);
                log.info('Modules run', { runs: summary });
                // Stages 6–8 are not implemented yet: see specs/.
                log.warning('Composition and report are not implemented yet.');
            }
        }
    }
} catch (err) {
    await Actor.fail(err instanceof Error ? err.message : String(err));
}

await Actor.exit();
