/** Fake map dependencies: solid-colour PNG tiles, in-memory usage store (no network). */
import { crc32, deflateSync } from 'node:zlib';
import { createUsageCounter, type UsageBackend } from '../../../src/render/map/usage.js';
import type { MapConfig, MapDeps, MapUsage } from '../../../src/render/types.js';

function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
}

/** A 256×256 PNG of one colour. */
export function solidPng(r: number, g: number, b: number, size = 256): Uint8Array {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(size, 0);
    ihdr.writeUInt32BE(size, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // RGB
    const row = Buffer.alloc(1 + size * 3);
    for (let i = 0; i < size; i++) row.set([r, g, b], 1 + i * 3);
    const raw = Buffer.concat(Array.from({ length: size }, () => row));
    return new Uint8Array(
        Buffer.concat([
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            chunk('IHDR', ihdr),
            chunk('IDAT', deflateSync(raw)),
            chunk('IEND', Buffer.alloc(0)),
        ]),
    );
}

export function memoryBackend(initial: Record<string, unknown> = {}) {
    const data = new Map<string, unknown>(Object.entries(initial));
    let writes = 0;
    const backend: UsageBackend & { data: Map<string, unknown>; writes: () => number } = {
        data,
        writes: () => writes,
        get: (key) => Promise.resolve(data.get(key)),
        set: (key, value: MapUsage) => {
            writes++;
            data.set(key, { ...value });
            return Promise.resolve();
        },
    };
    return backend;
}

export const ENABLED_CONFIG: MapConfig = {
    requested: true,
    enabled: true,
    apiKey: 'test-key',
    usageToken: 'test-token',
    dailyCredits: 2500,
};

export interface FakeMapDeps extends MapDeps {
    requests: { z: number; x: number; y: number }[];
}

/** Map deps whose tiles alternate two light colours, like a chequerboard. */
export function fakeMapDeps(overrides: Partial<MapDeps> = {}, backend = memoryBackend()): FakeMapDeps {
    const requests: { z: number; x: number; y: number }[] = [];
    const light = solidPng(232, 236, 240);
    const dark = solidPng(210, 216, 224);
    return {
        config: ENABLED_CONFIG,
        fetchTile: (z, x, y) => {
            requests.push({ z, x, y });
            return Promise.resolve((x + y) % 2 === 0 ? light : dark);
        },
        usage: createUsageCounter(backend),
        today: () => '2026-12-15',
        requests,
        ...overrides,
    };
}
