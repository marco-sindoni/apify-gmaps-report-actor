import { EVENTS, OUTPUT } from './constants.js';
import type { ChargerPricing } from './charge.js';

/** How many places the user's spending limit covers (data-model.md SpendingCap). */
export type SpendingCap =
    | { kind: 'none'; requested: number; applied: number }
    | { kind: 'reduced'; requested: number; applied: number; limitUsd: number }
    | { kind: 'insufficient'; requested: number; applied: number; limitUsd: number; requiredUsd: number };

/** Rounds a USD amount up to the cent, so the suggested limit is always enough. */
const ceilCents = (usd: number) => Math.ceil(usd * 100 - 1e-9) / 100;

/**
 * Stage 1b (FR-012, research R4): before acquisition, the places covered by the limit together with the report event.
 * Pure: prices and limit come from the charger.
 */
export function spendingCap(pricing: ChargerPricing, maxPlaces: number): SpendingCap {
    const none = { kind: 'none', requested: maxPlaces, applied: maxPlaces } as const;
    if (!pricing.payPerEvent || !Number.isFinite(pricing.maxTotalChargeUsd)) return none;
    const reportPrice = pricing.prices[EVENTS.report] ?? 0;
    const placePrice = pricing.prices[EVENTS.placeAnalyzed] ?? 0;
    const limitUsd = pricing.maxTotalChargeUsd;
    const left = limitUsd - pricing.chargedUsd;
    const requiredUsd = ceilCents(pricing.chargedUsd + reportPrice + OUTPUT.minPlaces * placePrice);
    if (left + 1e-9 < reportPrice) {
        return { kind: 'insufficient', requested: maxPlaces, applied: 0, limitUsd, requiredUsd };
    }
    if (placePrice <= 0) return none;
    const covered = Math.floor((left - reportPrice) / placePrice + 1e-9);
    if (covered < OUTPUT.minPlaces) {
        return { kind: 'insufficient', requested: maxPlaces, applied: 0, limitUsd, requiredUsd };
    }
    if (covered < maxPlaces) return { kind: 'reduced', requested: maxPlaces, applied: covered, limitUsd };
    return none;
}

/** Message of a run stopped by the spending limit (contracts/output.md). */
export function spendingLimitMessage(cap: Extract<SpendingCap, { kind: 'insufficient' }>): string {
    return (
        `Your maximum cost per run (${cap.limitUsd.toFixed(2)} $) does not cover a report with at least ` +
        `${OUTPUT.minPlaces} places: set it to at least ${cap.requiredUsd.toFixed(2)} $.`
    );
}
