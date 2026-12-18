import type { z } from 'zod';
import type { CoverageField, DatasetProfile, ModuleId, Place } from '../data/types.js';

/** Text scraped from the web, marked so the composer can never mistake it for instructions (principle III). */
export interface UntrustedText {
    untrusted: string;
}

/** A code-generated note about a module result (closed list of codes per module). */
export interface Note {
    code: string;
    message: string;
}

/** One row of an aggregate; `label` is UntrustedText when it comes from scraped data. */
export interface AggregateRow {
    key: string;
    label: string | UntrustedText;
    count: number;
}

/** Result shared by every module (data-model.md ModuleResult). */
export interface ModuleResult {
    /** Full tables for the report, served by reference (A1.4). */
    tables: Record<string, readonly unknown[]>;
    /** Top-K rows for the composer; scraped text is UntrustedText. */
    selection: readonly unknown[];
    aggregates: Record<string, readonly AggregateRow[]>;
    /** Named numbers for the placeholders of generated text (A1.5). */
    metrics: Record<string, number>;
    notes: readonly Note[];
}

export interface ModuleContext {
    profile: DatasetProfile;
}

/** How a number is shown in the report (spec 005, research R3). */
export const NUMBER_FORMATS = ['count', 'rating', 'score', 'percent', 'decimal', 'coordinate'] as const;
export type NumberFormat = (typeof NUMBER_FORMATS)[number];

export interface ColumnDeclaration {
    name: string;
    description: string;
    /** Numeric columns only; a column without format is shown as text. */
    format?: NumberFormat;
}

export interface TableDeclaration {
    name: string;
    description: string;
    columns: readonly ColumnDeclaration[];
    /** Columns copied into the run summary's top rows (spec 006); a subset of `columns`. */
    summaryColumns?: readonly string[];
    /** Column holding the place id: the table has one row per place and goes into places.json (spec 006). */
    placeKey?: string;
    /** Columns copied into places.json for each place, with `placeKey` (spec 006); a subset of `columns`. */
    placeColumns?: readonly string[];
}

export interface MetricDeclaration {
    name: string;
    description: string;
    /** Defaults to `decimal`. */
    format?: NumberFormat;
}

export interface HeadlineMetric {
    metric: string;
    label: string;
}

interface ModuleMeta {
    id: ModuleId;
    title: string;
    description: string;
    questions: readonly string[];
    /** Dataset fields the module depends on (descriptive: availability comes from spec 001). */
    requires: readonly CoverageField[];
    tables: readonly TableDeclaration[];
    aggregates: readonly string[];
    metrics: readonly MetricDeclaration[];
    /** Up to four metrics shown first, with short labels without digits (spec 004, research R9). */
    headline?: readonly HeadlineMetric[];
    resultSchema: z.ZodType<ModuleResult>;
}

/** A module as written: typed params (data-model.md ModuleDefinition). */
export interface ModuleDefinition<P> extends ModuleMeta {
    /** Strict schema with defaults: `{}` must be valid. */
    paramsSchema: z.ZodType<P>;
    /** Pure and synchronous: no network, no LLM, no charging. */
    run(places: readonly Place[], params: P, ctx: ModuleContext): ModuleResult;
}

/** A module as registered in the catalog: params type erased, checked by `paramsSchema` before `run`. */
export interface RegisteredModule extends ModuleMeta {
    paramsSchema: z.ZodType;
    run(places: readonly Place[], params: unknown, ctx: ModuleContext): ModuleResult;
}

export function defineModule<P>(definition: ModuleDefinition<P>): RegisteredModule {
    return { ...definition, run: (places, params, ctx) => definition.run(places, params as P, ctx) };
}

/** A request to run a module (data-model.md RunRequest). */
export interface RunRequest {
    module: string;
    params?: unknown;
    /** Run name; defaults to the module id, required from the second run of the same module. */
    as?: string;
}

export const RUN_ID_PATTERN = /^[a-z][A-Za-z0-9]{0,31}$/;

export type RefusalCode =
    'unknown-module' | 'module-unavailable' | 'invalid-params' | 'duplicate-run-id' | 'invalid-run-id';

export interface RunRefusal {
    status: 'refused';
    code: RefusalCode;
    /** English, says what is allowed. */
    message: string;
}
