import { describe, expect, it } from 'vitest';
import { createMapDeps, prepareBasemap } from '../../../src/render/map/basemap.js';
import { geoapifyFetcher, geoapifyTileUrl } from '../../../src/render/map/geoapify.js';
import { MAP_MAX_TILES } from '../../../src/render/map/tiles.js';
import type { ResultStore } from '../../../src/modules/store.js';
import type { Basemap } from '../../../src/render/types.js';
import { ENABLED_CONFIG, fakeMapDeps, memoryBackend, solidPng } from './fakes.js';

const MAPS = [{ statementId: 'map', dataKey: 'leads.all' }];

function storeWith(rows: unknown[]): ResultStore {
    const data = new Map<string, unknown>([['leads.all', rows]]);
    return { has: (k: string) => data.has(k), get: (k: string) => data.get(k) } as unknown as ResultStore;
}

const MILAN_ROWS = [
    { name: { untrusted: 'Trattoria <script>' }, lat: 45.4642, lng: 9.19 },
    { name: { untrusted: 'Farmacia' }, lat: 45.47, lng: 9.2 },
    { name: { untrusted: 'Senza coordinate' }, lat: null, lng: null },
];

const neutralReason = (b: Basemap | undefined) => (b?.kind === 'neutral' ? b.reason : b?.kind);

describe('prepareBasemap', () => {
    it('no map in the layout → nothing', async () => {
        expect(await prepareBasemap([], storeWith(MILAN_ROWS), fakeMapDeps())).toBeUndefined();
    });

    it('switch off or no deps → neutral "disabled", no download', async () => {
        const deps = fakeMapDeps({ config: { ...ENABLED_CONFIG, requested: false, enabled: false } });
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps))).toBe('disabled');
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), undefined))).toBe('disabled');
        expect(deps.requests).toEqual([]);
    });

    it('switch on but incomplete → neutral "not-configured", no download', async () => {
        const deps = fakeMapDeps({ config: { ...ENABLED_CONFIG, enabled: false } });
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps))).toBe('not-configured');
        expect(deps.requests).toEqual([]);
    });

    it('no valid point → "no-points"; points across the world → "area-too-large"', async () => {
        const deps = fakeMapDeps();
        expect(neutralReason(await prepareBasemap(MAPS, storeWith([{ lat: 0, lng: 0 }]), deps))).toBe('no-points');
        const world = [
            { lat: 45.46, lng: 9.19 },
            { lat: 40.71, lng: -74.0 },
        ];
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(world), deps))).toBe('area-too-large');
        expect(deps.requests).toEqual([]);
    });

    it('daily cap reached → "daily-cap", no download', async () => {
        const backend = memoryBackend({ 'map-credits-2026-12-15': { credits: 2499, runs: 9 } });
        const deps = fakeMapDeps({}, backend);
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps))).toBe('daily-cap');
        expect(deps.requests).toEqual([]);
    });

    it('usage store unreachable → "usage-unavailable", no download', async () => {
        const deps = fakeMapDeps({ usage: { reserve: () => Promise.resolve('unavailable') } });
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps))).toBe('usage-unavailable');
        expect(deps.requests).toEqual([]);
    });

    it('success → sorted PNG data URIs, credits reserved, only zoom and tile numbers requested', async () => {
        const backend = memoryBackend();
        const deps = fakeMapDeps({}, backend);
        const basemap = await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps);
        expect(basemap?.kind).toBe('tiles');
        if (basemap?.kind !== 'tiles') return;
        expect(basemap.tiles.length).toBeGreaterThan(0);
        expect(basemap.tiles.length).toBeLessThanOrEqual(MAP_MAX_TILES);
        expect(basemap.tiles.every((t) => t.dataUri.startsWith('data:image/png;base64,'))).toBe(true);
        const order = basemap.tiles.map((t) => [t.x, t.y]);
        expect(order).toEqual([...order].sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!));
        expect(basemap.credits).toBe(Math.ceil(basemap.tiles.length / 4));
        expect(basemap.attribution).toContain('OpenStreetMap');
        expect(backend.data.get('map-credits-2026-12-15')).toEqual({ credits: basemap.credits, runs: 1 });
        expect(deps.requests).toHaveLength(basemap.tiles.length);
        expect(deps.requests.every((r) => r.z === basemap.zoom)).toBe(true);
    });

    it('one tile failing → "provider-error" with credits still counted', async () => {
        const backend = memoryBackend();
        let calls = 0;
        const deps = fakeMapDeps(
            {
                fetchTile: () =>
                    ++calls === 2 ? Promise.reject(new Error('HTTP 500')) : Promise.resolve(solidPng(1, 2, 3)),
            },
            backend,
        );
        const basemap = await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps);
        expect(neutralReason(basemap)).toBe('provider-error');
        expect(basemap!.credits).toBeGreaterThan(0);
        expect(backend.data.get('map-credits-2026-12-15')).toEqual({ credits: basemap!.credits, runs: 1 });
    });

    it('a tile that is not a PNG → "provider-error"', async () => {
        const deps = fakeMapDeps({ fetchTile: () => Promise.resolve(new TextEncoder().encode('<html>quota</html>')) });
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps))).toBe('provider-error');
    });

    it('a tile that never answers → "provider-error" after the timeout', async () => {
        const deps = fakeMapDeps({
            fetchTile: () => new Promise<Uint8Array>(() => undefined),
            limits: { perTileMs: 50, totalMs: 200 },
        });
        const started = Date.now();
        expect(neutralReason(await prepareBasemap(MAPS, storeWith(MILAN_ROWS), deps))).toBe('provider-error');
        expect(Date.now() - started).toBeLessThan(2000);
    });
});

describe('Geoapify client', () => {
    it('asks only for the style, zoom and tile numbers', () => {
        expect(geoapifyTileUrl('k&y', 14, 8714, 5862)).toBe(
            'https://maps.geoapify.com/v1/tile/positron/14/8714/5862.png?apiKey=k%26y',
        );
    });

    it('errors never contain the key', async () => {
        const fetchFail = (() =>
            Promise.reject(new Error('https://maps.geoapify.com/...apiKey=secret'))) as typeof fetch;
        await expect(geoapifyFetcher('secret', fetchFail)(1, 2, 3, new AbortController().signal)).rejects.toThrow(
            /^Tile 1\/2\/3: request failed$/,
        );
        const fetch403 = (() => Promise.resolve(new Response('no', { status: 403 }))) as typeof fetch;
        await expect(geoapifyFetcher('secret', fetch403)(1, 2, 3, new AbortController().signal)).rejects.toThrow(
            'Tile 1/2/3: HTTP 403',
        );
    });

    it('createMapDeps: nothing when the switch is off; never calls the provider when not configured', async () => {
        expect(createMapDeps({ requested: false, enabled: false, dailyCredits: 2500 })).toBeUndefined();
        const deps = createMapDeps({ requested: true, enabled: false, dailyCredits: 2500 });
        expect(await deps!.usage.reserve('2026-12-15', 1, 10)).toBe('unavailable');
    });
});
