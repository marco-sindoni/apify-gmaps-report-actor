/**
 * Every number of the business report, computed in code (spec 015 FR-004, FR-005, FR-008, FR-010, FR-011,
 * FR-014, data-model.md ReportData and Regole): one section per actor plus the totals of all of them.
 */
import { count } from '../telemetry-report.js';
import { previousPeriod, type ReportArgs } from './args.js';
import { estimateRevenue, type RevenueEstimate } from './revenue.js';
import type { AccountUsage, ActorConfig, ActorSources, ActorStats, Sources, UsageRecord } from './sources.js';

export const MAX_QUESTIONS = 200;

export interface QuestionRow {
    date: string;
    outcome: string;
    modules: string[];
    question: string;
    uncoveredParts: string[];
}

export interface RunsSection {
    customerRuns: number;
    operatorRunsExcluded: number;
    excludedDayRuns: number;
    invalidRecords: number;
    delivered: number;
    outcomes: [string, number][];
    reasons: [string, number][];
    perDay: [string, number][];
    modules: [string, number][];
    languages: [string, number][];
    layout: [string, number][];
    avgAnalyzed: number | null;
}

export interface Delta {
    previous: number | null;
    current: number | null;
}

export interface Comparison {
    customerRuns: Delta;
    successRate: Delta;
    revenueMaxUsd: Delta;
}

export interface Headline {
    users30Days: number;
    customerRuns: number | null;
    successRate: number | null;
    /** Sum of the actors' estimates; null when none has one. */
    revenue: { grossMinUsd: number; grossMaxUsd: number; netMinUsd: number; netMaxUsd: number } | null;
    /** null when the previous period has no customer runs (FR-011). */
    comparison: Comparison | null;
}

export interface ActorReport {
    config: ActorConfig;
    headline: Headline;
    store: ActorStats;
    runs: RunsSection | null;
    revenue: RevenueEstimate | null;
    llm: { avgUsd: number | null; maxUsd: number | null };
    questions: { total: number; rows: QuestionRow[] } | null;
    notes: string[];
}

export interface ReportData {
    meta: {
        from: string;
        to: string;
        previousFrom: string;
        previousTo: string;
        generatedAt: string;
        excludeDays: string[];
        notes: string[];
    };
    /** Totals of every actor in the report. */
    headline: Headline;
    actors: ActorReport[];
    usage: AccountUsage | null;
}

/** Customer runs: not the operator's, not on an excluded day (data-model.md, Regole). */
export function customerRuns(records: readonly UsageRecord[], excludeDays: readonly string[]): UsageRecord[] {
    const excluded = new Set(excludeDays);
    return records.filter((r) => !r.operatorRun && !excluded.has(r.finishedAt.slice(0, 10)));
}

const rate = (part: number, total: number) => (total === 0 ? null : part / total);
const mean = (values: readonly number[]) =>
    values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
const delivered = (records: readonly UsageRecord[]) => records.filter((r) => r.outcome === 'delivered').length;

function runsSection(all: readonly UsageRecord[], excludeDays: readonly string[], invalid: number): RunsSection {
    const excluded = new Set(excludeDays);
    const customer = customerRuns(all, excludeDays);
    const ok = customer.filter((r) => r.outcome === 'delivered');
    return {
        customerRuns: customer.length,
        operatorRunsExcluded: all.filter((r) => r.operatorRun).length,
        excludedDayRuns: all.filter((r) => !r.operatorRun && excluded.has(r.finishedAt.slice(0, 10))).length,
        invalidRecords: invalid,
        delivered: ok.length,
        outcomes: count(customer, (r) => r.outcome),
        reasons: count(
            customer.filter((r) => r.outcome !== 'delivered'),
            (r) => `${r.stage} / ${r.code ?? ''}${r.errorName ? ` (${r.errorName})` : ''}`,
        ),
        perDay: count(customer, (r) => r.finishedAt.slice(0, 10)).sort((a, b) => a[0].localeCompare(b[0])),
        modules: count(
            customer.flatMap((r) => r.modules),
            (m) => m,
        ),
        languages: count(customer, (r) => r.language),
        layout: count(ok, (r) => r.layout),
        avgAnalyzed: mean(ok.map((r) => r.analyzed ?? 0)),
    };
}

function questionRows(customer: readonly UsageRecord[]): { total: number; rows: QuestionRow[] } {
    const withQuestion = customer.filter((r) => r.question);
    const rows = [...withQuestion]
        .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
        .slice(0, MAX_QUESTIONS)
        .map((r) => ({
            date: r.finishedAt.slice(0, 10),
            outcome: r.outcome,
            modules: r.modules,
            question: r.question ?? '',
            uncoveredParts: r.uncoveredParts,
        }));
    return { total: withQuestion.length, rows };
}

interface Tally {
    users30Days: number;
    current: UsageRecord[] | null;
    previous: UsageRecord[] | null;
    revenue: RevenueEstimate | null;
    previousRevenueMax: number | null;
}

/** Headline of one actor or of the sum of several (same rules). */
function headlineOf(tallies: readonly Tally[]): Headline {
    const withRecords = tallies.filter((t) => t.current);
    const current = withRecords.flatMap((t) => t.current ?? []);
    const previous = tallies.flatMap((t) => t.previous ?? []);
    const revenues = tallies.map((t) => t.revenue).filter((r): r is RevenueEstimate => r !== null);
    const sum = (pick: (r: RevenueEstimate) => number) => revenues.reduce((a, r) => a + pick(r), 0);
    const revenue = revenues.length
        ? {
              grossMinUsd: sum((r) => r.grossMinUsd),
              grossMaxUsd: sum((r) => r.grossMaxUsd),
              netMinUsd: sum((r) => r.netMinUsd),
              netMaxUsd: sum((r) => r.netMaxUsd),
          }
        : null;
    const prevRevenues = tallies.map((t) => t.previousRevenueMax).filter((n): n is number => n !== null);
    const comparison =
        withRecords.length > 0 && previous.length > 0
            ? {
                  customerRuns: { previous: previous.length, current: current.length },
                  successRate: {
                      previous: rate(delivered(previous), previous.length),
                      current: rate(delivered(current), current.length),
                  },
                  revenueMaxUsd: {
                      previous: prevRevenues.length ? prevRevenues.reduce((a, b) => a + b, 0) : null,
                      current: revenue?.grossMaxUsd ?? null,
                  },
              }
            : null;
    return {
        users30Days: tallies.reduce((a, t) => a + t.users30Days, 0),
        customerRuns: withRecords.length ? current.length : null,
        successRate: withRecords.length ? rate(delivered(current), current.length) : null,
        revenue,
        comparison,
    };
}

function actorReport(source: ActorSources, args: ReportArgs): { report: ActorReport; tally: Tally } {
    const notes = [...source.notes];
    const pricing = source.actor.pricing;
    if (!pricing) notes.push("L'actor non ha un prezzo a evento attivo: nessuna stima dei ricavi.");
    const customer = source.records ? customerRuns(source.records, args.excludeDays) : null;
    const revenue = customer && pricing ? estimateRevenue(customer, pricing) : null;
    if (revenue && revenue.unpricedEvents.length > 0) {
        notes.push(`Eventi senza prezzo attuale, esclusi dalla stima: ${revenue.unpricedEvents.join(', ')}.`);
    }
    // The previous period has no excluded days: they are always inside the current one (args.ts).
    const previous = source.previousRecords ? customerRuns(source.previousRecords, []) : null;
    const tally: Tally = {
        users30Days: source.actor.stats.totalUsers30Days,
        current: customer,
        previous,
        revenue,
        previousRevenueMax: previous && pricing ? estimateRevenue(previous, pricing).grossMaxUsd : null,
    };
    const costs = customer?.map((r) => r.llmCost) ?? [];
    return {
        tally,
        report: {
            config: source.config,
            headline: headlineOf([tally]),
            store: source.actor.stats,
            runs: source.records ? runsSection(source.records, args.excludeDays, source.invalidRecords) : null,
            revenue,
            llm: { avgUsd: mean(costs), maxUsd: costs.length ? Math.max(...costs) : null },
            questions: customer ? questionRows(customer) : null,
            notes,
        },
    };
}

export function buildReportData(sources: Sources, args: ReportArgs, now: Date = new Date()): ReportData {
    const prev = previousPeriod(args.from, args.to);
    const notes = [...sources.notes];
    if (args.insightsFile) {
        notes.push("L'export di Insights non è ancora letto (arriva con un file di esempio): resta la stima.");
    }
    const built = sources.actors.map((a) => actorReport(a, args));
    return {
        meta: {
            from: args.from,
            to: args.to,
            previousFrom: prev.from,
            previousTo: prev.to,
            generatedAt: now.toISOString(),
            excludeDays: [...args.excludeDays],
            notes,
        },
        headline: headlineOf(built.map((b) => b.tally)),
        actors: built.map((b) => b.report),
        usage: sources.usage,
    };
}
