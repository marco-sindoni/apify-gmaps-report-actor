import { describe, expect, it } from 'vitest';
import { createUsageCounter, usageKey, utcDay } from '../../../src/render/map/usage.js';
import { memoryBackend } from './fakes.js';

const DAY = '2026-12-15';

describe('daily map credit counter', () => {
    it('uses the UTC day in the key', () => {
        expect(utcDay(new Date('2026-12-15T23:30:00-05:00'))).toBe('2026-12-16');
        expect(usageKey(DAY)).toBe('map-credits-2026-12-15');
    });

    it('reserves under the cap and counts credits and runs', async () => {
        const backend = memoryBackend();
        const usage = createUsageCounter(backend);
        expect(await usage.reserve(DAY, 6, 2500)).toBe('reserved');
        expect(await usage.reserve(DAY, 4, 2500)).toBe('reserved');
        expect(backend.data.get('map-credits-2026-12-15')).toEqual({ credits: 10, runs: 2 });
    });

    it('refuses over the cap without writing', async () => {
        const backend = memoryBackend({ 'map-credits-2026-12-15': { credits: 2497, runs: 400 } });
        const usage = createUsageCounter(backend);
        expect(await usage.reserve(DAY, 6, 2500)).toBe('over-cap');
        expect(backend.writes()).toBe(0);
        expect(await usage.reserve(DAY, 3, 2500)).toBe('reserved');
    });

    it('a cap of zero never reserves', async () => {
        expect(await createUsageCounter(memoryBackend()).reserve(DAY, 1, 0)).toBe('over-cap');
    });

    it('a read error, a write error or an unreadable record means unavailable', async () => {
        const failingRead = createUsageCounter({
            get: () => Promise.reject(new Error('down')),
            set: () => Promise.resolve(),
        });
        expect(await failingRead.reserve(DAY, 1, 10)).toBe('unavailable');
        const failingWrite = createUsageCounter({
            get: () => Promise.resolve(undefined),
            set: () => Promise.reject(new Error('down')),
        });
        expect(await failingWrite.reserve(DAY, 1, 10)).toBe('unavailable');
        const garbage = memoryBackend({ 'map-credits-2026-12-15': { credits: 'many' } });
        expect(await createUsageCounter(garbage).reserve(DAY, 1, 10)).toBe('unavailable');
        expect(garbage.writes()).toBe(0);
    });

    it('consecutive runs never exceed the cap (SC-009)', async () => {
        const backend = memoryBackend();
        const usage = createUsageCounter(backend);
        let reserved = 0;
        for (let run = 0; run < 100; run++) if ((await usage.reserve(DAY, 6, 100)) === 'reserved') reserved += 6;
        expect(reserved).toBeLessThanOrEqual(100);
        expect(reserved).toBe(96);
        expect((backend.data.get('map-credits-2026-12-15') as { credits: number }).credits).toBe(96);
    });

    it('days are counted apart', async () => {
        const backend = memoryBackend({ 'map-credits-2026-12-14': { credits: 100, runs: 1 } });
        expect(await createUsageCounter(backend).reserve(DAY, 6, 100)).toBe('reserved');
    });
});
