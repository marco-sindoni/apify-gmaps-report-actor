import { describe, expect, it } from 'vitest';
import { estimateTokens } from '../../src/modules/tokens.js';
import { COMPOSER_TOKEN_CAP } from '../../src/modules/leads/config.js';
import { createCatalog, createResultStore } from '../../src/modules/index.js';
import { runLeads } from '../../src/modules/leads/index.js';
import { milano, newYork, params } from './helpers.js';

/** 1,000 places from the real fixtures, with unique ids and names. */
function thousandPlaces() {
    const mi = milano();
    const base = [...mi.places, ...newYork().places];
    const places = Array.from({ length: 1000 }, (_, i) => {
        const p = base[i % base.length] as (typeof base)[number];
        return { ...p, id: `${p.id}-${i}`, name: `${p.name} ${i}` };
    });
    return { places, quality: { ...mi.quality, profile: { ...mi.quality.profile, placeCount: 1000 } } };
}

describe('size and speed (SC-004, SC-005)', () => {
    const { places, quality } = thousandPlaces();

    it('ranks 1,000 places in under 1 second', () => {
        const start = performance.now();
        const result = runLeads(places, params(), { profile: quality.profile });
        expect(performance.now() - start).toBeLessThan(1000);
        expect(result.metrics.placesAnalyzed).toBe(1000);
    });

    it(`keeps the composer package under ${COMPOSER_TOKEN_CAP} tokens with topK 25, without tables`, () => {
        const store = createResultStore();
        createCatalog().run({ module: 'leads', params: { topK: 25 } }, places, quality, store);
        const pkg = store.composerPackage('leads');
        expect(pkg.selection).toHaveLength(25);
        expect(pkg).not.toHaveProperty('tables');
        expect(estimateTokens(pkg)).toBeLessThanOrEqual(COMPOSER_TOKEN_CAP);
    });
});
