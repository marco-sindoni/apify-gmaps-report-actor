import type { LayoutOrigin, UserNote } from '../compose/types.js';

/** Data of the run shown in the page header (data-model.md RunMetadata). */
export interface RunMetadata {
    source: { kind: 'search'; terms: string[]; location: string } | { kind: 'dataset'; datasetId: string };
    placeCount: number;
    /** ISO date-time of the run: the only source of time, so rendering stays deterministic. */
    generatedAt: string;
}

export type TextsLanguage = 'it' | 'en';

/** data-model.md ReportLocale. */
export interface ReportLocale {
    language: string;
    numberLocale: string;
    texts: TextsLanguage;
}

/** data-model.md PreparedProgram. */
export interface PreparedProgram {
    program: string;
    dataKeys: string[];
    missingPlaceholders: string[];
    prunedStatements: string[];
    maps: { statementId: string; dataKey: string }[];
}

export type EmbeddedData = Record<string, unknown>;

export const BASEMAP_NEUTRAL_REASONS = [
    'no-map',
    'disabled',
    'not-configured',
    'no-points',
    'area-too-large',
    'daily-cap',
    'usage-unavailable',
    'provider-error',
] as const;
export type BasemapNeutralReason = (typeof BASEMAP_NEUTRAL_REASONS)[number];

/** Reasons that the reader is told about (data-model.md Basemap). */
export const BASEMAP_NOTED_REASONS: ReadonlySet<BasemapNeutralReason> = new Set([
    'provider-error',
    'daily-cap',
    'usage-unavailable',
]);

export interface BasemapTile {
    x: number;
    y: number;
    dataUri: string;
}

/** data-model.md Basemap. */
export type Basemap =
    | {
          kind: 'tiles';
          zoom: number;
          /** Global pixel of the top-left corner of the first tile at `zoom`. */
          origin: { x: number; y: number };
          /** Sorted by (x, y), at most MAP_MAX_TILES. */
          tiles: BasemapTile[];
          attribution: string;
          credits: number;
      }
    | { kind: 'neutral'; reason: BasemapNeutralReason; credits: number };

/** data-model.md MapConfig. */
export interface MapConfig {
    /** The operator turned the switch on (REPORT_MAP_TILES=on), even if something else is missing. */
    requested: boolean;
    enabled: boolean;
    apiKey?: string;
    dailyCredits: number;
    usageToken?: string;
}

/** data-model.md MapUsage. */
export interface MapUsage {
    credits: number;
    runs: number;
}

/** Outcome of a credit reservation (research R9). */
export type ReserveResult = 'reserved' | 'over-cap' | 'unavailable';

/** contracts/render.md MapDeps. */
export interface MapDeps {
    config: MapConfig;
    fetchTile(z: number, x: number, y: number, signal: AbortSignal): Promise<Uint8Array>;
    usage: { reserve(day: string, credits: number, cap: number): Promise<ReserveResult> };
    /** UTC day of the reservation, `YYYY-MM-DD`; defaults to today. */
    today?: () => string;
    /** Tests only: shorter download limits. */
    limits?: { perTileMs: number; totalMs: number };
}

/** data-model.md RenderedReport. */
export interface RenderedReport {
    html: string;
    bytes: number;
    layoutOrigin: LayoutOrigin | 'render-fallback';
    locale: ReportLocale;
    basemap: { kind: 'tiles' | 'neutral'; reason?: BasemapNeutralReason; credits: number };
    notes: UserNote[];
    warnings: string[];
}

/** The notes as shown in the page: message in the report language, generated text apart (FR-018). */
export interface PageNote {
    code: string;
    message: string;
    generated: string[];
}

/** Settings of one executed analysis, in the report language (009 real runs). */
export interface PageFilters {
    title: string;
    items: { label: string; value: string }[];
}

/** Content of the `report-config` block read by the page. */
export interface PageConfig {
    language: string;
    numberLocale: string;
    texts: Record<string, string>;
    header: { title: string; source: string; places: string; generated: string };
    notes: PageNote[];
    filters: PageFilters[];
    basemap: Basemap | null;
}
