/**
 * Read-only sources of the business report (spec 015 FR-002, research R1, data-model.md ActorSnapshot, AccountUsage).
 * Every API answer is validated; unknown fields are ignored. No writes, no runs, no LLM.
 */
import { readFileSync } from 'node:fs';
import { ApifyClient } from 'apify-client';
import { z } from 'zod';
import { monthsBetween, readFromApify } from '../telemetry-report.js';
import { previousPeriod, type ReportArgs } from './args.js';

/** The operator's public actors covered by the report (spec 015 FR-014). */
export interface ActorConfig {
    key: string;
    id: string;
    title: string;
    telemetryPrefix: string;
    /** Italian name of what the actor analyzes, plural ("attività", "annunci"). */
    unit: string;
}

export const ACTORS: readonly ActorConfig[] = [
    {
        key: 'gmaps',
        id: 'appgrove~google-maps-market-report',
        title: 'Google Maps Market Report',
        telemetryPrefix: 'gmaps-report-telemetry',
        unit: 'attività',
    },
    {
        key: 'meta-ads',
        id: 'appgrove~meta-ads-competitor-report',
        title: 'Meta Ads Competitor Report',
        telemetryPrefix: 'meta-ads-report-telemetry',
        unit: 'annunci',
    },
];

const count = z.number().int().nonnegative();
/** apify-client turns dates into Date objects; the raw API and the fixtures have strings. */
const isoDate = z.union([z.string(), z.date()]).transform((d) => (typeof d === 'string' ? d : d.toISOString()));

const RunStatsSchema = z.object({
    SUCCEEDED: count.default(0),
    FAILED: count.default(0),
    ABORTED: count.default(0),
    'TIMED-OUT': count.default(0),
    TOTAL: count.default(0),
});

export const ActorStatsSchema = z.object({
    totalUsers: count.default(0),
    totalUsers7Days: count.default(0),
    totalUsers30Days: count.default(0),
    totalUsers90Days: count.default(0),
    totalRuns: count.default(0),
    lastRunStartedAt: isoDate.nullish(),
    actorReviewCount: count.default(0),
    actorReviewRating: z.number().default(0),
    bookmarkCount: count.default(0),
    publicActorRunStats30Days: RunStatsSchema.nullish(),
});
export type ActorStats = z.infer<typeof ActorStatsSchema>;

const PricingInfoSchema = z.object({
    pricingModel: z.string(),
    startedAt: isoDate.nullish(),
    apifyMarginPercentage: z.number().min(0).max(1).default(0.2),
    pricingPerEvent: z
        .object({
            actorChargeEvents: z.record(
                z.string(),
                z.object({
                    eventTitle: z.string().default(''),
                    eventPriceUsd: z.number().nullish(),
                    eventTieredPricingUsd: z
                        .record(z.string(), z.object({ tieredEventPriceUsd: z.number() }))
                        .nullish(),
                }),
            ),
        })
        .nullish(),
});

export interface EventPricing {
    title: string;
    /** Tier name → price in USD; a flat price is the single tier "ALL". */
    tiers: Record<string, number>;
}

export interface Pricing {
    events: Record<string, EventPricing>;
    apifyMarginPercentage: number;
}

export interface ActorSnapshot {
    stats: ActorStats;
    /** null when the actor has no active pay-per-event price. */
    pricing: Pricing | null;
}

const ActorSchema = z.object({
    stats: ActorStatsSchema,
    pricingInfos: z.array(PricingInfoSchema).nullish(),
});

/** Stats and the active pay-per-event price (the last one already started). */
export function parseActor(json: unknown, now: Date = new Date()): ActorSnapshot {
    const actor = ActorSchema.parse(json);
    const active = (actor.pricingInfos ?? [])
        .filter((p) => p.pricingModel === 'PAY_PER_EVENT' && p.pricingPerEvent)
        .filter((p) => !p.startedAt || Date.parse(p.startedAt) <= now.getTime())
        .sort((a, b) => Date.parse(a.startedAt ?? '1970-01-01') - Date.parse(b.startedAt ?? '1970-01-01'))
        .at(-1);
    if (!active?.pricingPerEvent) return { stats: actor.stats, pricing: null };
    const events: Record<string, EventPricing> = {};
    for (const [name, e] of Object.entries(active.pricingPerEvent.actorChargeEvents)) {
        const tiers = e.eventTieredPricingUsd
            ? Object.fromEntries(Object.entries(e.eventTieredPricingUsd).map(([t, p]) => [t, p.tieredEventPriceUsd]))
            : e.eventPriceUsd != null
              ? { ALL: e.eventPriceUsd }
              : {};
        events[name] = { title: e.eventTitle, tiers };
    }
    return { stats: actor.stats, pricing: { events, apifyMarginPercentage: active.apifyMarginPercentage } };
}

export interface AccountUsage {
    cycleStart: string;
    cycleEnd: string;
    totalUsd: number;
    /** Service → USD in the cycle, largest first. */
    services: [string, number][];
    maxMonthlyUsageUsd: number | null;
}

const UsageSchema = z.object({
    usageCycle: z.object({ startAt: isoDate, endAt: isoDate }),
    monthlyServiceUsage: z
        .record(
            z.string(),
            z.object({ baseAmountUsd: z.number().default(0), amountAfterVolumeDiscountUsd: z.number().nullish() }),
        )
        .default({}),
    totalUsageCreditsUsdAfterVolumeDiscount: z.number(),
});

const LimitsSchema = z.object({
    limits: z.object({ maxMonthlyUsageUsd: z.number().nullish() }).default({}),
});

export function parseUsage(usage: unknown, limits: unknown): AccountUsage {
    const u = UsageSchema.parse(usage);
    const l = LimitsSchema.safeParse(limits);
    return {
        cycleStart: u.usageCycle.startAt,
        cycleEnd: u.usageCycle.endAt,
        totalUsd: u.totalUsageCreditsUsdAfterVolumeDiscount,
        services: Object.entries(u.monthlyServiceUsage)
            .map(([name, s]): [string, number] => [name, s.amountAfterVolumeDiscountUsd ?? s.baseAmountUsd])
            .sort((a, b) => b[1] - a[1]),
        maxMonthlyUsageUsd: l.success ? (l.data.limits.maxMonthlyUsageUsd ?? null) : null,
    };
}

/**
 * One run as the report needs it, read loosely from the telemetry record of any of the actors (both write
 * formatVersion 1, with `places` or `ads` as the analyzed unit). Unknown fields are ignored.
 */
export interface UsageRecord {
    finishedAt: string;
    outcome: string;
    stage: string;
    code: string | null;
    errorName: string | null;
    operatorRun: boolean;
    question: string | null;
    language: string | null;
    modules: string[];
    uncoveredParts: string[];
    layout: string | null;
    llmCost: number;
    charged: Record<string, number>;
    analyzed: number | null;
}

const unitCounts = z.object({ analyzed: z.number().int().nullish() }).nullish();

const UsageRecordSchema = z.object({
    formatVersion: z.literal(1),
    finishedAt: z.string(),
    outcome: z.string(),
    stage: z.string(),
    code: z.string().nullish(),
    errorName: z.string().nullish(),
    operatorRun: z.boolean(),
    question: z.string().nullish(),
    language: z.string().nullish(),
    modules: z.array(z.object({ module: z.string() })).default([]),
    uncoveredParts: z.array(z.string()).default([]),
    layout: z.string().nullish(),
    llm: z.object({ totalCost: z.number() }).nullish(),
    charged: z.record(z.string(), z.number()).default({}),
    places: unitCounts,
    ads: unitCounts,
});

/** Valid records of the period, oldest first; invalid items are counted, not trusted. */
export function usageRecordsOfPeriod(items: readonly unknown[], from: string, to: string) {
    const records: UsageRecord[] = [];
    let invalid = 0;
    for (const item of items) {
        const parsed = UsageRecordSchema.safeParse(item);
        if (!parsed.success) {
            invalid++;
            continue;
        }
        const r = parsed.data;
        const month = r.finishedAt.slice(0, 7);
        if (month < from || month > to) continue;
        records.push({
            finishedAt: r.finishedAt,
            outcome: r.outcome,
            stage: r.stage,
            code: r.code ?? null,
            errorName: r.errorName ?? null,
            operatorRun: r.operatorRun,
            question: r.question ?? null,
            language: r.language ?? null,
            modules: r.modules.map((m) => m.module),
            uncoveredParts: r.uncoveredParts,
            layout: r.layout ?? null,
            llmCost: r.llm?.totalCost ?? 0,
            charged: r.charged,
            analyzed: r.places?.analyzed ?? r.ads?.analyzed ?? null,
        });
    }
    records.sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
    return { records, invalid };
}

/** What the command reads from Apify; simulated in the tests. */
export interface ApifyReader {
    actor(id: string): Promise<unknown>;
    usage(): Promise<unknown>;
    limits(): Promise<unknown>;
    /** Items of the telemetry datasets `<prefix>-YYYY-MM` of these months; a missing month is skipped. */
    telemetry(prefix: string, months: readonly string[]): Promise<unknown[]>;
}

export function apifyReader(token: string): ApifyReader {
    const client = new ApifyClient({ token });
    return {
        actor: async (id) => {
            const actor = await client.actor(id).get();
            if (!actor) throw new SourceError(`Actor ${id} not found or not readable with this token`);
            return actor;
        },
        usage: () => client.user('me').monthlyUsage(),
        limits: () => client.user('me').limits(),
        telemetry: (prefix, months) => readFromApify(client, prefix, months),
    };
}

/** A source that cannot be read: the command stops with exit code 2 and writes nothing. */
export class SourceError extends Error {
    override name = 'SourceError';
}

export interface ActorSources {
    config: ActorConfig;
    actor: ActorSnapshot;
    /** null when the telemetry could not be read at all. */
    records: UsageRecord[] | null;
    previousRecords: UsageRecord[] | null;
    invalidRecords: number;
    notes: string[];
}

export interface Sources {
    actors: ActorSources[];
    usage: AccountUsage | null;
    notes: string[];
}

export function selectedActors(args: ReportArgs): ActorConfig[] {
    return args.actor ? ACTORS.filter((a) => a.key === args.actor) : [...ACTORS];
}

async function loadActor(reader: ApifyReader, config: ActorConfig, args: ReportArgs, now: Date): Promise<ActorSources> {
    let actorJson: unknown;
    try {
        actorJson = await reader.actor(config.id);
    } catch (error) {
        if (error instanceof SourceError) throw error;
        throw new SourceError(
            `Cannot read the actor ${config.id} (token missing, refused or offline): ${(error as Error).name}`,
        );
    }
    let actor: ActorSnapshot;
    try {
        actor = parseActor(actorJson, now);
    } catch {
        throw new SourceError(`The answer for the actor ${config.id} has an unexpected shape`);
    }
    const notes: string[] = [];
    const prev = previousPeriod(args.from, args.to);
    let items: unknown[] | null = null;
    try {
        items = args.telemetryFile
            ? (JSON.parse(readFileSync(args.telemetryFile, 'utf8')) as unknown[])
            : await reader.telemetry(config.telemetryPrefix, monthsBetween(prev.from, args.to));
    } catch {
        notes.push('Telemetria non disponibile: le sezioni che ne dipendono sono vuote.');
    }
    if (!items) return { config, actor, records: null, previousRecords: null, invalidRecords: 0, notes };
    const current = usageRecordsOfPeriod(items, args.from, args.to);
    const previous = usageRecordsOfPeriod(items, prev.from, prev.to);
    return {
        config,
        actor,
        records: current.records,
        previousRecords: previous.records,
        invalidRecords: current.invalid,
        notes,
    };
}

export async function loadSources(reader: ApifyReader, args: ReportArgs, now: Date = new Date()): Promise<Sources> {
    const actors: ActorSources[] = [];
    for (const config of selectedActors(args)) actors.push(await loadActor(reader, config, args, now));
    const notes: string[] = [];
    let usage: AccountUsage | null = null;
    try {
        usage = parseUsage(await reader.usage(), await reader.limits().catch(() => null));
    } catch {
        notes.push("Consumi dell'account non disponibili.");
    }
    return { actors, usage, notes };
}
