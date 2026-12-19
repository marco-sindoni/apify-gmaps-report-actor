import { describe, expect, it } from 'vitest';
import { runActor } from '../../src/pipeline.js';
import { newYorkRows } from '../data/helpers.js';
import { actorDeps, FakeCharger, FakeOutputStore } from './fakes.js';

/** A charger whose clock is the number of store calls made so far. */
function sharedClock() {
    const output = new FakeOutputStore();
    const charger = new FakeCharger();
    charger.clock = () => output.calls.length;
    return { output, charger };
}

describe('charging in the run (US3, FR-010, FR-011)', () => {
    it('charges 1 report + 1 per analyzed place, after the three outputs are saved', async () => {
        const { output, charger } = sharedClock();
        const { deps } = actorDeps({ output, charger });
        const outcome = await runActor({ datasetId: 'ny' }, deps);
        if (outcome.status !== 'delivered') throw new Error('not delivered');
        expect(charger.total('report')).toBe(1);
        expect(charger.total('place-analyzed')).toBe(outcome.summary.placesAnalyzed);
        const pushedAt = output.calls.findIndex((c) => c.op === 'pushSummary') + 1;
        for (const c of charger.charges) expect(c.at).toBeGreaterThanOrEqual(pushedAt);
    });

    it.each([
        ['rejected dataset', { datasetId: 'bad' }],
        ['missing dataset', { datasetId: 'nope' }],
        ['invalid input', { maxPlaces: 5 }],
    ])('charges nothing for a %s', async (_name, input) => {
        const { deps, charger, output } = actorDeps({
            datasets: { bad: [{ hello: 'world' }, { foo: 1 }], ny: newYorkRows() },
        });
        const outcome = await runActor(input, deps);
        expect(outcome.status).toBe('failed');
        expect(charger.charges).toEqual([]);
        expect(output.calls).toEqual([]);
    });

    it('charges nothing when saving fails or the run stops before saving', async () => {
        for (const key of ['report.html', 'places.json', 'summary']) {
            const output = new FakeOutputStore();
            output.failOn = key;
            const { deps, charger } = actorDeps({ output });
            expect((await runActor({ datasetId: 'ny' }, deps)).status).toBe('failed');
            expect(charger.charges).toEqual([]);
        }
        const { deps, charger } = actorDeps();
        deps.llm = { complete: () => Promise.reject(new Error('interrupted')) };
        await expect(runActor({ datasetId: 'ny', question: 'who first?' }, deps)).rejects.toThrow('interrupted');
        expect(charger.charges).toEqual([]);
    });

    it('stays delivered when charging fails or hits the limit, logging the uncharged events', async () => {
        const failing = new FakeCharger();
        failing.throwOn = 'place-analyzed';
        const a = actorDeps({ charger: failing });
        expect((await runActor({ datasetId: 'ny' }, a.deps)).status).toBe('delivered');
        expect(a.lines.some((l) => /^error Charging failed: \d+ "place-analyzed" events/.test(l))).toBe(true);

        const limited = new FakeCharger(true, undefined, 0.8);
        const b = actorDeps({ charger: limited });
        // The limit check would reduce maxPlaces first; pretend the price rose after the check.
        b.deps.charger = {
            pricing: () => ({ ...limited.pricing(), maxTotalChargeUsd: Infinity }),
            chargedCount: (e) => limited.chargedCount(e),
            charge: (e, n) => limited.charge(e, n),
        };
        expect((await runActor({ datasetId: 'ny' }, b.deps)).status).toBe('delivered');
        expect(limited.total('place-analyzed')).toBe(30);
        expect(b.lines.some((l) => l.startsWith('warning Charging limit reached'))).toBe(true);
    });
});

describe('restart (FR-014)', () => {
    it('charges nothing more when the same run repeats all stages', async () => {
        const charger = new FakeCharger();
        const first = actorDeps({ charger });
        await runActor({ datasetId: 'ny' }, first.deps);
        const after = charger.charges.length;
        const second = actorDeps({ charger });
        expect((await runActor({ datasetId: 'ny' }, second.deps)).status).toBe('delivered');
        expect(charger.charges.length).toBe(after);
        expect(charger.total('report')).toBe(1);
    });
});

describe('spending limit stage 1b (FR-012, SC-003)', () => {
    it('stops before acquisition when the limit is too low, without charging', async () => {
        const charger = new FakeCharger(true, undefined, 0.55);
        const { deps, gateway, output } = actorDeps({ charger });
        const outcome = await runActor({ searchTerms: ['pizza'], location: 'Bergamo, Italy' }, deps);
        expect(outcome).toEqual({
            status: 'failed',
            reason: 'spending-limit',
            code: 'spending-limit',
            message:
                'Your maximum cost per run (0.55 $) does not cover a report with at least 10 places: set it to at least 0.60 $.',
        });
        expect(gateway.calls).toEqual({ runScraper: [], getDataset: [], listItems: [] });
        expect(output.calls).toEqual([]);
        expect(charger.charges).toEqual([]);
    });

    it('reduces maxPlaces to what the limit covers and says so in the summary', async () => {
        const charger = new FakeCharger(true, undefined, 0.8);
        const { deps, lines } = actorDeps({ charger });
        const outcome = await runActor({ datasetId: 'ny', maxPlaces: 100 }, deps);
        if (outcome.status !== 'delivered') throw new Error('not delivered');
        expect(outcome.summary.limitReduced).toEqual({ requested: 100, applied: 30, reason: 'spending-limit' });
        expect(outcome.summary.placesAnalyzed).toBeLessThanOrEqual(30);
        expect(charger.total('place-analyzed')).toBe(outcome.summary.placesAnalyzed);
        expect(lines).toContain(
            'warning Maximum places reduced from 100 to 30 to stay within your maximum cost per run.',
        );
    });

    it('passes the reduced limit to the scraper in search mode', async () => {
        const charger = new FakeCharger(true, undefined, 0.8);
        const { deps, gateway } = actorDeps({ charger });
        await runActor({ searchTerms: ['pizza'], location: 'Bergamo, Italy', maxPlaces: 100 }, deps);
        expect(gateway.calls.runScraper[0]?.input.maxCrawledPlacesPerSearch).toBe(30);
    });
});

describe('runs that are not pay-per-event (owner, local, not monetized)', () => {
    it('charges nothing and logs no limit warning', async () => {
        const charger = new FakeCharger(false);
        const { deps, lines } = actorDeps({ charger });
        const outcome = await runActor({ datasetId: 'ny' }, deps);
        expect(outcome.status).toBe('delivered');
        expect(charger.charges).toEqual([]);
        expect(lines.some((l) => l.startsWith('info Not a pay-per-event run: nothing charged.'))).toBe(true);
        expect(lines.some((l) => l.includes('Charging limit reached'))).toBe(false);
    });
});
