import { acquire, toAcquisitionRequest, type ApifyGateway } from './acquire/index.js';
import { compose, type Composition, type LlmClient } from './compose/index.js';
import { LAYOUT_REJECTED_KEY } from './compose/diagnostics.js';
import { validateAndNormalize } from './data/index.js';
import { parseInputOrError } from './input.js';
import { createCatalog } from './modules/catalog.js';
import { renderReport, type MapDeps, type RenderedReport, type RunMetadata } from './render/index.js';
import type { DataProvenance } from './acquire/types.js';
import type { Place, QualityReport } from './data/types.js';
import type { Catalog } from './modules/catalog.js';
import type { CollectionInfo } from './modules/types.js';
import {
    deliverReport,
    spendingCap,
    spendingLimitMessage,
    type Charger,
    type OutputStore,
    type RunSummary,
    type SpendingCap,
} from './output/index.js';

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
    /** Prices and spending limit for stage 1b (spec 006); absent = no limit check. */
    charger?: Pick<Charger, 'pricing'>;
    /** Operator layout diagnostics (spec 012, REPORT_LAYOUT_DIAGNOSTICS); absent = off. */
    layoutDiagnostics?: boolean;
}

/** Duration of each stage in milliseconds (spec 006 FR-018). */
export type StageTimings = Partial<Record<'input' | 'acquire' | 'validate' | 'compose' | 'render' | 'deliver', number>>;

export type FailureReason = 'input' | 'spending-limit' | 'acquire' | 'validate' | 'deliver';

/** Outcome of stages 1–7. `failed` ends the run with Actor.fail and no charge. */
export type PipelineOutcome =
    | { status: 'failed'; reason: FailureReason; message: string }
    | {
          status: 'rendered';
          question?: string;
          composition: Composition;
          report: RenderedReport;
          places: Place[];
          quality: QualityReport;
          provenance: DataProvenance;
          cap: SpendingCap;
          catalog: Catalog;
          timings: StageTimings;
      };

/** Header data of the report, from the acquisition (data-model.md RunMetadata). */
/**
 * How complete the analyzed data may be (spec 007, research R9): places cut by maxPlaces after validation,
 * and in search mode whether the scraper returned at least maxPlaces rows (so it probably stopped early).
 */
export function collectionInfo(provenance: DataProvenance, quality: QualityReport): CollectionInfo {
    return {
        truncatedByLimit: quality.truncatedByLimit,
        searchLimitReached: provenance.mode === 'search' && provenance.rowsReceived >= provenance.maxPlaces,
    };
}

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
 * here charges or stores output: output and charge are stage 8 (`runActor`, spec 006).
 */
export async function runPipeline(rawInput: unknown, deps: PipelineDeps): Promise<PipelineOutcome> {
    const { gateway, llm, logger } = deps;
    const timings: StageTimings = {};
    let started = Date.now();
    const lap = (stage: keyof StageTimings) => {
        const now = Date.now();
        timings[stage] = now - started;
        started = now;
    };
    const catalog = createCatalog();
    const parsed = parseInputOrError(rawInput);
    if (!parsed.ok) return { status: 'failed', reason: 'input', message: parsed.message };

    // Stage 1b (spec 006 FR-012): the user's spending limit, before any paid work.
    const cap = deps.charger
        ? spendingCap(deps.charger.pricing(), parsed.input.maxPlaces)
        : spendingCap(
              { payPerEvent: false, prices: {}, maxTotalChargeUsd: Infinity, chargedUsd: 0 },
              parsed.input.maxPlaces,
          );
    if (cap.kind === 'insufficient') {
        logger.error('Spending limit too low for a report', { limitUsd: cap.limitUsd, requiredUsd: cap.requiredUsd });
        return { status: 'failed', reason: 'spending-limit', message: spendingLimitMessage(cap) };
    }
    if (cap.kind === 'reduced') {
        logger.warning(
            `Maximum places reduced from ${cap.requested} to ${cap.applied} to stay within your maximum cost per run.`,
        );
    }
    const input = { ...parsed.input, maxPlaces: cap.applied };
    lap('input');

    const request = toAcquisitionRequest(input);
    if (request.mode === 'dataset' && request.ignoredSearch) {
        logger.warning('Both a dataset ID and search terms were given: using the dataset, the search is ignored.');
    }
    logger.info('Acquiring data', { mode: request.mode, maxPlaces: request.maxPlaces });

    const acquired = await acquire(request, gateway);
    if (acquired.status === 'failed') {
        logger.error('Data acquisition failed', { reason: acquired.reason, ...acquired.details });
        return { status: 'failed', reason: 'acquire', message: acquired.message };
    }
    logger.info('Data acquired', { ...acquired.provenance });
    lap('acquire');

    const validation = validateAndNormalize(acquired.rows, { maxPlaces: request.maxPlaces });
    if (validation.status === 'rejected') {
        logger.error('Dataset rejected', { reason: validation.reason, ...validation.details });
        return { status: 'failed', reason: 'validate', message: validation.message };
    }
    logger.info('Dataset accepted', {
        places: validation.places.length,
        language: validation.quality.profile.language,
        modules: validation.quality.modules,
    });

    lap('validate');

    // Stages 5–6: module choice from the question, module runs and layout (spec 004).
    const composition = await compose({
        ...(input.question ? { question: input.question } : {}),
        places: validation.places,
        quality: validation.quality,
        collection: collectionInfo(acquired.provenance, validation.quality),
        catalog,
        llm,
        logger,
        ...(deps.layoutDiagnostics ? { layoutDiagnostics: true } : {}),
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

    lap('compose');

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
    lap('render');
    return {
        status: 'rendered',
        ...(input.question ? { question: input.question } : {}),
        composition,
        report,
        places: validation.places,
        quality: validation.quality,
        provenance: acquired.provenance,
        cap,
        catalog,
        timings,
    };
}

export interface ActorDeps extends PipelineDeps {
    output: OutputStore;
    charger: Charger;
    /** Run id for the idempotency keys of the charges. */
    runId: string;
}

/** Outcome of the whole run (stages 1–8). */
export type ActorOutcome =
    | { status: 'failed'; reason: FailureReason; message: string }
    | {
          status: 'delivered';
          summary: RunSummary;
          charged: { event: string; requested: number; charged: number; error?: string }[];
          timings: StageTimings;
      };

/**
 * The whole run: stages 1–7, then stage 8 (spec 006: output, summary, charge). Nothing is charged before the three
 * outputs are saved; every failure before that ends with `failed` and no event.
 */
export async function runActor(rawInput: unknown, deps: ActorDeps): Promise<ActorOutcome> {
    const rendered = await runPipeline(rawInput, deps);
    if (rendered.status === 'failed') return rendered;
    const started = Date.now();
    const delivered = await deliverReport(rendered, deps);
    if (delivered.status === 'failed') return { status: 'failed', reason: 'deliver', message: delivered.message };
    const timings = { ...rendered.timings, deliver: Date.now() - started };
    await saveRejectedLayouts(rendered.composition, deps);
    const events = Object.fromEntries(delivered.charged.map((c) => [c.event, c.charged]));
    deps.logger.info(
        `Run output saved: report ${delivered.outputs.reportBytes} bytes, places.json ${delivered.outputs.detailsBytes} ` +
            `bytes, summary ${delivered.outputs.summaryBytes} bytes.`,
        { events, timingsMs: timings },
    );
    return { status: 'delivered', summary: delivered.summary, charged: delivered.charged, timings };
}

/**
 * Operator diagnostics (spec 012): the rejected layout answers go to the run's key-value store, after the outputs and
 * the charges, never into the dataset or the log. Best effort: a failure here never fails the run.
 */
async function saveRejectedLayouts(composition: Composition, deps: ActorDeps): Promise<void> {
    if (!deps.layoutDiagnostics || !composition.rejectedLayouts?.length) return;
    try {
        await deps.output.saveRecord(
            LAYOUT_REJECTED_KEY,
            JSON.stringify(composition.rejectedLayouts, null, 2),
            'application/json; charset=utf-8',
        );
        deps.logger.info('Layout diagnostics saved', { answers: composition.rejectedLayouts.length });
    } catch (err) {
        deps.logger.warning('Layout diagnostics not saved', {
            error: err instanceof Error ? err.message : String(err),
        });
    }
}
