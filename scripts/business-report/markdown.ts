/**
 * Short summary of the business report (spec 015 FR-003, contracts/business-report.md): the text Claude uses in
 * the chat reply. Customer text never appears here.
 */
import { int, pct, periodName, usd, usdRange } from './html.js';
import type { Headline, ReportData } from './metrics.js';

function headlineLines(h: Headline, prefix: string): string[] {
    const cmp = h.comparison;
    const vs = (current: string, previous: string) => (cmp ? `${current} (periodo precedente: ${previous})` : current);
    const lines = [`${prefix}Utenti negli ultimi 30 giorni: ${int(h.users30Days)}`];
    if (h.customerRuns === null) {
        lines.push(`${prefix}Run dei clienti: telemetria non disponibile`);
    } else {
        lines.push(
            `${prefix}Run dei clienti: ${vs(int(h.customerRuns), int(cmp?.customerRuns.previous ?? 0))}, riuscite ${vs(pct(h.successRate), pct(cmp?.successRate.previous ?? null))}`,
        );
    }
    if (h.revenue) {
        lines.push(
            `${prefix}Ricavo stimato: ${usdRange(h.revenue.grossMinUsd, h.revenue.grossMaxUsd)} lordi, per te ${usdRange(h.revenue.netMinUsd, h.revenue.netMaxUsd)}`,
        );
    }
    return lines;
}

export function renderReportMarkdown(data: ReportData): string {
    const lines = [`# Andamento ${periodName(data.meta.from, data.meta.to)}`, ''];
    const many = data.actors.length > 1;
    if (many) lines.push('Totale:', '', ...headlineLines(data.headline, '- '), '');
    for (const a of data.actors) {
        if (many) lines.push(`${a.config.title}:`, '');
        lines.push(
            ...headlineLines(a.headline, '- ').map((l, i) =>
                i === 0 ? `${l} (totali ${int(a.store.totalUsers)}, run totali ${int(a.store.totalRuns)})` : l,
            ),
        );
        if (a.llm.avgUsd !== null) lines.push(`- Costo IA medio per run: ${usd(a.llm.avgUsd)}`);
        if (many) lines.push('');
    }
    const u = data.usage;
    if (u) {
        lines.push(
            `- Spesa del tuo account nel ciclo: ${usd(u.totalUsd)}${u.maxMonthlyUsageUsd ? ` su ${usd(u.maxMonthlyUsageUsd)} di limite` : ''}`,
        );
    }
    if (!data.headline.comparison) lines.push('- Nessun confronto con il periodo precedente');
    const notes = [
        ...data.meta.notes,
        ...data.actors.flatMap((a) => a.notes.map((n) => (many ? `${a.config.title}: ${n}` : n))),
        ...(data.meta.excludeDays.length ? [`Giorni esclusi: ${data.meta.excludeDays.join(', ')}.`] : []),
    ];
    if (notes.length) lines.push('', `Note: ${notes.join(' ')}`);
    lines.push('');
    return lines.join('\n');
}
