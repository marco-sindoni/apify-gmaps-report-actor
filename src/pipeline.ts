import { acquire, toAcquisitionRequest, type ApifyGateway } from './acquire/index.js';
import { compose, type Composition, type LlmClient } from './compose/index.js';
import { validateAndNormalize } from './data/index.js';
import { parseInputOrError } from './input.js';
import { createCatalog } from './modules/catalog.js';
import { renderReport, type MapDeps, type RenderedReport, type RunMetadata } from './render/index.js';
import type { DataProvenance } from './acquire/types.js';

export interface PipelineLogger {
    info(message: string, data?: Record<string, unknown>): void;
    warning(message: string, data?: Record<string, unknown>): void;
    error(message: string, data?: Record<string, unknown>): void;
}

export interface PipelineDeps {
    gateway: ApifyGateway;
    llm: LlmClient;
    logger: PipelineLogger;
    /** Map background; absent = neutral background, no download (spec 005 FR-023c). */
    map?: MapDeps;
}

/** Outcome of stages 1–7. `failed` ends the run with Actor.fail and no charge. */
export type PipelineOutcome =
    { status: 'failed'; message: string } | { status: 'rendered'; composition: Composition; report: RenderedReport };

/** Header data of the report, from the acquisition (data-model.md RunMetadata). */
export function runMetadata(provenance: DataProvenance, placeCount: number): RunMetadata {
    return {
        source:
            provenance.mode === 'search'
                ? { kind: 'search', terms: provenance.searchTerms ?? [], location: provenance.location ?? '' }
                : { kind: 'dataset', datasetId: provenance.datasetId },
        placeCount,
        generatedAt: provenance.acquiredAt,
    };
}

/**
 * Stages 1–7 of the actor (input → acquire → validate → normalize → analyze → compose → render), without Apify
 * globals: the gateway, the LLM, the map and the logger are injected, so the whole flow runs in tests. Nothing
 * here charges or stores output: output and charge are stage 8 (spec 006).
 */
export async function runPipeline(rawInput: unknown, deps: PipelineDeps): Promise<PipelineOutcome> {
    const { gateway, llm, logger } = deps;
    const catalog = createCatalog();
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
        catalog,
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

    // Stage 7: self-contained HTML report (spec 005).
    const report = await renderReport(composition, runMetadata(acquired.provenance, validation.places.length), {
        catalog,
        logger,
        ...(deps.map ? { map: deps.map } : {}),
    });
    const placeholders = report.warnings.filter((w) => w.startsWith('Placeholder')).length;
    const pruned = report.warnings.filter((w) => w.startsWith('Unreachable')).length;
    const basemap = report.basemap.reason ? `${report.basemap.kind} (${report.basemap.reason})` : report.basemap.kind;
    logger.info(
        `Report rendered: ${report.bytes} bytes, layout ${report.layoutOrigin}, language ${report.locale.language}, ` +
            `basemap ${basemap}, ${placeholders} placeholders missing, ${pruned} statements pruned.`,
    );
    return { status: 'rendered', composition, report };
}
