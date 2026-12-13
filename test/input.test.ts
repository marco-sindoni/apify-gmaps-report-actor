import { describe, expect, it } from 'vitest';
import { parseInput } from '../src/input.js';

describe('parseInput', () => {
    it('accepts search mode and applies the default limit', () => {
        const input = parseInput({ searchTerms: ['gym'], location: 'Bergamo, Italy' });
        expect(input.maxPlaces).toBe(100);
    });

    it('accepts dataset mode', () => {
        expect(parseInput({ datasetId: 'abc123' }).datasetId).toBe('abc123');
    });

    it('rejects input with neither a dataset nor a search', () => {
        expect(() => parseInput({ question: 'Where should I open a gym?' })).toThrow();
    });

    it('rejects a limit above the hard maximum', () => {
        expect(() => parseInput({ datasetId: 'x', maxPlaces: 5000 })).toThrow();
    });
});
