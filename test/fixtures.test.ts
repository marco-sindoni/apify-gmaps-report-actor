import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Guards the shape of the real-run fixture other tests will rely on. */
describe('fixture: milano-ristoranti-farmacie', () => {
    const rows = JSON.parse(
        readFileSync(new URL('./fixtures/milano-ristoranti-farmacie.json', import.meta.url), 'utf8'),
    ) as Array<Record<string, unknown>>;

    it('holds the 100 places of the test run', () => {
        expect(rows).toHaveLength(100);
    });

    it('has the core fields on every row', () => {
        for (const r of rows) {
            expect(r).toHaveProperty('title');
            expect(r).toHaveProperty('placeId');
            expect(r).toHaveProperty('location');
            expect(r).toHaveProperty('openingHours');
        }
    });
});
