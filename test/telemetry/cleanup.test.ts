import { describe, expect, it } from 'vitest';
import { selectExpired } from '../../actors/telemetry-cleanup/src/select.js';

const p = 'gmaps-report-telemetry';
const months = (from: [number, number], count: number) =>
    Array.from({ length: count }, (_, i) => {
        const index = from[0] * 12 + from[1] - 1 + i;
        return `${p}-${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
    });

describe('telemetry retention (spec 013 FR-011, research R4)', () => {
    it('in January keeps August–January and deletes July of the year before and older', () => {
        const names = months([2026, 5], 9); // 2026-05 … 2027-01
        expect(selectExpired(names, p, new Date('2027-01-01T02:00:00Z'))).toEqual([
            `${p}-2026-05`,
            `${p}-2026-06`,
            `${p}-2026-07`,
        ]);
    });

    it('ignores other datasets and malformed names', () => {
        const names = [`${p}-2020-01`, 'gmaps-report-fixture-milano', `${p}-2020-13`, `${p}-2020-1`, `x${p}-2020-01`];
        expect(selectExpired(names, p, new Date('2027-01-01T00:00:00Z'))).toEqual([`${p}-2020-01`]);
    });

    it('takes a custom number of months', () => {
        expect(selectExpired(months([2026, 10], 4), p, new Date('2027-01-15T00:00:00Z'), 2)).toEqual([
            `${p}-2026-10`,
            `${p}-2026-11`,
        ]);
    });

    it('returns the oldest first', () => {
        expect(selectExpired([`${p}-2025-03`, `${p}-2024-11`], p, new Date('2027-01-01T00:00:00Z'))).toEqual([
            `${p}-2024-11`,
            `${p}-2025-03`,
        ]);
    });
});
