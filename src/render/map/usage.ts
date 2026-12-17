/** Daily map credit counter shared by all runs (research R9, data-model.md MapUsage). */
import { ApifyClient } from 'apify';
import type { MapDeps, MapUsage, ReserveResult } from '../types.js';

export const USAGE_STORE_NAME = 'gmaps-report-usage';

export const usageKey = (day: string): string => `map-credits-${day}`;

/** UTC day, as an estimate of the provider's day. */
export const utcDay = (date: Date = new Date()): string => date.toISOString().slice(0, 10);

/** Minimal key-value access, so tests can use an in-memory store. */
export interface UsageBackend {
    get(key: string): Promise<unknown>;
    set(key: string, value: MapUsage): Promise<void>;
}

function readUsage(value: unknown): MapUsage | undefined {
    if (value === undefined || value === null) return { credits: 0, runs: 0 };
    if (typeof value !== 'object') return undefined;
    const { credits, runs } = value as Partial<MapUsage>;
    if (!Number.isFinite(credits) || !Number.isFinite(runs)) return undefined;
    return { credits: credits as number, runs: runs as number };
}

/**
 * Reserves before the download: read, check against the cap, write, and only then report `reserved`.
 * Any read/write problem or an unreadable record means no call to the provider (fail-closed, FR-023d).
 */
export function createUsageCounter(backend: UsageBackend): MapDeps['usage'] {
    return {
        async reserve(day, credits, cap): Promise<ReserveResult> {
            try {
                const key = usageKey(day);
                const current = readUsage(await backend.get(key));
                if (!current) return 'unavailable';
                if (current.credits + credits > cap) return 'over-cap';
                await backend.set(key, { credits: current.credits + credits, runs: current.runs + 1 });
                return 'reserved';
            } catch {
                return 'unavailable';
            }
        },
    };
}

/** Named store on the operator's account, opened lazily with the operator's token. */
export function apifyUsageBackend(token: string): UsageBackend {
    let store: Promise<ReturnType<ApifyClient['keyValueStore']>> | undefined;
    const open = () => {
        store ??= (async () => {
            const client = new ApifyClient({ token, maxRetries: 2 });
            const { id } = await client.keyValueStores().getOrCreate(USAGE_STORE_NAME);
            return client.keyValueStore(id);
        })();
        return store;
    };
    return {
        async get(key) {
            const record = await (await open()).getRecord(key);
            return record?.value;
        },
        async set(key, value) {
            await (await open()).setRecord({ key, value: { credits: value.credits, runs: value.runs } });
        },
    };
}
