import { describe, expect, it } from 'vitest';
import { isValidPoint, project, TILE_SIZE } from '../../../src/render/map/projection.js';
import { mapPoints, MAP_MAX_TILES, MAP_MAX_ZOOM, planTiles, tileCredits } from '../../../src/render/map/tiles.js';
import { milano, newYork } from '../../modules/helpers.js';

describe('Web Mercator projection', () => {
    it('maps known points to global pixels', () => {
        expect(project({ lat: 0, lng: 0 }, 0)).toEqual({ x: 128, y: 128 });
        const p = project({ lat: 45.4642, lng: 9.19 }, 12);
        // Milan Duomo is in tile 2152/1465 at zoom 12
        expect(Math.floor(p.x / TILE_SIZE)).toBe(2152);
        expect(Math.floor(p.y / TILE_SIZE)).toBe(1465);
    });
    it('rejects invalid coordinates', () => {
        expect(isValidPoint({ lat: 91, lng: 0 })).toBe(false);
        expect(isValidPoint({ lat: 0, lng: 0 })).toBe(false);
        expect(isValidPoint({ lat: '45', lng: 9 })).toBe(false);
        expect(isValidPoint({ lat: 45, lng: 9 })).toBe(true);
    });
});

describe('planTiles (research R7)', () => {
    const pointsOf = (places: { location: { lat: number; lng: number } }[]) => mapPoints(places.map((p) => p.location));

    it('covers Milan with at most 24 tiles at city zoom', () => {
        const result = planTiles(pointsOf(milano().places));
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.plan.tiles.length).toBeLessThanOrEqual(MAP_MAX_TILES);
        expect(result.plan.zoom).toBeGreaterThanOrEqual(11);
        // every point falls inside the tile grid
        const xs = result.plan.tiles.map((t) => t.x);
        const ys = result.plan.tiles.map((t) => t.y);
        for (const p of pointsOf(milano().places)) {
            const g = project(p, result.plan.zoom);
            expect(Math.floor(g.x / TILE_SIZE)).toBeGreaterThanOrEqual(Math.min(...xs));
            expect(Math.floor(g.x / TILE_SIZE)).toBeLessThanOrEqual(Math.max(...xs));
            expect(Math.floor(g.y / TILE_SIZE)).toBeGreaterThanOrEqual(Math.min(...ys));
            expect(Math.floor(g.y / TILE_SIZE)).toBeLessThanOrEqual(Math.max(...ys));
        }
        expect(result.plan.origin).toEqual({ x: Math.min(...xs) * TILE_SIZE, y: Math.min(...ys) * TILE_SIZE });
    });

    it('covers New York too', () => {
        const result = planTiles(pointsOf(newYork().places));
        expect(result.ok && result.plan.tiles.length).toBeLessThanOrEqual(MAP_MAX_TILES);
    });

    it('a single place gets the maximum zoom and a minimum area', () => {
        const result = planTiles([{ lat: 45.4642, lng: 9.19 }]);
        expect(result.ok && result.plan.zoom).toBe(MAP_MAX_ZOOM);
        expect(result.ok && result.plan.tiles.length).toBeGreaterThanOrEqual(6);
    });

    it('two cities far apart are too large', () => {
        expect(
            planTiles([
                { lat: 45.46, lng: 9.19 },
                { lat: 40.71, lng: -74.0 },
            ]),
        ).toEqual({
            ok: false,
            reason: 'area-too-large',
        });
    });

    it('no valid point, no plan', () => {
        expect(planTiles(mapPoints([{ lat: null, lng: 9 }, 'x', null]))).toEqual({ ok: false, reason: 'no-points' });
    });

    it('sorts tiles by (x, y) and counts credits at 0.25 per tile', () => {
        const result = planTiles(pointsOf(milano().places));
        if (!result.ok) throw new Error('expected a plan');
        const sorted = [...result.plan.tiles].sort((a, b) => a.x - b.x || a.y - b.y);
        expect(result.plan.tiles).toEqual(sorted);
        expect(tileCredits(24)).toBe(6);
        expect(tileCredits(5)).toBe(2);
    });
});

describe('zone rows on the street background (spec 007)', () => {
    it('reads the four corners of zone rows and the center of place rows', () => {
        const zone = { lat: 45.5, lng: 9.2, south: 45.49, west: 9.19, north: 45.51, east: 9.21 };
        expect(mapPoints([zone, { lat: 45.4, lng: 9.1 }])).toEqual([
            { lat: 45.49, lng: 9.19 },
            { lat: 45.51, lng: 9.21 },
            { lat: 45.4, lng: 9.1 },
        ]);
    });

    it('falls back to the center when the bounds are invalid', () => {
        expect(mapPoints([{ lat: 45.5, lng: 9.2, south: 'x', west: 9.19, north: 45.51, east: 9.21 }])).toEqual([
            { lat: 45.5, lng: 9.2 },
        ]);
    });
});
