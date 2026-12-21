import { describe, expect, it } from 'vitest';
import {
    groupCategories,
    MAX_BARS,
    MAX_SLICES,
    REMAINDER_LABELS,
} from '../../src/render/browser/components/chart-data.js';
import { FIXED_LABELS } from '../../src/render/labels.js';

const formatWeekdayLong = (day: number, locale: string) =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + day));
const other = (n: number) => `Other (${n})`;

describe('groupCategories (research R4, FR-019)', () => {
    it('sorts one series by value and merges the rest into Other', () => {
        const labels = Array.from({ length: 38 }, (_, i) => `c${i}`);
        const values = labels.map((_, i) => i + 1); // c37 is the largest
        const g = groupCategories(labels, [{ category: 'Places', values }], MAX_BARS, other);
        expect(g.labels).toHaveLength(MAX_BARS);
        expect(g.labels[0]).toBe('c37');
        expect(g.labels.at(-1)).toBe('Other (24)');
        expect(g.otherCount).toBe(24);
        const total = values.reduce((a, b) => a + b, 0);
        expect(g.series[0]!.values.reduce((a, b) => a! + b!, 0)).toBe(total);
    });
    it('keeps small charts as they are, sorted', () => {
        const g = groupCategories(['a', 'b', 'c'], [{ category: 'x', values: [1, 3, 2] }], MAX_BARS, other);
        expect(g).toEqual({ labels: ['b', 'c', 'a'], series: [{ category: 'x', values: [3, 2, 1] }], otherCount: 0 });
    });
    it('keeps the remainder row of the data after the real categories, in every language', () => {
        for (const label of [
            FIXED_LABELS.en.other,
            FIXED_LABELS.it.other,
            FIXED_LABELS.en.others,
            FIXED_LABELS.it.others,
        ]) {
            expect(REMAINDER_LABELS.has(label)).toBe(true);
            const g = groupCategories(
                [label, 'a', 'b'],
                [{ category: '', values: [9, 1, 2] }],
                15,
                other,
                REMAINDER_LABELS,
            );
            expect(g.labels).toEqual(['b', 'a', label]);
        }
    });
    it('keeps the days in the order of the week, in every language', () => {
        for (const locale of ['en-US', 'it-IT']) {
            const days = [2, 0, 6, 5].map((day) => formatWeekdayLong(day, locale));
            const g = groupCategories(days, [{ category: '', values: [9, 1, 2, 4] }], MAX_BARS, other);
            expect(g.labels).toEqual([days[1], days[0], days[3], days[2]]);
            expect(g.series[0]!.values).toEqual([1, 9, 4, 2]);
        }
    });
    it('cuts pies to seven slices including Other', () => {
        const labels = Array.from({ length: 10 }, (_, i) => `s${i}`);
        const g = groupCategories(labels, [{ category: '', values: labels.map(() => 1) }], MAX_SLICES, other);
        expect(g.labels).toHaveLength(MAX_SLICES);
        expect(g.labels.at(-1)).toBe('Other (4)');
    });
    it('keeps the order of several series and sums the rest per series', () => {
        const labels = Array.from({ length: 20 }, (_, i) => `c${i}`);
        const a = labels.map(() => 1);
        const b = labels.map(() => 2);
        const g = groupCategories(
            labels,
            [
                { category: 'a', values: a },
                { category: 'b', values: b },
            ],
            MAX_BARS,
            other,
        );
        expect(g.labels.slice(0, 3)).toEqual(['c0', 'c1', 'c2']);
        expect(g.series[0]!.values.at(-1)).toBe(6);
        expect(g.series[1]!.values.at(-1)).toBe(12);
    });
    it('treats non-numbers as missing', () => {
        const g = groupCategories(['a', 'b'], [{ category: 'x', values: [null, 2] }], MAX_BARS, other);
        expect(g.series[0]!.values).toEqual([2, null]);
    });
});
