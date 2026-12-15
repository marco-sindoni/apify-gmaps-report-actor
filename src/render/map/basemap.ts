/** Background of the report map (research R7–R9). Completed in US5. */
import type { ResultStore } from '../../modules/store.js';
import type { Basemap, MapDeps, PreparedProgram } from '../types.js';

export async function prepareBasemap(
    maps: PreparedProgram['maps'],
    _store: ResultStore,
    deps: MapDeps | undefined,
): Promise<Basemap | undefined> {
    if (maps.length === 0) return undefined;
    if (!deps) return { kind: 'neutral', reason: 'disabled', credits: 0 };
    return { kind: 'neutral', reason: deps.config.enabled ? 'not-configured' : 'disabled', credits: 0 };
}
