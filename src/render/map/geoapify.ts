/** Geoapify raster tiles (research R7). Only zoom and tile numbers leave the run: never place data. */
import type { BasemapTile } from '../types.js';

export const GEOAPIFY_STYLE = 'positron';
export const GEOAPIFY_ATTRIBUTION = '© OpenStreetMap contributors · © OpenMapTiles · Powered by Geoapify';
export const TILE_CONCURRENCY = 6;
export const TILE_TIMEOUT_MS = 10_000;
export const TOTAL_TIMEOUT_MS = 20_000;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type FetchTile = (z: number, x: number, y: number, signal: AbortSignal) => Promise<Uint8Array>;

export const geoapifyTileUrl = (apiKey: string, z: number, x: number, y: number): string =>
    `https://maps.geoapify.com/v1/tile/${GEOAPIFY_STYLE}/${z}/${x}/${y}.png?apiKey=${encodeURIComponent(apiKey)}`;

/** Tile download; errors never carry the URL, so the key cannot reach the log. */
export function geoapifyFetcher(apiKey: string, fetchImpl: typeof fetch = fetch): FetchTile {
    return async (z, x, y, signal) => {
        let response: Response;
        try {
            response = await fetchImpl(geoapifyTileUrl(apiKey, z, x, y), { signal });
        } catch {
            throw new Error(`Tile ${z}/${x}/${y}: request failed`);
        }
        if (!response.ok) throw new Error(`Tile ${z}/${x}/${y}: HTTP ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
    };
}

export const isPng = (bytes: Uint8Array): boolean =>
    bytes.length > PNG_SIGNATURE.length && PNG_SIGNATURE.every((b, i) => bytes[i] === b);

/**
 * Downloads every tile or none: one failure, a non-PNG answer or a timeout rejects the whole map.
 * Result sorted by (x, y), as data URIs.
 */
export async function fetchTiles(
    zoom: number,
    tiles: readonly { x: number; y: number }[],
    fetchTile: FetchTile,
    limits: { perTileMs: number; totalMs: number } = { perTileMs: TILE_TIMEOUT_MS, totalMs: TOTAL_TIMEOUT_MS },
): Promise<BasemapTile[]> {
    const all = new AbortController();
    const totalTimer = setTimeout(() => all.abort(new Error('Map download took too long')), limits.totalMs);
    const queue = [...tiles].sort((a, b) => a.x - b.x || a.y - b.y);
    const result: BasemapTile[] = new Array<BasemapTile>(queue.length);
    let next = 0;

    const one = async (i: number) => {
        const { x, y } = queue[i]!;
        const signal = AbortSignal.any([all.signal, AbortSignal.timeout(limits.perTileMs)]);
        const bytes = await new Promise<Uint8Array>((resolve, reject) => {
            if (signal.aborted) return reject(new Error('aborted'));
            signal.addEventListener('abort', () => reject(new Error(`Tile ${zoom}/${x}/${y}: timeout`)), {
                once: true,
            });
            fetchTile(zoom, x, y, signal).then(resolve, reject);
        });
        if (!isPng(bytes)) throw new Error(`Tile ${zoom}/${x}/${y}: not a PNG image`);
        result[i] = { x, y, dataUri: `data:image/png;base64,${Buffer.from(bytes).toString('base64')}` };
    };
    const worker = async () => {
        while (next < queue.length && !all.signal.aborted) await one(next++);
    };

    try {
        await Promise.all(Array.from({ length: Math.min(TILE_CONCURRENCY, queue.length) }, worker));
        return result;
    } catch (error) {
        all.abort(error);
        throw error;
    } finally {
        clearTimeout(totalTimer);
    }
}
