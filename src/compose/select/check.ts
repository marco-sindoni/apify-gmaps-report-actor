import type { ModuleId, QualityReport } from '../../data/types.js';
import type { Catalog } from '../../modules/catalog.js';
import { createResultStore } from '../../modules/store.js';
import type { RefusalCode } from '../../modules/types.js';
import { describeParams } from '../../modules/describe.js';
import { COMPOSE_CONFIG } from '../config.js';
import type { PlannedRun } from '../types.js';
import { SelectionSchema } from './schema.js';

export type SelectionErrorCode =
    'format' | 'no-runs' | 'too-many-runs' | 'duplicate-run-id' | 'category-not-found' | RefusalCode;

export interface SelectionError {
    code: SelectionErrorCode;
    /** English, says what is allowed. */
    message: string;
    module?: string;
    /** For category-not-found: the category as written by the composer. */
    category?: string;
}

export interface CheckedSelection {
    runs: PlannedRun[];
    language: string;
    uncovered: { part: string; reason: string }[];
}

export type SelectionCheck = { ok: true; selection: CheckedSelection } | { ok: false; errors: SelectionError[] };

export interface SelectionContext {
    catalog: Catalog;
    quality: QualityReport;
    /** Lower-cased category → spelling in the data (every category of the dataset). */
    categories: ReadonlyMap<string, { name: string }>;
}

/** Settings holding category names, checked against the category list. */
const CATEGORY_SETTINGS = ['categories', 'excludeCategories'] as const;

/** Parses the answer as JSON, tolerating a fenced block around it. */
function parseJson(content: string): unknown {
    const trimmed = content.trim();
    const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
    return JSON.parse(fenced?.[1] ?? trimmed);
}

/**
 * Structured output answers every setting, with null for "default" (see selectionJsonSchema): nulls, empty
 * texts and empty lists in a run's `as` and `params` are removed, and so are objects left empty, before
 * validation. Settings of other modules (the schema lists all of them) are removed in checkSelection.
 */
function withoutNulls(raw: unknown): unknown {
    if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { runs?: unknown }).runs)) return raw;
    const strip = (value: unknown): unknown => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value)) {
            if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
            const s = strip(v);
            if (s && typeof s === 'object' && !Array.isArray(s) && Object.keys(s).length === 0) continue;
            out[k] = s;
        }
        return out;
    };
    const runs = (raw as { runs: unknown[] }).runs.map((run) => {
        if (!run || typeof run !== 'object') return run;
        const { as, params, ...rest } = run as Record<string, unknown>;
        return { ...rest, ...(as === null || as === undefined ? {} : { as }), params: strip(params) };
    });
    return { ...raw, runs };
}

/** The settings of the run's own module: the structured output lists the settings of every module. */
function ownSettings(catalog: Catalog, module: string, params: Record<string, unknown>): Record<string, unknown> {
    if (!(catalog.moduleIds() as readonly string[]).includes(module)) return { ...params };
    const own = new Set(Object.keys(describeParams(catalog.declaration(module as ModuleId).paramsSchema)));
    return Object.fromEntries(Object.entries(params).filter(([k]) => own.has(k)));
}

/**
 * Checks the select answer before anything runs (FR-008, research R4): format, number of runs, catalog checks
 * (module, availability, settings, run name), categories present in the data. All errors are collected.
 * Categories are rewritten with the spelling found in the data.
 */
export function checkSelection(content: string, ctx: SelectionContext): SelectionCheck {
    let raw: unknown;
    try {
        raw = parseJson(content);
    } catch {
        return {
            ok: false,
            errors: [{ code: 'format', message: 'The answer is not valid JSON: answer with the JSON object only.' }],
        };
    }
    const parsed = SelectionSchema.safeParse(withoutNulls(raw));
    if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'answer'}: ${i.message}`).join('; ');
        return {
            ok: false,
            errors: [
                {
                    code: 'format',
                    message: `The answer does not match the format { runs: [{ module, params, as? }], language, uncovered: [{ part, reason }] }: ${issues}.`,
                },
            ],
        };
    }
    const { runs, language, uncovered } = parsed.data;
    const errors: SelectionError[] = [];

    if (runs.length === 0 && uncovered.length === 0) {
        errors.push({
            code: 'no-runs',
            message:
                'Choose at least one module, or list in "uncovered" the parts of the question the catalog cannot answer.',
        });
    }
    if (runs.length > COMPOSE_CONFIG.MAX_RUNS) {
        errors.push({
            code: 'too-many-runs',
            message: `At most ${COMPOSE_CONFIG.MAX_RUNS} runs are allowed; this answer has ${runs.length}. Keep the most relevant ones.`,
        });
    }

    const planned: PlannedRun[] = [];
    const names = new Set<string>();
    const emptyStore = createResultStore();
    for (const run of runs.slice(0, COMPOSE_CONFIG.MAX_RUNS)) {
        const params = ownSettings(ctx.catalog, run.module, run.params);
        // Category settings take only categories of the data, rewritten with their spelling (explore: excludeCategories).
        for (const setting of CATEGORY_SETTINGS) {
            const values = params[setting];
            if (!Array.isArray(values)) continue;
            const rewritten: string[] = [];
            for (const value of values) {
                const found = typeof value === 'string' ? ctx.categories.get(value.trim().toLowerCase()) : undefined;
                if (found) rewritten.push(found.name);
                else {
                    errors.push({
                        code: 'category-not-found',
                        module: run.module,
                        category: String(value),
                        message: `Category ${JSON.stringify(value)} is not in the data: use only categories from the "categories" list, or none.`,
                    });
                }
            }
            params[setting] = rewritten;
        }
        const request = { module: run.module, params, ...(run.as ? { as: run.as } : {}) };
        const refusal = ctx.catalog.check(request, ctx.quality, emptyStore);
        if (refusal) {
            errors.push({ code: refusal.code, module: run.module, message: refusal.message });
            continue;
        }
        // A second run of a module without a name gets the first free one ("explore2"): the 009 real runs
        // showed the composer repeating the same answer when asked to name it.
        let as = run.as;
        if (as === undefined && names.has(run.module)) {
            for (let n = 2; as === undefined; n++) if (!names.has(`${run.module}${n}`)) as = `${run.module}${n}`;
        }
        const runId = as ?? run.module;
        if (names.has(runId)) {
            errors.push({
                code: 'duplicate-run-id',
                module: run.module,
                message: `Two runs are named "${runId}": give each run of the same module a distinct "as" (e.g. "${run.module}2").`,
            });
            continue;
        }
        names.add(runId);
        planned.push({ module: run.module as ModuleId, params, ...(as ? { as } : {}), source: 'llm' });
    }

    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, selection: { runs: planned, language, uncovered } };
}
