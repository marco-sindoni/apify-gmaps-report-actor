import { describe, expect, it } from 'vitest';
import { runActor, runPipeline } from '../../src/pipeline.js';
import { RunSummarySchema } from '../../src/output/index.js';
import { selection } from '../compose/fake-llm.js';
import { BAD_LAYOUT, GOOD_LAYOUT } from '../compose/layouts.js';
import { actorDeps } from './fakes.js';

const cases = [
    [
        'milano, LLM layout',
        'milano',
        'farmacie senza sito web',
        [selection([{ module: 'leads', params: { categories: ['Farmacia'] } }], 'it'), GOOD_LAYOUT],
    ],
    [
        'milano, fallback layout',
        'milano',
        'farmacie senza sito web',
        [selection([{ module: 'leads' }], 'it'), BAD_LAYOUT, BAD_LAYOUT],
    ],
    ['new york, no question', 'ny', undefined, [{ error: 'http' as const }, { error: 'http' as const }]],
    [
        'new york, LLM layout',
        'ny',
        'pizza places',
        [selection([{ module: 'leads', params: { categories: ['Pizza restaurant'] } }]), GOOD_LAYOUT],
    ],
] as const;

describe('whole run on the real fixtures (SC-001, SC-002)', () => {
    it.each(cases)(
        '%s: three outputs, page identical to stage 7, events 1 + n',
        async (_name, datasetId, question, script) => {
            const input = { datasetId, ...(question ? { question } : {}) };
            const reference = await runPipeline(input, actorDeps({ llm: [...script] }).deps);
            const { deps, output, charger, lines } = actorDeps({ llm: [...script] });
            const outcome = await runActor(input, deps);
            if (outcome.status !== 'delivered' || reference.status !== 'rendered') throw new Error('not delivered');
            expect(output.records.get('report.html')?.value).toBe(reference.report.html);
            expect(RunSummarySchema.safeParse(output.items[0]).success).toBe(true);
            expect(JSON.parse(output.records.get('places.json')?.value ?? '{}').places).toHaveLength(
                reference.places.length,
            );
            expect(charger.total('report')).toBe(1);
            expect(charger.total('place-analyzed')).toBe(reference.places.length);
            expect(
                lines.some((l) =>
                    /^info Run output saved: report \d+ bytes, places\.json \d+ bytes, summary \d+ bytes\.$/.test(l),
                ),
            ).toBe(true);
            expect(Object.keys(outcome.timings).sort()).toEqual([
                'acquire',
                'compose',
                'deliver',
                'input',
                'render',
                'validate',
            ]);
        },
    );

    it('charges only the report when no module can run (FR-013)', async () => {
        const { deliverReport } = await import('../../src/output/index.js');
        const reference = await runPipeline({ datasetId: 'ny' }, actorDeps().deps);
        if (reference.status !== 'rendered') throw new Error('not rendered');
        const { output, charger, deps } = actorDeps();
        const noRuns = { ...reference, composition: { ...reference.composition, runs: [] } };
        const outcome = await deliverReport(noRuns, { output, charger, logger: deps.logger, runId: 'run1' });
        expect(outcome.status).toBe('delivered');
        expect(charger.total('report')).toBe(1);
        expect(charger.total('place-analyzed')).toBe(0);
    });
});

describe('layout rejections are logged with codes only (first real runs)', () => {
    it('logs the error codes of both rejected attempts, not the program', async () => {
        const { deps, lines } = actorDeps({
            llm: [selection([{ module: 'leads' }], 'it'), BAD_LAYOUT, BAD_LAYOUT],
        });
        const outcome = await runActor({ datasetId: 'milano', question: 'farmacie senza sito web' }, deps);
        expect(outcome.status).toBe('delivered');
        expect(lines.filter((l) => l === 'info Layout rejected')).toHaveLength(2);
        expect(lines.join('\n')).not.toContain('Le 5 migliori farmacie');
    });
});
