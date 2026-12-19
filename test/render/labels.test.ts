import { describe, expect, it } from 'vitest';
import { REASON_LABELS as ZONE_REASONS } from '../../src/modules/density/score.js';
import { REASON_LABELS as HOUR_REASONS } from '../../src/modules/hours/bands.js';
import { GAP_LABELS } from '../../src/modules/leads/gaps.js';
import { createResultStore } from '../../src/modules/store.js';
import { collectData } from '../../src/render/embed.js';
import { FIXED_LABELS, localizeLabels } from '../../src/render/labels.js';
import type { ReportLocale } from '../../src/render/types.js';
import { milano } from '../modules/helpers.js';
import { catalog } from './helpers.js';

const it_: ReportLocale = { language: 'it', numberLocale: 'it-IT', texts: 'it' };
const en: ReportLocale = { language: 'en', numberLocale: 'en-US', texts: 'en' };

describe('fixed module labels in the report language (008 review)', () => {
    it('keeps the English table equal to the module labels', () => {
        expect(FIXED_LABELS.en).toEqual({ ...GAP_LABELS, ...ZONE_REASONS, ...HOUR_REASONS });
    });

    it('translates reasons, gaps and aggregate rows by code, and rebuilds bands and days', () => {
        // band = dayFrom·1e6 + dayTo·1e4 + fromHour·100 + toHour: Mon-Sat 20-24
        const band = 0 * 1_000_000 + 5 * 10_000 + 20 * 100 + 24;
        const value = [{ band, label: 'Mon-Sat 20-24', reasons: [{ code: 'dayDrop', label: 'x' }] }];
        expect(localizeLabels('hours.bands', value, it_)).toEqual([
            { band, label: 'lun–sab 20–24', reasons: [{ code: 'dayDrop', label: FIXED_LABELS.it.dayDrop }] },
        ]);
        expect(localizeLabels('leads.byGap', [{ key: 'noWebsite', label: 'No website', count: 3 }], it_)).toEqual([
            { key: 'noWebsite', label: 'Senza sito web', count: 3 },
        ]);
        expect(localizeLabels('hours.byDay', [{ key: '6', label: 'Sunday', count: 1 }], it_)).toEqual([
            { key: '6', label: 'domenica', count: 1 },
        ]);
        expect(localizeLabels('hours.byDay', [{ key: '6', label: 'Sunday', count: 1 }], en)).toEqual([
            { key: '6', label: 'Sunday', count: 1 },
        ]);
    });

    it('never touches scraped labels, even when they look like a code', () => {
        const scraped = [{ key: 'noWebsite', label: { untrusted: 'noWebsite' }, count: 1, code: 'dayDrop' }];
        expect(localizeLabels('leads.byCategory', scraped, it_)).toEqual(scraped);
    });

    it('embeds Italian gap labels for an Italian report, English in summary data', () => {
        const mi = milano();
        const store = createResultStore();
        catalog.run({ module: 'leads' }, mi.places, mi.quality, store);
        const byGap = collectData(['leads.byGap'], store, it_)['leads.byGap'] as { label: string }[];
        expect(byGap.map((r) => r.label)).toContain('Senza sito web');
        expect((store.get('leads.byGap') as { label: string }[]).map((r) => r.label)).toContain('No website');
    });
});
