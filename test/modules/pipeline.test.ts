import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createCatalog, runDefaultModules } from '../../src/modules/index.js';
import { newYork, qualityFor } from './helpers.js';

const MODULES_DIR = fileURLToPath(new URL('../../src/modules/', import.meta.url));

function tsFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
        const path = join(dir, f);
        return statSync(path).isDirectory() ? tsFiles(path) : f.endsWith('.ts') ? [path] : [];
    });
}

describe('pipeline: validated data → default modules (FR-023)', () => {
    const ny = newYork();

    it('runs leads with defaults on New York and summarizes it', () => {
        const { store, summary } = runDefaultModules(createCatalog(), ny.places, ny.quality);
        expect(summary).toHaveLength(1);
        expect(summary[0]).toEqual(expect.objectContaining({ runId: 'leads', module: 'leads' }));
        expect(summary[0]?.metrics.leadCount).toBe(24);
        expect(store.has('leads.all')).toBe(true);
    });

    it('skips modules that spec 001 marked unavailable', () => {
        const { summary } = runDefaultModules(createCatalog(), ny.places, qualityFor(ny.quality.profile, false));
        expect(summary).toEqual([]);
    });

    it('never charges: no charging call anywhere in src/modules', () => {
        const files = tsFiles(MODULES_DIR);
        expect(files.length).toBeGreaterThan(10);
        for (const file of files) {
            expect(readFileSync(file, 'utf8'), file).not.toMatch(
                /\.charge\s*\(|ChargingManager|getChargingManager|pay-per-event/i,
            );
        }
    });
});
