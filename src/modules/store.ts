import type { ModuleId } from '../data/types.js';
import type { AggregateRow, ModuleResult, Note } from './types.js';

/** What the composer gets from one run: no tables, scraped text as UntrustedText. */
export interface ComposerPackage {
    runId: string;
    module: ModuleId;
    selection: readonly unknown[];
    aggregates: Record<string, readonly AggregateRow[]>;
    metrics: Record<string, number>;
    notes: readonly Note[];
}

export interface ResultStore {
    /** Adds a run's result under stable keys (research R6). The catalog calls it. */
    add(runId: string, module: ModuleId, result: ModuleResult): void;
    hasRun(runId: string): boolean;
    runIds(): string[];
    /** True when a data or metric key exists (FR-008, O9). */
    has(key: string): boolean;
    /** What get_report_data(key) will serve (O8). */
    get(key: string): unknown;
    keys(): string[];
    composerPackage(runId: string): ComposerPackage;
}

/**
 * Keys: `<runId>.<table>`, `<runId>.<aggregate>`, `<runId>.metrics`, `<runId>.metrics.<name>`, `<runId>.notes`.
 */
export function createResultStore(): ResultStore {
    const data = new Map<string, unknown>();
    const runs = new Map<string, { module: ModuleId; result: ModuleResult }>();

    return {
        add(runId, module, result) {
            if (runs.has(runId)) throw new Error(`Run "${runId}" already exists`);
            runs.set(runId, { module, result });
            for (const [name, rows] of Object.entries(result.tables)) data.set(`${runId}.${name}`, rows);
            for (const [name, rows] of Object.entries(result.aggregates)) data.set(`${runId}.${name}`, rows);
            data.set(`${runId}.metrics`, result.metrics);
            for (const [name, value] of Object.entries(result.metrics)) data.set(`${runId}.metrics.${name}`, value);
            data.set(`${runId}.notes`, result.notes);
        },
        hasRun: (runId) => runs.has(runId),
        runIds: () => [...runs.keys()],
        has: (key) => data.has(key),
        get: (key) => data.get(key),
        keys: () => [...data.keys()],
        composerPackage(runId) {
            const run = runs.get(runId);
            if (!run) throw new Error(`Unknown run "${runId}"`);
            const { selection, aggregates, metrics, notes } = run.result;
            return { runId, module: run.module, selection, aggregates, metrics, notes };
        },
    };
}
