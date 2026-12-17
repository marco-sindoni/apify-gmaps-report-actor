/**
 * Number formatting by declared format and report language (research R3). Shared by Node (placeholders)
 * and the page (cells, axes): no Node-only imports.
 */
import type { NumberFormat } from '../modules/types.js';
import type { ReportLocale } from './types.js';

export const MISSING_VALUE = '—';

const OPTIONS: Record<NumberFormat, Intl.NumberFormatOptions> = {
    // 'always': Italian CLDR data would otherwise leave four-digit numbers unseparated (1250 instead of 1.250).
    count: { maximumFractionDigits: 0, useGrouping: 'always' },
    score: { maximumFractionDigits: 0, useGrouping: 'always' },
    rating: { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: 'always' },
    percent: { style: 'percent', maximumFractionDigits: 0 },
    decimal: { maximumFractionDigits: 2, useGrouping: 'always' },
    coordinate: { minimumFractionDigits: 5, maximumFractionDigits: 5, useGrouping: false },
};

const cache = new Map<string, Intl.NumberFormat>();

function formatter(format: NumberFormat, numberLocale: string): Intl.NumberFormat {
    const key = `${numberLocale}|${format}`;
    let f = cache.get(key);
    if (!f) {
        f = new Intl.NumberFormat(numberLocale, OPTIONS[format]);
        cache.set(key, f);
    }
    return f;
}

export function formatNumber(value: unknown, format: NumberFormat | undefined, numberLocale: string): string {
    if (typeof value !== 'number' || !Number.isFinite(value)) return MISSING_VALUE;
    return formatter(format ?? 'decimal', numberLocale).format(value);
}

/** Report locale from the composition language (data-model.md ReportLocale). */
export function reportLocale(language: string): ReportLocale {
    const tag = (language || 'en').trim();
    const primary = tag.toLowerCase().split(/[-_]/)[0] ?? 'en';
    if (primary === 'it') return { language: tag, numberLocale: 'it-IT', texts: 'it' };
    if (primary === 'en') return { language: tag, numberLocale: 'en-US', texts: 'en' };
    let numberLocale = 'en-US';
    try {
        const supported = Intl.NumberFormat.supportedLocalesOf([tag]);
        if (supported.length > 0) numberLocale = supported[0]!;
    } catch {
        // invalid tag: keep en-US
    }
    return { language: tag, numberLocale, texts: 'en' };
}
