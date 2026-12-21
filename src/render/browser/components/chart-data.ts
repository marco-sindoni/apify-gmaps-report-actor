/** Limits and category grouping for charts and tables (research R4, FR-020): pure, tested in Node. */

/** Rows per table page. */
export const PAGE_SIZE = 25;

export const MAX_BARS = 15;
export const MAX_SLICES = 7;
export const BAR_ROW_PX = 28;

/** Labels of the remainder rows of the analyses, in the report languages (FIXED_LABELS; a test keeps them equal). */
export const REMAINDER_LABELS: ReadonlySet<string> = new Set([
    'Other categories',
    'Altre categorie',
    'Others',
    'Altri',
]);

/** Names of the days as the analyses write them, Monday first: a scale, never sorted by value. */
const WEEKDAYS: readonly (readonly string[])[] = [
    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'],
];

/** Position in the week of every label when they are all days, else undefined. */
export function weekOrder(labels: readonly string[]): number[] | undefined {
    const names = WEEKDAYS.find((week) => labels.length > 0 && labels.every((l) => week.includes(l)));
    return names && labels.map((l) => names.indexOf(l));
}

export interface ChartSeries {
    category: string;
    values: (number | null)[];
}

export interface ChartData {
    labels: string[];
    series: ChartSeries[];
    /** Number of categories merged into the last label, 0 if none. */
    otherCount: number;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * One series: sorted by value, largest first, cut to `max` with the rest summed into "Other".
 * Several series: order kept, the rest summed per series.
 * A label of `last` is a bucket of the data itself ("Other categories"): always after the real categories.
 */
export function groupCategories(
    labels: readonly string[],
    series: readonly ChartSeries[],
    max: number,
    otherLabel: (count: number) => string,
    last: ReadonlySet<string> = new Set(),
): ChartData {
    const n = labels.length;
    const clean = series.map((s) => ({ category: s.category, values: labels.map((_, i) => num(s.values[i])) }));
    let order = labels.map((_, i) => i);
    const week = weekOrder(labels);
    if (week) {
        order.sort((a, b) => week[a]! - week[b]!);
    } else if (clean.length === 1) {
        const v = clean[0]!.values;
        const bucket = (i: number) => (last.has(labels[i]!) ? 1 : 0);
        order.sort((a, b) => bucket(a) - bucket(b) || (v[b] ?? -Infinity) - (v[a] ?? -Infinity) || a - b);
    }
    if (n <= max) {
        return {
            labels: order.map((i) => labels[i]!),
            series: clean.map((s) => ({ category: s.category, values: order.map((i) => s.values[i]!) })),
            otherCount: 0,
        };
    }
    const keep = order.slice(0, max - 1);
    const rest = order.slice(max - 1);
    order = keep;
    return {
        labels: [...keep.map((i) => labels[i]!), otherLabel(rest.length)],
        series: clean.map((s) => ({
            category: s.category,
            values: [...keep.map((i) => s.values[i]!), rest.reduce((sum, i) => sum + (s.values[i] ?? 0), 0)],
        })),
        otherCount: rest.length,
    };
}
