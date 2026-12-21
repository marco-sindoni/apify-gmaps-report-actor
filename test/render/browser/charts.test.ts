import { afterAll, describe, expect, it } from 'vitest';
import { newYork } from '../../modules/helpers.js';
import { composeWith, metaFor, render } from '../helpers.js';
import { closeBrowser, openReport } from './helpers.js';

afterAll(closeBrowser);

const layout = (chart: string) =>
    `root = Stack([c])\nc = Card([CardHeader("Leads by category"), ${chart}])\ncats = Query("get_report_data", {key: "leads.byCategory"}, [])`;

describe('charts of the same data (A14)', () => {
    for (const chart of ['PieChart(cats.label, cats.count)', 'PieChart(cats.label, cats.count, "donut")']) {
        it(`${chart} draws the slices and the values`, async () => {
            const data = newYork();
            const composition = await composeWith(data, { layout: layout(chart) });
            expect(composition.origin.layout).toBe('llm');
            const r = await openReport((await render(composition, metaFor(data))).html);
            const rows = composition.store.get('leads.byCategory') as { label: { untrusted: string } }[];
            const pie = r.page.locator('.r-pie');
            expect(await pie.locator('path').count()).toBe(Math.min(rows.length, 7));
            expect(await pie.innerText()).toContain(rows[0]!.label.untrusted);
            expect(await r.page.locator('.r-empty').count()).toBe(0);
            // The layout had no map: the report has one all the same.
            expect(await r.page.locator('.r-map-stage').count()).toBe(1);
            await r.close();
        });
    }
});

describe('phones', () => {
    it('map points keep their size and the name column stays in sight', async () => {
        const data = newYork();
        const program =
            'root = Stack([t])\nt = Card([Table([Col("Name", q.name), Col("Category", q.category), Col("Website", q.website), Col("Phone", q.phone), Col("Reviews", q.reviewsCount), Col("Score", q.score)]), PlaceMap(q)])\nq = Query("get_report_data", {key: "leads.all"}, [])';
        const composition = await composeWith(data, { layout: program });
        const html = (await render(composition, metaFor(data))).html;
        for (const width of [390, 1100]) {
            const r = await openReport(html, { width });
            const radius = await r.page.evaluate<number>(
                'Math.min(...[...document.querySelectorAll(".r-map-point circle")].map((c) => c.getBoundingClientRect().width)) / 2',
            );
            expect(radius).toBeGreaterThan(5);
            expect(radius).toBeLessThan(9);
            if (width === 390) {
                const left = await r.page.evaluate<number>(
                    '(() => { const s = document.querySelector(".r-table-scroll"); s.scrollLeft = 200; return document.querySelector(".r-table td").getBoundingClientRect().left - s.getBoundingClientRect().left; })()',
                );
                expect(Math.abs(left)).toBeLessThan(2);
            }
            await r.close();
        }
    });
});

describe('web addresses in tables', () => {
    it('are shown without tracking parameters, and the link keeps them', async () => {
        const data = newYork();
        const program =
            'root = Stack([t])\nt = Table([Col("Name", q.name), Col("Website", q.website)])\nq = Query("get_report_data", {key: "leads.all"}, [])';
        const r = await openReport((await render(await composeWith(data, { layout: program }), metaFor(data))).html);
        const links = await r.page.$$eval('.r-table a', (els) =>
            els.map((a) => ({ text: a.textContent ?? '', href: a.getAttribute('href') ?? '' })),
        );
        expect(links.some((l) => l.href.includes('utm_'))).toBe(true);
        expect(links.every((l) => !/[?#]|^https?:/.test(l.text) && l.text.length > 0)).toBe(true);
        await r.close();
    });
});

describe('callout with the notes of a run', () => {
    it.each([
        ['leads.notes', 0],
        ['hours.notes', 1],
    ])('%s: %i callouts (none without notes)', async (key, expected) => {
        const data = newYork();
        const program = `root = Stack([h, c])\nh = CardHeader("Notes")\nc = Callout("info", "Notes", n.message)\nn = Query("get_report_data", {key: "${key}"}, [])`;
        const composition = await composeWith(data, { layout: program });
        expect(composition.origin.layout).toBe('llm');
        const notes = composition.store.get(key) as unknown[];
        expect(notes.length > 0 ? 1 : 0).toBe(expected);
        const r = await openReport((await render(composition, metaFor(data))).html);
        expect(await r.page.locator('.r-callout').count()).toBe(expected);
        if (expected) expect(await r.page.innerText('.r-callout')).not.toContain('[object');
        await r.close();
    });
});
