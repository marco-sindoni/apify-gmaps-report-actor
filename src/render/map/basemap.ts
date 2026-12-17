/** Background of the report map (research R7–R9, data-model.md Basemap). */
import type { ResultStore } from '../../modules/store.js';
import { unwrapUntrusted } from '../embed.js';
import type { Basemap, BasemapNeutralReason, MapConfig, MapDeps, PreparedProgram } from '../types.js';
import { fetchTiles, GEOAPIFY_ATTRIBUTION, geoapifyFetcher } from './geoapify.js';
import { mapPoints, planTiles, tileCredits } from './tiles.js';
import { apifyUsageBackend, createUsageCounter, utcDay } from './usage.js';

const neutral = (reason: BasemapNeutralReason, credits = 0): Basemap => ({ kind: 'neutral', reason, credits });

/** Real dependencies for the actor; `undefined` when the background is off. */
export function createMapDeps(config: MapConfig): MapDeps | undefined {
    if (!config.requested) return undefined;
    if (!config.enabled || !config.apiKey || !config.usageToken) {
        return {
            config,
            fetchTile: () => Promise.reject(new Error('Map background not configured')),
            usage: { reserve: () => Promise.resolve('unavailable') },
        };
    }
    return {
        config,
        fetchTile: geoapifyFetcher(config.apiKey),
        usage: createUsageCounter(apifyUsageBackend(config.usageToken)),
    };
}

/** One background for all the maps of the document, from the union of their points. */
export async function prepareBasemap(
    maps: PreparedProgram['maps'],
    store: ResultStore,
    deps: MapDeps | undefined,
): Promise<Basemap | undefined> {
    if (maps.length === 0) return undefined;
    if (!deps || !deps.config.requested) return neutral('disabled');
    if (!deps.config.enabled) return neutral('not-configured');

    const keys = [...new Set(maps.map((m) => m.dataKey))].sort();
    const rows = keys.flatMap((key) => {
        const value = store.has(key) ? unwrapUntrusted(store.get(key)) : [];
        return Array.isArray(value) ? value : [];
    });
    const planned = planTiles(mapPoints(rows));
    if (!planned.ok) return neutral(planned.reason);

    const { plan } = planned;
    const credits = tileCredits(plan.tiles.length);
    const day = (deps.today ?? (() => utcDay()))();
    const reserved = await deps.usage.reserve(day, credits, deps.config.dailyCredits);
    if (reserved === 'over-cap') return neutral('daily-cap');
    if (reserved === 'unavailable') return neutral('usage-unavailable');

    try {
        const tiles = await fetchTiles(plan.zoom, plan.tiles, deps.fetchTile, deps.limits);
        return {
            kind: 'tiles',
            zoom: plan.zoom,
            origin: plan.origin,
            tiles,
            attribution: GEOAPIFY_ATTRIBUTION,
            credits,
        };
    } catch {
        // The provider may have charged the credits anyway: they stay counted.
        return neutral('provider-error', credits);
    }
}
