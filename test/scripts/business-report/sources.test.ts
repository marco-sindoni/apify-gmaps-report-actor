import { describe, expect, it } from 'vitest';
import { parseReportArgs } from '../../../scripts/business-report/args.js';
import {
    loadSources,
    parseActor,
    parseUsage,
    SourceError,
    usageRecordsOfPeriod,
} from '../../../scripts/business-report/sources.js';
import {
    actorJson,
    actorWithRunStats,
    fakeReader,
    limitsJson,
    metaActorJson,
    metaTelemetryItems,
    NOW,
    usageJson,
} from './helpers.js';

describe('business report sources (spec 015 FR-002, research R1)', () => {
    it('reads the real actor answer: stats and the active pay-per-event price', () => {
        const actor = parseActor(actorJson(), NOW);
        expect(actor.stats.totalUsers).toBe(1);
        expect(actor.stats.publicActorRunStats30Days).toBeUndefined();
        expect(actor.pricing?.apifyMarginPercentage).toBe(0.2);
        expect(actor.pricing?.events.report?.tiers).toMatchObject({ FREE: 0.05, GOLD: 0.03 });
        expect(actor.pricing?.events['place-analyzed']?.tiers).toMatchObject({ FREE: 0.002, GOLD: 0.0016 });
    });

    it('reads the run stats of the last 30 days when Apify has them', () => {
        expect(parseActor(actorWithRunStats(), NOW).stats.publicActorRunStats30Days).toEqual({
            SUCCEEDED: 40,
            FAILED: 3,
            ABORTED: 1,
            'TIMED-OUT': 1,
            TOTAL: 45,
        });
    });

    it('accepts Date objects as apify-client returns them, and ignores unknown fields', () => {
        const json = actorJson() as { stats: Record<string, unknown> };
        json.stats.lastRunStartedAt = new Date('2026-12-20T14:08:22.210Z');
        json.stats.somethingNew = 'x';
        expect(parseActor(json, NOW).stats.lastRunStartedAt).toBe('2026-12-20T14:08:22.210Z');
    });

    it('has no price when the pay-per-event price starts in the future or is missing', () => {
        const json = actorJson() as { pricingInfos: { startedAt: string }[] };
        json.pricingInfos[0]!.startedAt = '2030-01-01T00:00:00Z';
        expect(parseActor(json, NOW).pricing).toBeNull();
        expect(parseActor({ stats: {} }, NOW).pricing).toBeNull();
    });

    it('reads the account usage, largest service first, with the monthly limit', () => {
        const usage = parseUsage(usageJson(), limitsJson());
        expect(usage.totalUsd).toBeCloseTo(5.3057, 3);
        expect(usage.maxMonthlyUsageUsd).toBe(6);
        expect(usage.services[0]?.[0]).toBe('PAID_ACTORS_PER_EVENT');
        expect(usage.cycleStart).toBe('2026-12-13T00:00:00.000Z');
    });

    it('reads each actor and its own telemetry datasets, for the period and the previous one', async () => {
        const reader = fakeReader();
        const sources = await loadSources(reader, parseReportArgs(['--from', '2027-01'], NOW), NOW);
        expect(reader.asked).toEqual([
            ['gmaps-report-telemetry', ['2026-12', '2027-01']],
            ['meta-ads-report-telemetry', ['2026-12', '2027-01']],
        ]);
        expect(sources.actors.map((a) => a.config.key)).toEqual(['gmaps', 'meta-ads']);
        expect(sources.actors[0]?.records).toHaveLength(11);
        expect(sources.actors[0]?.previousRecords).toHaveLength(11);
        expect(sources.actors[1]?.records).toEqual([]);
        expect(sources.actors[1]?.previousRecords).toHaveLength(3);
        const early = await loadSources(fakeReader(), parseReportArgs(['--from', '2026-12'], NOW), NOW);
        expect(early.actors[0]?.previousRecords).toEqual([]);
    });

    it('reads only one actor with --actor', async () => {
        const reader = fakeReader();
        const sources = await loadSources(
            reader,
            parseReportArgs(['--from', '2027-01', '--actor', 'meta-ads'], NOW),
            NOW,
        );
        expect(sources.actors.map((a) => a.config.key)).toEqual(['meta-ads']);
        expect(reader.asked.map((a) => a[0])).toEqual(['meta-ads-report-telemetry']);
    });

    it('reads the Meta Ads records: ads as the analyzed unit, operator runs marked', () => {
        const { records, invalid } = usageRecordsOfPeriod(metaTelemetryItems(), '2026-12', '2026-12');
        expect(invalid).toBe(0);
        expect(records.map((r) => [r.analyzed, r.operatorRun, r.charged])).toEqual([
            [20, true, { report: 1, 'ad-analyzed': 20 }],
            [90, true, { report: 1, 'ad-analyzed': 90 }],
            [60, true, { report: 1, 'ad-analyzed': 60 }],
        ]);
        expect(records[0]?.modules).toEqual(['longevity', 'messaging']);
    });

    it('uses the latest price already started (Meta Ads raised its prices at launch)', () => {
        const pricing = parseActor(metaActorJson(), NOW).pricing;
        expect(pricing?.events.report?.tiers.FREE).toBe(0.2);
        expect(pricing?.events['ad-analyzed']?.tiers.FREE).toBe(0.004);
    });

    it('stops with a source error when the actor cannot be read', async () => {
        const args = parseReportArgs(['--from', '2027-01'], NOW);
        await expect(loadSources(fakeReader({ failActor: true }), args, NOW)).rejects.toBeInstanceOf(SourceError);
        await expect(loadSources(fakeReader({ actor: { stats: 'x' } }), args, NOW)).rejects.toBeInstanceOf(SourceError);
    });

    it('goes on with a note when usage or telemetry cannot be read', async () => {
        const args = parseReportArgs(['--from', '2027-01'], NOW);
        const sources = await loadSources(fakeReader({ failUsage: true, failTelemetry: true }), args, NOW);
        expect(sources.usage).toBeNull();
        expect(sources.actors.every((a) => a.records === null)).toBe(true);
        expect(sources.notes).toHaveLength(1);
        expect(sources.actors[0]?.notes).toHaveLength(1);
    });
});
