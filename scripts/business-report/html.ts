/**
 * The business report page (spec 015 FR-003, FR-004, FR-009, FR-012, contracts/business-report.md, research R5):
 * one self-contained Italian HTML document for a phone. No script, no external resource, every string escaped.
 */
import type { ActorReport, Delta, Headline, ReportData } from './metrics.js';

const escapeHtml = (text: string) =>
    text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const e = escapeHtml;
const intFmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 });
const decFmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });
const pctFmt = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 });

export const int = (n: number) => intFmt.format(n);
export const pct = (n: number | null) => (n === null ? '—' : pctFmt.format(n));
/** Dollars with 2 decimals, 4 below one cent so tiny amounts are not shown as zero. */
export function usd(n: number | null): string {
    if (n === null) return '—';
    const digits = n !== 0 && Math.abs(n) < 0.01 ? 4 : 2;
    return `${new Intl.NumberFormat('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)} $`;
}
export const usdRange = (min: number, max: number) => (min === max ? usd(min) : `${usd(min)} – ${usd(max)}`);

export function romeTime(iso: string): string {
    return new Intl.DateTimeFormat('it-IT', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Europe/Rome',
    }).format(new Date(iso));
}

export function romeDate(iso: string): string {
    return new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeZone: 'Europe/Rome' }).format(new Date(iso));
}

const MONTHS = [
    'gennaio',
    'febbraio',
    'marzo',
    'aprile',
    'maggio',
    'giugno',
    'luglio',
    'agosto',
    'settembre',
    'ottobre',
    'novembre',
    'dicembre',
];
const monthName = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const periodName = (from: string, to: string) =>
    from === to ? monthName(from) : `${monthName(from)} – ${monthName(to)}`;

const OUTCOMES: Record<string, string> = { delivered: 'Riuscite', rejected: 'Rifiutate', failed: 'In errore' };
const LAYOUTS: Record<string, string> = { llm: 'Generata', fallback: 'Standard', salvaged: 'Recuperata' };
const SERVICES: Record<string, string> = {
    PAID_ACTORS_PER_EVENT: 'Actor a pagamento (es. scraper)',
    ACTOR_COMPUTE_UNITS: 'Calcolo (compute unit)',
    KEY_VALUE_STORE_WRITES: 'Scritture key-value store',
    DATASET_READS: 'Letture dataset',
    DATASET_WRITES: 'Scritture dataset',
    DATA_TRANSFER_EXTERNAL_GBYTES: 'Traffico esterno',
    DATA_TRANSFER_INTERNAL_GBYTES: 'Traffico interno',
};

function delta(d: Delta, format: (n: number) => string, isRate = false): string {
    if (d.previous === null || d.current === null) return '';
    const diff = d.current - d.previous;
    const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
    const amount = isRate ? `${decFmt.format(Math.abs(diff) * 100)} punti` : format(Math.abs(diff));
    return `<div class="delta">${sign}${e(amount)} sul periodo precedente (${e(format(d.previous))})</div>`;
}

function tile(label: string, value: string, extra = ''): string {
    return `<div class="tile"><div class="label">${e(label)}</div><div class="value">${e(value)}</div>${extra}</div>`;
}

/** Rows with a CSS bar proportional to the share of `total`. */
function bars(
    rows: readonly [string, number][],
    total: number,
    label: (k: string) => string = (k) => k,
    value: (n: number) => string = int,
): string {
    if (rows.length === 0) return '<p class="muted">Nessun dato.</p>';
    return `<ul class="bars">${rows
        .map(([k, n]) => {
            const share = total === 0 ? 0 : n / total;
            return `<li><div class="bar-head"><span>${e(label(k))}</span><span>${e(value(n))} · ${e(pct(share))}</span></div><div class="bar"><span style="width:${Math.round(share * 100)}%"></span></div></li>`;
        })
        .join('')}</ul>`;
}

function kv(rows: readonly [string, string][]): string {
    return `<dl class="kv">${rows.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('')}</dl>`;
}

const section = (id: string, title: string, source: string, body: string) =>
    `<section id="${id}"><h3 class="st">${e(title)}</h3>${body}<p class="source">Fonte: ${e(source)}</p></section>`;

const CSS = `
:root{color-scheme:light dark;--bg:#f6f7f9;--card:#fff;--text:#1b1f24;--muted:#5d6670;--line:#e2e5e9;--accent:#2f6fde;--track:#e8edf5}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#121417;--card:#1c2026;--text:#e8eaed;--muted:#9aa3ad;--line:#2d333b;--accent:#7aa7ff;--track:#2a303a}}
:root[data-theme=dark]{color-scheme:dark;--bg:#121417;--card:#1c2026;--text:#e8eaed;--muted:#9aa3ad;--line:#2d333b;--accent:#7aa7ff;--track:#2a303a}
:root[data-theme=light]{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:anywhere}
main{max-width:760px;margin:0 auto;padding:16px 14px 40px}
h1{font-size:1.35rem;margin:0 0 4px}
h2{font-size:1.2rem;margin:22px 0 10px}
.st{font-size:1.05rem;margin:0 0 10px;color:var(--text)}
h3{font-size:.95rem;margin:14px 0 6px;color:var(--muted)}
.sub{color:var(--muted);font-size:.9rem;margin:0 0 14px}
section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;margin:0 0 14px}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}
.tile{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.tile .label{font-size:.8rem;color:var(--muted)}
.tile .value{font-size:1.25rem;font-weight:650}
.delta{font-size:.75rem;color:var(--muted)}
.kv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;margin:0}
.kv dt{color:var(--muted)} .kv dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.bars{list-style:none;margin:0;padding:0}
.bars li{margin:0 0 8px}
.bar-head{display:flex;justify-content:space-between;gap:8px;font-size:.9rem}
.bar{height:6px;background:var(--track);border-radius:3px;overflow:hidden}
.bar span{display:block;height:100%;background:var(--accent)}
.muted,.source{color:var(--muted);font-size:.85rem}
.source{margin:12px 0 0}
.q{border-top:1px solid var(--line);padding:8px 0}
.q:first-child{border-top:0}
.q .meta{font-size:.8rem;color:var(--muted)}
.q blockquote{margin:4px 0;padding:0 0 0 10px;border-left:3px solid var(--line);white-space:pre-wrap}
ul.notes{margin:0;padding-left:18px}
`;

type Pair = [string, string];

function tilesOf(h: Headline): string {
    const cmp = h.comparison;
    const rev = h.revenue;
    return [
        tile('Utenti (30 giorni)', int(h.users30Days)),
        tile(
            'Run dei clienti',
            h.customerRuns === null ? '—' : int(h.customerRuns),
            cmp ? delta(cmp.customerRuns, int) : '',
        ),
        tile('Riuscite', pct(h.successRate), cmp ? delta(cmp.successRate, (n) => pct(n), true) : ''),
        tile(
            'Ricavo stimato (tua quota)',
            rev ? usdRange(rev.netMinUsd, rev.netMaxUsd) : '—',
            cmp ? delta(cmp.revenueMaxUsd, (n) => usd(n)) : '',
        ),
    ].join('');
}

function actorSections(a: ActorReport, data: ReportData): string {
    const k = a.config.key;
    const unit = a.config.unit;
    const s = a.store;
    const runStats = s.publicActorRunStats30Days;
    const store = section(
        `${k}-store`,
        'Statistiche dello Store',
        'API di Apify (statistiche dell’actor), al momento della generazione',
        kv([
            ['Utenti totali', int(s.totalUsers)],
            ['Utenti ultimi 7 giorni', int(s.totalUsers7Days)],
            ['Utenti ultimi 30 giorni', int(s.totalUsers30Days)],
            ['Utenti ultimi 90 giorni', int(s.totalUsers90Days)],
            ['Run totali (anche tue)', int(s.totalRuns)],
            [
                'Recensioni',
                s.actorReviewCount
                    ? `${int(s.actorReviewCount)} · voto ${decFmt.format(s.actorReviewRating)}`
                    : 'nessuna',
            ],
            ['Preferiti', int(s.bookmarkCount)],
            ['Ultima run', s.lastRunStartedAt ? romeTime(s.lastRunStartedAt) : '—'],
        ]) +
            '<h3>Run dei clienti negli ultimi 30 giorni</h3>' +
            (runStats && runStats.TOTAL > 0
                ? bars(
                      [
                          ['Riuscite', runStats.SUCCEEDED],
                          ['Fallite', runStats.FAILED],
                          ['Interrotte', runStats.ABORTED],
                          ['Scadute', runStats['TIMED-OUT']],
                      ],
                      runStats.TOTAL,
                  )
                : '<p class="muted">Non ancora disponibile: Apify lo calcola solo sulle run di altri utenti.</p>'),
    );

    const r = a.runs;
    const runs = section(
        `${k}-run`,
        'Run dei clienti',
        'telemetria anonima dell’actor',
        r
            ? kv([
                  ['Run dei clienti', int(r.customerRuns)],
                  ['Run tue escluse', int(r.operatorRunsExcluded)],
                  ...(data.meta.excludeDays.length
                      ? ([['Run nei giorni esclusi', int(r.excludedDayRuns)]] as Pair[])
                      : []),
                  [
                      `${unit[0]?.toUpperCase()}${unit.slice(1)} analizzati in media`.replace(
                          'attività analizzati',
                          'attività analizzate',
                      ),
                      r.avgAnalyzed === null ? '—' : int(r.avgAnalyzed),
                  ],
                  ...(r.invalidRecords ? ([['Record non validi ignorati', int(r.invalidRecords)]] as Pair[]) : []),
              ]) +
                  '<h3>Esiti</h3>' +
                  bars(r.outcomes, r.customerRuns, (x) => OUTCOMES[x] ?? x) +
                  '<h3>Motivi di rifiuto e di errore</h3>' +
                  bars(r.reasons, r.customerRuns) +
                  '<h3>Run per giorno</h3>' +
                  bars(r.perDay, r.customerRuns) +
                  '<h3>Moduli scelti</h3>' +
                  bars(r.modules, r.customerRuns) +
                  '<h3>Lingue</h3>' +
                  bars(r.languages, r.customerRuns) +
                  '<h3>Impaginazione dei report</h3>' +
                  bars(r.layout, r.delivered, (x) => LAYOUTS[x] ?? x)
            : '<p class="muted">Dati non disponibili.</p>',
    );

    const rev = a.revenue;
    const revenue = section(
        `${k}-ricavi`,
        'Ricavi',
        'stima dagli eventi addebitati (telemetria) × prezzi attuali dell’actor',
        rev
            ? kv([
                  ...Object.entries(rev.events).map(([ev, n]): Pair => [`Eventi ${ev}`, int(n)]),
                  ['Ricavo lordo stimato', usdRange(rev.grossMinUsd, rev.grossMaxUsd)],
                  ['Tua quota', pct(rev.operatorShare)],
                  ['Ricavo stimato per te', usdRange(rev.netMinUsd, rev.netMaxUsd)],
              ]) +
                  `<p class="muted">È una stima: la telemetria non sa a che fascia di prezzo appartiene il cliente, quindi è un intervallo tra la fascia più economica${rev.tierMin ? ` (${e(rev.tierMin)})` : ''} e la più cara${rev.tierMax ? ` (${e(rev.tierMax)})` : ''}. Usa i prezzi di oggi anche per eventi passati e non toglie i costi della piattaforma per le run dei clienti paganti. I valori esatti sono in Insights.</p>`
            : '<p class="muted">Nessuna stima disponibile.</p>',
    );

    const costs = section(
        `${k}-costi`,
        'Costo dell’IA',
        'telemetria (run dei clienti)',
        kv([
            ['Medio per run', usd(a.llm.avgUsd)],
            ['Massimo per run', usd(a.llm.maxUsd)],
        ]),
    );

    const q = a.questions;
    const questions = section(
        `${k}-domande`,
        'Domande dei clienti',
        'telemetria; testo dei clienti oscurato, mostrato come dato',
        q && q.rows.length
            ? (q.total > q.rows.length
                  ? `<p class="muted">Le ultime ${int(q.rows.length)} di ${int(q.total)}.</p>`
                  : '') +
                  q.rows
                      .map(
                          (row) =>
                              `<div class="q"><div class="meta">${e(row.date)} · ${e(OUTCOMES[row.outcome] ?? row.outcome)}${row.modules.length ? ` · ${e(row.modules.join(', '))}` : ''}</div><blockquote>${e(row.question)}</blockquote>${row.uncoveredParts.length ? `<div class="meta">Non coperto: ${e(row.uncoveredParts.join(' · '))}</div>` : ''}</div>`,
                      )
                      .join('')
            : '<p class="muted">Nessuna domanda nel periodo.</p>',
    );

    const notes = a.notes.length
        ? `<ul class="notes actor-notes">${a.notes.map((n) => `<li>${e(n)}</li>`).join('')}</ul>`
        : '';
    const own = data.actors.length > 1 ? `<div class="tiles" id="${k}-numeri">${tilesOf(a.headline)}</div>` : '';
    return `<div class="actor" id="${k}"><h2>${e(a.config.title)}</h2>${own}${notes}${store}${runs}${revenue}${costs}${questions}</div>`;
}

export function renderReportHtml(data: ReportData): string {
    const period = periodName(data.meta.from, data.meta.to);
    const noComparison = data.headline.comparison
        ? ''
        : `<p class="muted">Nessun confronto: nessuna run dei clienti in ${e(periodName(data.meta.previousFrom, data.meta.previousTo))}.</p>`;
    const names = data.actors.map((a) => a.config.title);

    const u = data.usage;
    const account = section(
        'account',
        'Il tuo account Apify',
        'API di Apify (consumi del ciclo), per tutti gli actor',
        u
            ? `<p class="muted">Ciclo ${e(romeDate(u.cycleStart))} – ${e(romeDate(u.cycleEnd))}</p>` +
                  kv([
                      ['Spesa del ciclo', usd(u.totalUsd)],
                      ['Limite mensile', u.maxMonthlyUsageUsd === null ? '—' : usd(u.maxMonthlyUsageUsd)],
                  ]) +
                  (u.maxMonthlyUsageUsd
                      ? bars([['Usato del limite', u.totalUsd]], u.maxMonthlyUsageUsd, undefined, usd)
                      : '') +
                  '<h3>Voci principali</h3>' +
                  kv(u.services.slice(0, 5).map(([k, v]): Pair => [SERVICES[k] ?? k, usd(v)])) +
                  '<p class="muted">Comprende le tue prove e gli actor di supporto: non è il costo per cliente.</p>'
            : '<p class="muted">Consumi non disponibili.</p>',
    );

    const notes = [
        ...data.meta.notes,
        ...(data.meta.excludeDays.length ? [`Giorni esclusi dai conteggi: ${data.meta.excludeDays.join(', ')}.`] : []),
        'Le statistiche dello Store contano anche chi ha solo provato l’actor; la telemetria conta le run che hanno scritto il loro record.',
    ];
    const limits = section(
        'fonti',
        'Fonti e limiti',
        'questo report, generato in sola lettura',
        `<ul class="notes">${notes.map((n) => `<li>${e(n)}</li>`).join('')}</ul>`,
    );

    return [
        '<!DOCTYPE html>',
        '<html lang="it">',
        '<head>',
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        `<title>${e(`Andamento ${period}`)}</title>`,
        '<meta name="claude:search" content="Report mensile sull’andamento degli actor Apify dell’operatore: utenti dello Store, run dei clienti, ricavi stimati, costi e domande. Pagina di sola lettura con numeri chiave in alto e barre orizzontali per sezione, pensata per il telefono.">',
        `<style>${CSS}</style>`,
        '</head>',
        '<body><main>',
        `<h1>Andamento degli actor · ${e(period)}</h1>`,
        `<p class="sub">${e(names.join(' + '))} · generato il ${e(romeTime(data.meta.generatedAt))}</p>`,
        `<div class="tiles" id="numeri-chiave">${tilesOf(data.headline)}</div>`,
        data.actors.length > 1
            ? '<p class="muted">Totali di tutti gli actor; il dettaglio di ciascuno è sotto.</p>'
            : '',
        noComparison,
        ...data.actors.map((a) => actorSections(a, data)),
        account,
        limits,
        '</main></body>',
        '</html>',
    ].join('\n');
}
