import { describe, expect, it } from 'vitest';
import type { Place } from '../../src/data/types.js';
import { categorySet, matchesCategories } from '../../src/modules/shared.js';
import { milano, newYork } from './helpers.js';

const matches = (category: string, wanted: string) =>
    matchesCategories({ category, categories: [] as string[] } as Place, categorySet([wanted]));

describe('a generic category matches its specific kinds (A14 real runs)', () => {
    it.each([
        ['Korean restaurant', 'Restaurant', true],
        ['Restaurant', 'restaurant', true],
        ['Ristorante italiano', 'Ristorante', true],
        ['Bar & grill', 'Bar', true],
        ['Restaurant supply store', 'Restaurant', false],
        ['Restaurant', 'Korean restaurant', false],
        ['Barber', 'Bar', false],
        ['Ristorantino', 'Ristorante', false],
    ])('%s for %s: %s', (category, wanted, expected) => {
        expect(matches(category, wanted)).toBe(expected);
    });

    it('"Restaurant" finds the restaurants of New York that Google lists only with a specific category', () => {
        const wanted = categorySet(['Restaurant']);
        const names = newYork()
            .places.filter((p) => matchesCategories(p, wanted) && !p.website)
            .map((p) => p.name);
        expect(names).toEqual(
            expect.arrayContaining(['Hongdae Korean restaurant', 'La Choza Del Gordo Jericho', "Lulu's"]),
        );
    });

    it('does not mix the two trades of Milan', () => {
        const mi = milano().places;
        const of = (c: string) => mi.filter((p) => matchesCategories(p, categorySet([c]))).length;
        expect(of('Farmacia')).toBe(50);
        expect(of('Ristorante')).toBe(48); // two have neither the word nor a kind of it
    });
});
