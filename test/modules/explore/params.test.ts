import { describe, expect, it } from 'vitest';
import { createCatalog } from '../../../src/modules/catalog.js';
import { createResultStore } from '../../../src/modules/store.js';
import { ExploreParamsSchema } from '../../../src/modules/explore/params.js';
import { fullProfile, qualityFor } from '../helpers.js';

const catalog = createCatalog();
const quality = qualityFor(fullProfile());
const refusal = (params: Record<string, unknown>) =>
    catalog.check({ module: 'explore', params }, quality, createResultStore());

describe('explore settings refused by the catalog (US4, SC-003)', () => {
    it('accepts {} and a valid full setting', () => {
        expect(refusal({})).toBeUndefined();
        expect(
            refusal({ categories: ['Bar'], groupBy: 'none', sortBy: 'rating', ratingAtLeast: 3, ratingBelow: 4.5 }),
        ).toBeUndefined();
    });

    it.each([
        [{ groupBy: 'city' }, /groupBy/],
        [{ ratingAtLeast: 4.5, ratingBelow: 4 }, /ratingAtLeast must be lower than ratingBelow/],
        [
            { reviewsAtLeast: 100, reviewsBelow: 100 },
            /reviewsAtLeast must be lower than reviewsBelow\. .*count reviews/,
        ],
        [{ has: ['website'], lacks: ['website'] }, /both has and lacks/],
        [{ categories: ['Bar'], excludeCategories: ['bar'] }, /both included and excluded/],
        [{ groupBy: 'none', sortBy: 'avgRating' }, /needs a grouping; for a list use rating, reviews, name/],
        [{ groupBy: 'category', sortBy: 'rating' }, /is for a list; for groups use count/],
        [{ groupBy: 'none', minGroupSize: 3 }, /minGroupSize needs a grouping/],
        [{ postalCodes: Array.from({ length: 11 }, (_, i) => String(i)) }, /postalCodes/],
        [{ nameContains: 'a' }, /nameContains/],
        [{ nameContains: 'x'.repeat(41) }, /nameContains/],
        [{ ratingAtLeast: 6 }, /ratingAtLeast/],
        [{ formula: 'rating * 2' }, /formula|Unrecognized/],
    ])('refuses %j with the allowed values', (params, message) => {
        const r = refusal(params);
        expect(r?.code).toBe('invalid-params');
        expect(r?.message).toMatch(message);
        expect(r?.message).toMatch(/Allowed settings: .*groupBy/);
    });
});

describe('grouping when the composer gives none (009 real runs)', () => {
    it('is a list when sorting by rating or reviews, else by category', () => {
        expect(ExploreParamsSchema.parse({ sortBy: 'reviews', ratingBelow: 4.5 }).groupBy).toBe('none');
        expect(ExploreParamsSchema.parse({ sortBy: 'rating' }).groupBy).toBe('none');
        expect(ExploreParamsSchema.parse({ sortBy: 'name' }).groupBy).toBe('category');
        expect(ExploreParamsSchema.parse({}).groupBy).toBe('category');
        expect(ExploreParamsSchema.parse({ groupBy: 'postalCode' }).groupBy).toBe('postalCode');
    });
});
