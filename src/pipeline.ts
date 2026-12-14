import { acquire, toAcquisitionRequest, type ApifyGateway } from './acquire/index.js';
import { compose, type Composition, type LlmClient } from './compose/index.js';
import { validateAndNormalize } from './data/index.js';
import { parseInputOrError } from './input.js';

export interface PipelineLogger {
    info(message: string, data?: Record<string, unknown>): void;
    warning(message: string, data?: Record<string, unknown>): void;
    error(message: string, data?: Record<string, unknown>): void;
}

export interface PipelineDeps {
    gateway: ApifyGateway;
    llm: LlmClient;
    logger: PipelineLogger;
}

/** Outcome of stages 1–6. `failed` ends the run with Actor.fail and no charge. */
export type PipelineOutcome = { status: 'failed'; message: string } | { status: 'composed'; composition: Composition };

/**
 * Stages 1–6 of the actor (input → acquire → validate → normalize → analyze → compose), without Apify globals:
 * the gateway, the LLM and the logger are injected, so the whole flow runs in tests. Nothing here charges or
 * stores output: render, output and charge are stages 7–8 (specs 005, 006).
 */
export async function runPipeline(rawInput: unknown, deps: PipelineDeps): Promise<PipelineOutcome> {
    const { gateway, llm, logger } = deps;
    const parsed = parseInputOrError(rawInput);
    if (!parsed.ok) return { status: 'failed', message: parsed.message };

    const request = toAcquisitionRequest(parsed.input);
    if (request.mode === 'dataset' && request.ignoredSearch) {
        logger.warning('Both a dataset ID and search terms were given: using the dataset, the search is ignored.');
    }
    logger.info('Acquiring data', { mode: request.mode, maxPlaces: request.maxPlaces });

    const acquired = await acquire(request, gateway);
    if (acquired.status === 'failed') {
        logger.error('Data acquisition failed', { reason: acquired.reason, ...acquired.details });
        return { status: 'failed', message: acquired.message };
    }
    logger.info('Data acquired', { ...acquired.provenance });

    const validation = validateAndNormalize(acquired.rows, { maxPlaces: request.maxPlaces });
    if (validation.status === 'rejected') {
        logger.error('Dataset rejected', { reason: validation.reason, ...validation.details });
        return { status: 'failed', message: validation.message };
    }
    logger.info('Dataset accepted', {
        places: validation.places.length,
        language: validation.quality.profile.language,
        modules: validation.quality.modules,
    });

    // Stages 5–6: module choice from the question, module runs and layout (spec 004).
    const composition = await compose({
        ...(parsed.input.question ? { question: parsed.input.question } : {}),
        places: validation.places,
        quality: validation.quality,
        llm,
        logger,
    });
    logger.info('Composition summary', {
        runs: composition.runs.map((r) => ({ runId: r.runId, module: r.module, source: r.source })),
        refusedRuns: composition.refusedRuns.map((r) => ({ module: r.module, code: r.code })),
        origin: composition.origin,
        notes: composition.notes.map((n) => n.code),
        calls: composition.usage.calls.length,
        inputTokens: composition.usage.totalInputTokens,
        outputTokens: composition.usage.totalOutputTokens,
        cost: composition.usage.totalCost,
    });
    return { status: 'composed', composition };
}
