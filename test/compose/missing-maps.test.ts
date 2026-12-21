import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addMissingMaps } from '../../src/compose/layout/maps.js';
import { validateLayout } from '../../src/compose/layout/validate.js';
import type { ExecutedRun } from '../../src/compose/types.js';
import type { ModuleId } from '../../src/data/types.js';
import { createCatalog } from '../../src/modules/index.js';
import { createResultStore } from '../../src/modules/store.js';
import { milano, newYork } from '../modules/helpers.js';

const catalog = createCatalog();
const ny = newYork();
const mi = milano();

function setup(data: typeof ny, modules: { module: ModuleId; params?: Record<string, unknown> }[]) {
    const store = createResultStore();
    const runs: ExecutedRun[] = modules.map(({ module, params }) => {
        const result = catalog.run({ module, params: params ?? {} }, data.places, data.quality, store);
        if (result.status !== 'ok') throw new Error(result.message);
        return { runId: module, module, params: store.params(module), source: 'llm' };
    });
    const add = (program: string, language = 'en') => {
        const result = addMissingMaps(program, runs, store, catalog, language);
        return { ...result, ok: validateLayout(result.program, store, catalog, { language }).ok };
    };
    return { store, runs, add };
}
/** Saved from the report page, where the placeholders are already numbers: they become placeholders again, and
 *  the column formats added by the renderer go away. */
const defect = (name: string) =>
    readFileSync(new URL(`../fixtures/layout-defects/${name}.openui`, import.meta.url), 'utf8')
        .trim()
        .replace(/, "number", "[a-z]+"\)/g, ')')
        .replace(/\b\d+\b/g, '{{leads.metrics.leadCount}}');

const LEADS = 'q = Query("get_report_data", {key: "leads.all"}, [])';

describe('addMissingMaps (A14)', () => {
    const { add } = setup(ny, [{ module: 'leads' }]);

    it('puts the map in the card of the real report that promised it', () => {
        const r = add(defect('2026-12-20-ny-leads-no-map'));
        expect(r).toMatchObject({ added: 1, ok: true });
        expect(r.program).toMatch(/mapCard = Card\(\[CardHeader\("Where the leads are"\), .*, PlaceMap\(leads\)\]\)/);
    });

    it('leaves a report that has its map as it is', () => {
        const program = defect('2026-12-20-ny-leads-pie-empty');
        expect(add(program)).toEqual({ program, added: 0, ok: true });
    });

    it('adds a card in the report language after the data, before the closing notes', () => {
        const r = add(
            `root = Stack([h, t, n])\nh = CardHeader("Contatti")\nt = Card([Table([Col("Nome", q.name)])])\nn = Callout("info", "Nota", "Fine")\n${LEADS}`,
            'it',
        );
        expect(r).toMatchObject({ added: 1, ok: true });
        expect(r.program).toContain('root = Stack([h, t, mapView, n])');
        expect(r.program).toContain('mapView = Card([CardHeader("Mappa"), PlaceMap(q)])');
    });

    it('reads the main table when the layout shows only the charts of the run', () => {
        const r = add(
            'root = Stack([t])\nt = Card([PieChart(c.label, c.count)])\nc = Query("get_report_data", {key: "leads.byCategory"}, [])',
        );
        expect(r).toMatchObject({ added: 1, ok: true });
        expect(r.program).toContain('PlaceMap(mapData)');
    });

    it('never clashes with the names of the layout', () => {
        const r = add(`root = Stack([mapView])\nmapView = Card([Table([Col("Name", q.name)])])\n${LEADS}`);
        expect(r).toMatchObject({ added: 1, ok: true });
        expect(r.program).toContain('mapViewX = Card(');
    });

    it('does nothing when the layout shows no data of the run', () => {
        expect(add('root = Stack([h])\nh = CardHeader("Leads")').added).toBe(0);
    });

    it('does nothing without valid coordinates', () => {
        const places = ny.places.map((p) => ({ ...p, location: { lat: 999, lng: 999 } }));
        const bare = setup({ ...ny, places } as typeof ny, [{ module: 'leads' }]);
        expect(bare.add(`root = Stack([t])\nt = Table([Col("Name", q.name)])\n${LEADS}`).added).toBe(0);
    });

    it('zones get a zone map, and a map of one run does not stand for another run', () => {
        const both = setup(mi, [{ module: 'density', params: { categories: ['Farmacia'] } }, { module: 'leads' }]);
        const r = both.add(
            `root = Stack([z, l])\nz = Card([Table([Col("Zone", d.label)])])\nl = Card([Table([Col("Name", q.name)]), PlaceMap(q)])\nd = Query("get_report_data", {key: "density.ranking"}, [])\n${LEADS}`,
        );
        expect(r).toMatchObject({ added: 1, ok: true });
        expect(r.program).toContain('root = Stack([z, mapView, l])');
        expect(r.program).toContain('ZoneMap(d, "score")');
    });
});
