import { describe, expect, it } from 'vitest';
import { spendingCap, spendingLimitMessage } from '../../src/output/budget.js';
import type { ChargerPricing } from '../../src/output/charge.js';

const pricing = (over: Partial<ChargerPricing> = {}): ChargerPricing => ({
    payPerEvent: true,
    prices: { report: 0.5, 'place-analyzed': 0.01 },
    maxTotalChargeUsd: Infinity,
    chargedUsd: 0,
    ...over,
});

describe('spending limit before acquisition (FR-012, research R4)', () => {
    it('applies no cap without a limit or outside pay-per-event', () => {
        expect(spendingCap(pricing(), 100)).toEqual({ kind: 'none', requested: 100, applied: 100 });
        expect(spendingCap(pricing({ payPerEvent: false, maxTotalChargeUsd: 0.1 }), 100).kind).toBe('none');
    });

    it('applies no cap when the limit covers every requested place', () => {
        expect(spendingCap(pricing({ maxTotalChargeUsd: 1.5 }), 100)).toEqual({
            kind: 'none',
            requested: 100,
            applied: 100,
        });
    });

    it('reduces maxPlaces to the places the limit covers with the report event', () => {
        expect(spendingCap(pricing({ maxTotalChargeUsd: 1 }), 100)).toEqual({
            kind: 'reduced',
            requested: 100,
            applied: 50,
            limitUsd: 1,
        });
    });

    it('stops when the limit covers fewer than 10 places, saying the limit needed', () => {
        const cap = spendingCap(pricing({ maxTotalChargeUsd: 0.55 }), 100);
        expect(cap).toEqual({ kind: 'insufficient', requested: 100, applied: 0, limitUsd: 0.55, requiredUsd: 0.6 });
        if (cap.kind !== 'insufficient') return;
        expect(spendingLimitMessage(cap)).toBe(
            'Your maximum cost per run (0.55 $) does not cover a report with at least 10 places: set it to at least 0.60 $.',
        );
        expect(spendingCap(pricing({ maxTotalChargeUsd: 0.2 }), 100).kind).toBe('insufficient');
    });

    it('treats exactly 10 covered places as enough', () => {
        expect(spendingCap(pricing({ maxTotalChargeUsd: 0.6 }), 100)).toMatchObject({ kind: 'reduced', applied: 10 });
    });

    it('applies no cap on places when places are free, but still needs the report price', () => {
        expect(spendingCap(pricing({ prices: { report: 0.5 }, maxTotalChargeUsd: 1 }), 100).kind).toBe('none');
        expect(spendingCap(pricing({ prices: { report: 0.5 }, maxTotalChargeUsd: 0.4 }), 100).kind).toBe(
            'insufficient',
        );
    });

    it('subtracts what this run already charged (restart)', () => {
        expect(spendingCap(pricing({ maxTotalChargeUsd: 1, chargedUsd: 0.3 }), 100)).toMatchObject({
            kind: 'reduced',
            applied: 20,
        });
    });
});
