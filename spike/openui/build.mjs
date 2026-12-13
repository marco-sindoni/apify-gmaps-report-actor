// Spike build: computes data from the real fixture, bundles renderer + library into one
// IIFE, and inlines everything (JS, CSS, data, UI) into a single self-contained HTML file.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const rows = JSON.parse(readFileSync('../../test/fixtures/milano-ristoranti-farmacie.json', 'utf8'));

// --- "Module" computations: all numbers come from code ---
const open = rows.filter((r) => !r.permanentlyClosed && !r.temporarilyClosed);
const score = (r) =>
    Math.round(
        (r.website ? 0 : 50) + (r.claimThisBusiness ? 15 : 0) + Math.min(25, Math.log10(1 + r.reviewsCount) * 8) + (r.totalScore ?? 0) * 2,
    );
const leads = open
    .filter((r) => !r.website)
    .map((r) => ({ score: score(r), title: r.title, category: r.categoryName, rating: r.totalScore, reviews: r.reviewsCount }))
    .sort((a, b) => b.score - a.score);
// XSS probe: scraped text must be rendered as text, never as markup.
leads.push({ score: 0, title: '<img src=x onerror="window.__xss=1"></script><b>probe</b>', category: 'test', rating: 0, reviews: 0 });
const byCat = Object.entries(open.reduce((m, r) => ((m[r.categoryName] = (m[r.categoryName] ?? 0) + 1), m), {}))
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
const avg = open.reduce((s, r) => s + (r.totalScore ?? 0), 0) / open.length;
const data = {
    kpis: {
        total: open.length,
        noWebsite: open.filter((r) => !r.website).length,
        avgRating: Math.round(avg * 10) / 10,
        unclaimed: open.filter((r) => r.claimThisBusiness).length,
    },
    leads: { rows: leads },
    categories: { rows: byCat },
    points: { rows: open.map((r) => ({ lat: r.location.lat, lng: r.location.lng, label: r.title, highlight: !r.website })) },
};

// --- Bundle ---
const result = await build({
    entryPoints: ['src/report-entry.tsx'],
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    outdir: 'out',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.woff': 'dataurl', '.woff2': 'dataurl', '.svg': 'dataurl', '.png': 'dataurl' },
    logLevel: 'warning',
    metafile: true,
});
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';

// Embed JSON safely inside <script type="application/json">: neutralize "<" so no "</script>" can close the tag.
const safeJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028').replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029');
const response = readFileSync('src/mock-response.openui', 'utf8');
const html = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:">
<title>Local Market Report (spike)</title>
<style>${css}</style>
<style>body{margin:0;background:#F4F6F9;font-family:Inter,system-ui,sans-serif}#root{max-width:1180px;margin:0 auto;padding:24px}</style>
</head><body><div id="root"></div>
<script type="application/json" id="report-data">${safeJson(data)}</script>
<script type="application/json" id="report-ui">${safeJson(response)}</script>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>`;

mkdirSync('out', { recursive: true });
writeFileSync('out/report.html', html);
writeFileSync('out/data.json', JSON.stringify(data, null, 2));
console.log(JSON.stringify({ htmlKB: Math.round(html.length / 1024), gzipKB: Math.round(gzipSync(html).length / 1024), jsKB: Math.round(js.length / 1024), cssKB: Math.round(css.length / 1024), dataKB: Math.round(safeJson(data).length / 1024) }));
