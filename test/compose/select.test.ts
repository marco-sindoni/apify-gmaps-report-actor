import { describe, expect, it } from 'vitest';
import { countCategories } from '../../src/compose/categories.js';
import { checkSelection } from '../../src/compose/select/check.js';
import { createCatalog } from '../../src/modules/index.js';
import { selection } from './fake-llm.js';
import { fullProfile, milano, newYork, qualityFor } from '../modules/helpers.js';

const catalog = createCatalog();
const mi = milano();
const ny = newYork();
const ctxMi = { catalog, quality: mi.quality, categories: countCategories(mi.places) };
const ctxNy = { catalog, quality: ny.quality, categories: countCategories(ny.places) };

const errorsOf = (content: string, ctx = ctxMi) => {
    const result = checkSelection(content, ctx);
    if (result.ok) throw new Error('expected errors');
    return result.errors;
};

describe('selection check (FR-008, research R4)', () => {
    it('accepts a valid choice', () => {
        const result = checkSelection(
            selection([{ module: 'leads', params: { categories: ['Farmacia'], gaps: ['noWebsite'] } }], 'it'),
            ctxMi,
        );
        expect(result).toEqual({
            ok: true,
            selection: {
                runs: [
                    {
                        module: 'leads',
                        params: { categories: ['Farmacia'], gaps: ['noWebsite'] },
                        source: 'llm',
                    },
                ],
                language: 'it',
                uncovered: [],
            },
        });
    });

    it('accepts a JSON answer wrapped in a code fence', () => {
        expect(checkSelection('```json\n' + selection([{ module: 'leads' }]) + '\n```', ctxMi).ok).toBe(true);
    });

    it('matches categories case-insensitively and rewrites them as in the data (US1.2)', () => {
        const result = checkSelection(
            selection([{ module: 'leads', params: { categories: ['pizza restaurant'], gaps: ['unclaimed'] } }], 'it'),
            ctxNy,
        );
        expect(result.ok && result.selection.runs[0]?.params).toEqual({
            categories: ['Pizza restaurant'],
            gaps: ['unclaimed'],
        });
    });

    it('rejects text that is not JSON', () => {
        expect(errorsOf('Sure! I will use the leads module.')[0]?.code).toBe('format');
    });

    it('rejects a JSON with the wrong shape', () => {
        const [error] = errorsOf(JSON.stringify({ runs: 'leads', language: 'italian' }));
        expect(error?.code).toBe('format');
        expect(error?.message).toContain('language');
    });

    it('rejects no runs without an explanation', () => {
        expect(errorsOf(selection([]))[0]?.code).toBe('no-runs');
    });

    it('accepts no runs with uncovered parts (out of catalog)', () => {
        const result = checkSelection(selection([], 'it', [{ part: 'email', reason: 'not an analysis' }]), ctxMi);
        expect(result.ok && result.selection.runs).toEqual([]);
    });

    it('rejects more than 4 runs', () => {
        const runs = ['a', 'b', 'c', 'd', 'e'].map((x, i) => ({ module: 'leads', ...(i ? { as: `leads${x}` } : {}) }));
        expect(errorsOf(selection(runs)).map((e) => e.code)).toContain('too-many-runs');
    });

    it('rejects an unknown module with the catalog message', () => {
        const [error] = errorsOf(selection([{ module: 'quality' }]));
        expect(error).toMatchObject({ code: 'unknown-module', module: 'quality' });
        expect(error?.message).toContain('Modules in the catalog: leads, density');
    });

    it('rejects an unavailable module with the 001 reason', () => {
        const quality = qualityFor(fullProfile(), false, 'Too few reviews.');
        const [error] = errorsOf(selection([{ module: 'leads' }]), { ...ctxMi, quality });
        expect(error).toMatchObject({ code: 'module-unavailable' });
        expect(error?.message).toContain('Too few reviews.');
    });

    it('rejects invalid settings saying what is allowed', () => {
        const [error] = errorsOf(selection([{ module: 'leads', params: { topK: 99 } }]));
        expect(error?.code).toBe('invalid-params');
        expect(error?.message).toContain('topK');
    });

    it('rejects two runs with the same explicit name', () => {
        const errors = errorsOf(selection([{ module: 'leads' }, { module: 'leads', as: 'leads' }]));
        expect(errors.map((e) => e.code)).toContain('duplicate-run-id');
    });

    it('names a second unnamed run of a module itself (009 real runs)', () => {
        const result = checkSelection(
            selection([
                { module: 'explore' },
                { module: 'explore', params: { groupBy: 'postalCode' } },
                { module: 'explore', as: 'explore2' },
            ]),
            ctxMi,
        );
        // explore2 is taken by the second run, so the explicit third name now collides.
        expect(result.ok).toBe(false);
        const two = checkSelection(
            selection([{ module: 'explore' }, { module: 'explore', params: { groupBy: 'postalCode' } }]),
            ctxMi,
        );
        expect(two.ok && two.selection.runs.map((r) => r.as ?? r.module)).toEqual(['explore', 'explore2']);
    });

    it('rejects a category that is not in the data (US1.4)', () => {
        const errors = errorsOf(selection([{ module: 'leads', params: { categories: ['Palestra'] } }]));
        expect(errors[0]).toMatchObject({ code: 'category-not-found', category: 'Palestra' });
    });

    it('collects every error of one answer', () => {
        const errors = errorsOf(
            selection([
                { module: 'leads', params: { categories: ['Palestra'] } },
                { module: 'quality' },
                { module: 'leads', as: 'leads2', params: { topK: 0 } },
            ]),
        );
        expect(errors.map((e) => e.code).sort()).toEqual(['category-not-found', 'invalid-params', 'unknown-module']);
    });
});

describe('typed params in the structured output schema (spec 006, first real runs)', () => {
    it('lists every leads setting with its type, nullable, without defaults, all required (009 real runs)', async () => {
        const { selectionJsonSchema } = await import('../../src/compose/select/schema.js');
        const { leadsModule } = await import('../../src/modules/index.js');
        const params = selectionJsonSchema([leadsModule.paramsSchema]).schema.properties.runs.items.properties
            .params as {
            additionalProperties: boolean;
            properties: Record<string, Record<string, unknown>>;
            required?: string[];
        };
        expect(Object.keys(params.properties).sort()).toEqual(['categories', 'gaps', 'minReviews', 'topK']);
        expect(params.properties.gaps).toMatchObject({
            type: ['array', 'null'],
            items: { type: 'string', enum: expect.arrayContaining(['noWebsite']) },
        });
        expect(params.properties.topK).toMatchObject({ type: ['integer', 'null'] });
        expect(JSON.stringify(params)).not.toContain('"default"');
        expect(params.required?.sort()).toEqual(['categories', 'gaps', 'minReviews', 'topK']);
        expect(params.additionalProperties).toBe(false);
    });

    it('merges a setting declared differently by two modules with anyOf', async () => {
        const { paramsJsonSchema } = await import('../../src/compose/select/schema.js');
        const { z } = await import('zod');
        const merged = paramsJsonSchema([z.object({ k: z.number() }), z.object({ k: z.string(), j: z.boolean() })]) as {
            properties: Record<string, unknown>;
        };
        expect(merged.properties.k).toEqual({ anyOf: [{ type: ['number', 'null'] }, { type: ['string', 'null'] }] });
        expect(merged.properties.j).toEqual({ type: ['boolean', 'null'] });
    });
});

describe('no optional fields in the structured output (009 real runs: provider limit of 24)', () => {
    it('requires every field of every object of the full catalog schema', async () => {
        const { selectionJsonSchema } = await import('../../src/compose/select/schema.js');
        const schema = selectionJsonSchema(catalog.moduleIds().map((id) => catalog.declaration(id).paramsSchema));
        let optional = 0;
        const walk = (node: unknown): void => {
            if (!node || typeof node !== 'object') return;
            const n = node as { properties?: Record<string, unknown>; required?: string[] };
            if (n.properties) {
                optional += Object.keys(n.properties).filter((k) => !(n.required ?? []).includes(k)).length;
            }
            Object.values(node).forEach(walk);
        };
        walk(schema.schema);
        expect(optional).toBe(0);
    });

    it('puts null beside an enum in an anyOf, never in a type list with the enum (provider refusal)', async () => {
        const { selectionJsonSchema } = await import('../../src/compose/select/schema.js');
        const schema = selectionJsonSchema(catalog.moduleIds().map((id) => catalog.declaration(id).paramsSchema));
        const props = schema.schema.properties.runs.items.properties.params.properties as Record<string, unknown>;
        expect(props.groupBy).toMatchObject({
            anyOf: [{ type: 'string', enum: expect.arrayContaining(['none']) }, { type: 'null' }],
        });
        expect(JSON.stringify(schema)).not.toMatch(/"type":\["string","null"\],"enum"/);
    });

    it('drops settings of other modules, empty texts and empty lists of an answer', () => {
        const answer = JSON.stringify({
            runs: [
                {
                    module: 'leads',
                    as: null,
                    params: {
                        categories: ['farmacia'],
                        gaps: ['noWebsite'],
                        days: [],
                        fromHour: 0,
                        groupBy: 'category',
                        nameContains: '',
                    },
                },
            ],
            language: 'it',
            uncovered: [],
        });
        const result = checkSelection(answer, ctxMi);
        expect(result.ok && result.selection.runs[0]?.params).toEqual({
            categories: ['Farmacia'],
            gaps: ['noWebsite'],
        });
    });

    it('reads null as "default" in an answer', () => {
        const answer = JSON.stringify({
            runs: [
                {
                    module: 'explore',
                    as: null,
                    params: {
                        categories: ['farmacia'],
                        rating: { atLeast: null, below: 4.5 },
                        reviews: { atLeast: null, below: null },
                        groupBy: null,
                        topK: null,
                    },
                },
            ],
            language: 'it',
            uncovered: [],
        });
        const result = checkSelection(answer, ctxMi);
        expect(result.ok && result.selection.runs[0]).toMatchObject({
            module: 'explore',
            params: { rating: { below: 4.5 } },
        });
        expect(result.ok && result.selection.runs[0]?.params).not.toHaveProperty('reviews');
        expect(result.ok && result.selection.runs[0]).not.toHaveProperty('as');
    });
});

describe('explore in the select step (spec 009, US3)', () => {
    it('checks excludeCategories against the list and rewrites them with the data spelling', () => {
        const ok = checkSelection(
            selection([{ module: 'explore', params: { excludeCategories: ['farmacia'], groupBy: 'postalCode' } }]),
            ctxMi,
        );
        expect(ok.ok && ok.selection.runs[0]?.params).toMatchObject({ excludeCategories: ['Farmacia'] });
        const errors = errorsOf(selection([{ module: 'explore', params: { excludeCategories: ['Palestra'] } }]));
        expect(errors[0]).toMatchObject({ code: 'category-not-found', category: 'Palestra' });
    });

    it('tells the composer to use explore only for filter, group or sort parts no other module answers', async () => {
        const { selectMessages } = await import('../../src/compose/select/prompt.js');
        const { buildCategoryList } = await import('../../src/compose/categories.js');
        const system = selectMessages('x', catalog.describe(mi.quality), buildCategoryList(mi.places, 40))[0]!.content;
        expect(system).toMatch(
            /"explore" only for parts that no other module answers and that are a filter, a grouping or a sort/,
        );
    });

    it('select messages stay under SELECT_INPUT_CAP with the full category list on both fixtures (FR-017)', async () => {
        const { selectMessages } = await import('../../src/compose/select/prompt.js');
        const { buildCategoryList } = await import('../../src/compose/categories.js');
        const { COMPOSE_CONFIG } = await import('../../src/compose/config.js');
        const { estimateTokens } = await import('../../src/modules/index.js');
        for (const data of [mi, ny]) {
            const list = buildCategoryList(data.places, COMPOSE_CONFIG.CATEGORY_LIST_LIMIT);
            const messages = selectMessages('quante farmacie ci sono per CAP?', catalog.describe(data.quality), list);
            expect(estimateTokens(messages)).toBeLessThanOrEqual(COMPOSE_CONFIG.SELECT_INPUT_CAP);
        }
        expect(COMPOSE_CONFIG.SELECT_INPUT_CAP).toBe(6000);
    });
});
