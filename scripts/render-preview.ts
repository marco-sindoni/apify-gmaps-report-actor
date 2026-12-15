/**
 * Preview pages of the report (quickstart.md §2), with the LLM simulated: no network, no cost.
 *
 *   npx tsx scripts/render-preview.ts                    # four previews in out/, neutral map background
 *   npx tsx scripts/render-preview.ts --real-tiles milano  # one Milan preview with real Geoapify tiles
 *
 * `--real-tiles` reads REPORT_MAP_TILES, GEOAPIFY_API_KEY, REPORT_MAP_USAGE_TOKEN and REPORT_MAP_DAILY_CREDITS,
 * downloads at most 24 tiles (6 free-plan credits) and reserves them on the daily counter. Never run it in CI,
 * and only with Marco's ok.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createMapDeps, readMapConfig, type RunMetadata } from '../src/render/index.js';
import type { Composition } from '../src/compose/types.js';
import { milano, newYork } from '../test/modules/helpers.js';
import { composeWith, metaFor, render, RICH_LAYOUT_IT, SIMPLE_LAYOUT_EN } from '../test/render/helpers.js';
import { HOSTILE_LAYOUT, hostileData } from '../test/render/hostile.js';

process.env.DO_NOT_TRACK = '1';
process.env.OPENUI_TELEMETRY_DISABLED = '1';

const out = fileURLToPath(new URL('../out/', import.meta.url));
mkdirSync(out, { recursive: true });

function write(name: string, html: string, bytes: number, extra = ''): void {
    writeFileSync(`${out}${name}`, html);
    console.log(`out/${name}: ${(bytes / 1024).toFixed(0)} KB${extra}`);
}

const args = process.argv.slice(2);
const realTiles = args.indexOf('--real-tiles');

if (realTiles >= 0) {
    const fixture = args[realTiles + 1] ?? 'milano';
    if (fixture !== 'milano' && fixture !== 'newyork') throw new Error('--real-tiles takes "milano" or "newyork"');
    const { config, problems } = readMapConfig(process.env);
    const map = createMapDeps(config);
    if (!config.enabled || !map)
        throw new Error(`Map background is off: ${problems.join('; ') || 'REPORT_MAP_TILES is not "on"'}`);
    const data = fixture === 'milano' ? milano() : newYork();
    const composition =
        fixture === 'milano'
            ? await composeWith(data, { layout: RICH_LAYOUT_IT, question: 'chi contattare' })
            : await composeWith(data);
    const report = await render(composition, metaFor(data, fixture === 'milano' ? 'Milano' : 'New York'), { map });
    write(
        `preview-${fixture}-real-tiles.html`,
        report.html,
        report.bytes,
        `, basemap ${report.basemap.kind}${report.basemap.reason ? ` (${report.basemap.reason})` : ''}, ${report.basemap.credits} credits`,
    );
} else {
    const mi = milano();
    const ny = newYork();
    const hostile = hostileData();
    const nyMeta: RunMetadata = {
        ...metaFor(ny, 'New York'),
        source: { kind: 'search', terms: ['restaurants'], location: 'New York' },
    };
    const previews: [string, Composition, RunMetadata][] = [
        [
            'preview-milano-it.html',
            await composeWith(mi, { layout: RICH_LAYOUT_IT, question: 'chi contattare' }),
            metaFor(mi),
        ],
        ['preview-newyork-en.html', await composeWith(ny, { layout: SIMPLE_LAYOUT_EN }), nyMeta],
        ['preview-newyork-fallback.html', await composeWith(ny), nyMeta],
        ['preview-hostile.html', await composeWith(hostile, { layout: HOSTILE_LAYOUT }), metaFor(hostile)],
    ];
    for (const [name, composition, meta] of previews) {
        const report = await render(composition, meta);
        write(name, report.html, report.bytes, `, layout ${report.layoutOrigin}, language ${report.locale.language}`);
    }
}
