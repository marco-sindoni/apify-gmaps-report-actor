import type { ModuleId, Place, QualityReport } from '../../data/types.js';
import type { Catalog } from '../../modules/catalog.js';
import { createResultStore, type ResultStore } from '../../modules/store.js';
import type { CollectionInfo } from '../../modules/types.js';
import type { CallBudget, CallLogger } from '../budget.js';
import { buildCategoryList, countCategories } from '../categories.js';
import { COMPOSE_CONFIG } from '../config.js';
import { correctionMessages } from '../correction.js';
import { note } from '../notes.js';
import type { ExecutedRun, PlannedRun, SelectionOrigin, UserNote } from '../types.js';
import { checkSelection, type CheckedSelection, type SelectionError } from './check.js';
import { selectMessages } from './prompt.js';
import { selectionJsonSchema } from './schema.js';

export interface PlanInput {
    question?: string;
    places: readonly Place[];
    quality: QualityReport;
    catalog: Catalog;
    budget: CallBudget;
    /** How complete the data may be, for the modules (spec 007). */
    collection?: CollectionInfo;
    logger?: CallLogger;
}

/**
 * Log line of a refused choice: error codes and, for refusals of module settings, the module and our
 * own message (closed vocabulary). Never the answer itself, nor categories written by the composer
 * (added after the 009 real runs, where a refused choice lost a filter on correction).
 */
export function logSelectionRejected(
    logger: CallLogger | undefined,
    attempt: 1 | 2,
    errors: readonly SelectionError[],
) {
    logger?.info('Selection rejected', {
        attempt,
        errors: [...new Set(errors.map((e) => e.code))],
        details: errors
            .filter((e) => e.module !== undefined && e.code !== 'category-not-found')
            .map((e) => `${e.module}: ${e.message.slice(0, 200)}`),
    });
}

export interface PlanResult {
    store: ResultStore;
    runs: ExecutedRun[];
    refusedRuns: { module: string; code: string; message: string }[];
    language: string;
    origin: SelectionOrigin;
    notes: UserNote[];
}

const DEFAULT_LANGUAGE = 'en';

/** Available modules of the report without a question (FR-009); explore stays out (spec 009, FR-016). */
function defaultModules(catalog: Catalog, quality: QualityReport) {
    return catalog
        .moduleIds()
        .filter((id) => quality.modules[id]?.available && catalog.declaration(id).inDefaultReport !== false);
}

/** Every available default module with its default settings (FR-009). */
function defaultRuns(catalog: Catalog, quality: QualityReport): PlannedRun[] {
    return defaultModules(catalog, quality).map((module) => ({ module, params: {}, source: 'default' as const }));
}

/** Notes explaining why the question could not be used as asked. */
function notesFromErrors(errors: SelectionError[], quality: QualityReport): UserNote[] {
    const notes: UserNote[] = [note('selection-fallback')];
    const categories = [...new Set(errors.filter((e) => e.code === 'category-not-found').map((e) => e.category))];
    if (categories.length > 0) notes.push(note('category-not-found', undefined, categories.map(String)));
    for (const e of errors.filter((x) => x.code === 'module-unavailable')) {
        const reason = quality.modules[e.module as ModuleId]?.reason;
        notes.push(note('module-unavailable', reason));
    }
    return notes;
}

/** Choice of the modules from the question, with one correction and the default fallback (US1, FR-007–FR-010). */
async function chooseRuns(
    input: PlanInput,
    question: string,
): Promise<{ runs: PlannedRun[]; language: string; origin: SelectionOrigin; notes: UserNote[] }> {
    const { places, quality, catalog, budget } = input;
    const description = catalog.describe(quality);
    const sizes = [COMPOSE_CONFIG.CATEGORY_LIST_LIMIT, ...COMPOSE_CONFIG.CATEGORY_REDUCTION];
    const candidates = sizes.map((size) => selectMessages(question, description, buildCategoryList(places, size)));
    const ctx = { catalog, quality, categories: countCategories(places) };
    const fallback = (notes: UserNote[], language = DEFAULT_LANGUAGE) => ({
        runs: defaultRuns(catalog, quality),
        language,
        origin: 'fallback' as const,
        notes,
    });

    const accepted = (selection: CheckedSelection, corrected: boolean) => {
        const notes: UserNote[] = [];
        const uncovered = selection.uncovered.map((u) => `${u.part}: ${u.reason}`);
        if (selection.runs.length === 0) {
            return fallback([note('question-not-covered', undefined, uncovered)], selection.language);
        }
        if (uncovered.length > 0) notes.push(note('question-not-covered', undefined, uncovered));
        return {
            runs: selection.runs,
            language: selection.language,
            origin: corrected ? ('llm-corrected' as const) : ('llm' as const),
            notes,
        };
    };

    const callSpec = {
        step: 'select' as const,
        inputCap: COMPOSE_CONFIG.SELECT_INPUT_CAP,
        maxOutputTokens: COMPOSE_CONFIG.SELECT_MAX_OUTPUT,
        jsonSchema: selectionJsonSchema(catalog.moduleIds().map((id) => catalog.declaration(id).paramsSchema)),
    };
    const first = await budget.call({ ...callSpec, attempt: 1, candidates });
    if (first.kind === 'too-large') return fallback([note('input-too-large')]);
    if (first.kind !== 'ok') return fallback([note('llm-unavailable')]);
    const firstCheck = checkSelection(first.content, ctx);
    if (firstCheck.ok) {
        budget.accept(first.index);
        return accepted(firstCheck.selection, false);
    }

    logSelectionRejected(input.logger, 1, firstCheck.errors);
    // The correction starts from the messages actually sent (after any reduction).
    const errors = firstCheck.errors.map((e) => e.message);
    const second = await budget.call({
        ...callSpec,
        attempt: 2,
        candidates: [correctionMessages(first.messages, first.content, errors)],
    });
    if (second.kind !== 'ok') return fallback(notesFromErrors(firstCheck.errors, quality));
    const secondCheck = checkSelection(second.content, ctx);
    if (secondCheck.ok) {
        budget.accept(second.index);
        return accepted(secondCheck.selection, true);
    }
    logSelectionRejected(input.logger, 2, secondCheck.errors);
    return fallback(notesFromErrors(secondCheck.errors, quality));
}

/** Plans the runs (from the question or by default) and executes them into a new store. */
export async function planRuns(input: PlanInput): Promise<PlanResult> {
    const { question, places, quality, catalog } = input;
    const store = createResultStore();
    // The always-available explore module alone does not make a report (spec 009): same exit as before.
    const available = defaultModules(catalog, quality);
    if (available.length === 0) {
        const reasons = catalog
            .moduleIds()
            .filter((id) => catalog.declaration(id).inDefaultReport !== false)
            .map((id) => `${id}: ${quality.modules[id]?.reason ?? 'not available'}`)
            .join(' ');
        return {
            store,
            runs: [],
            refusedRuns: [],
            language: DEFAULT_LANGUAGE,
            origin: 'none',
            notes: [note('no-module-available', reasons)],
        };
    }

    const chosen = question
        ? await chooseRuns(input, question)
        : { runs: defaultRuns(catalog, quality), language: DEFAULT_LANGUAGE, origin: 'default' as const, notes: [] };

    const runs: ExecutedRun[] = [];
    const refusedRuns: PlanResult['refusedRuns'] = [];
    for (const planned of chosen.runs) {
        const request = { module: planned.module, params: planned.params, ...(planned.as ? { as: planned.as } : {}) };
        const outcome = catalog.run(request, places, quality, store, input.collection);
        if (outcome.status === 'ok') {
            runs.push({
                runId: outcome.runId,
                module: planned.module,
                params: store.params(outcome.runId),
                source: planned.source,
            });
        } else {
            refusedRuns.push({ module: planned.module, code: outcome.code, message: outcome.message });
        }
    }
    return { store, runs, refusedRuns, language: chosen.language, origin: chosen.origin, notes: chosen.notes };
}
