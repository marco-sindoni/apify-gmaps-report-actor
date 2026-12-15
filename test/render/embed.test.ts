import { describe, expect, it } from 'vitest';
import { createResultStore } from '../../src/modules/store.js';
import { collectData, encodeJsonForScript, unwrapUntrusted } from '../../src/render/embed.js';
import { milano } from '../modules/helpers.js';
import { catalog } from './helpers.js';

const mi = milano();
const store = createResultStore();
catalog.run({ module: 'leads' }, mi.places, mi.quality, store);

describe('collectData (FR-003, data-model.md EmbeddedData)', () => {
    it('embeds only the requested keys, sorted', () => {
        const data = collectData(['leads.byGap', 'leads.all', 'nope'], store);
        expect(Object.keys(data)).toEqual(['leads.all', 'leads.byGap']);
        expect(data['leads.all']).toHaveLength((store.get('leads.all') as unknown[]).length);
    });
    it('unwraps untrusted text everywhere', () => {
        expect(unwrapUntrusted([{ label: { untrusted: '<b>x</b>' }, n: 1 }, { untrusted: 'y' }])).toEqual([
            { label: '<b>x</b>', n: 1 },
            'y',
        ]);
        const byCategory = collectData(['leads.byCategory'], store)['leads.byCategory'] as { label: unknown }[];
        expect(byCategory.every((r) => typeof r.label === 'string')).toBe(true);
    });
});

describe('encodeJsonForScript (FR-016, research R5)', () => {
    const hostile = {
        name: '</script><script>alert(1)</script>',
        comment: '<!-- x -->',
        amp: 'a & b',
        sep: 'line\u2028break\u2029',
        tag: '<img src=x onerror=alert(1)>',
    };
    it('cannot close the script block or open a comment', () => {
        const encoded = encodeJsonForScript(hostile);
        expect(encoded).not.toMatch(/<|>|&|\u2028|\u2029/);
    });
    it('parses back to the original values', () => {
        expect(JSON.parse(encodeJsonForScript(hostile))).toEqual(hostile);
    });
});
