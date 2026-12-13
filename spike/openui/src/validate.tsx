// Server-side checks the actor can run in Node before rendering: parse + validate the
// generated OpenUI Lang, and measure the system prompt the LLM would receive.
import { readFileSync } from 'node:fs';
import { createParser } from '@openuidev/react-lang';
import { library, slim } from './library';

const tools = [{ name: 'get_report_data', description: 'Returns precomputed report data by key: kpis, leads, categories, points', inputSchema: { type: 'object', properties: { key: { type: 'string' } } } }];
const parser = createParser(library.toJSONSchema(), library.root);

const good = readFileSync('src/mock-response.openui', 'utf8');
const r1 = parser.parse(good);
console.log('GOOD → errors:', r1.meta.errors.length, 'unresolved:', r1.meta.unresolved, 'statements:', r1.meta.statementCount);

const bad = good
    .replace('ClusterMap(pts.rows', 'GeoHeatmap(pts.rows') // unknown component
    .replace('Table([Col("Punteggio"', 'Table([Col()'); // missing required args
const r2 = parser.parse(bad);
console.log('BAD  → errors:', r2.meta.errors.map((e) => `${e.code}: ${e.message.slice(0, 80)}`));

const full = library.prompt({ tools });
const s = slim();
const small = s.prompt({ tools });
console.log('components full/slim:', Object.keys(library.components).length, Object.keys(s.components).length);
console.log('prompt chars full/slim:', full.length, small.length, '≈ tokens', Math.round(full.length / 4), Math.round(small.length / 4));
console.log('response chars:', good.length, '≈ tokens', Math.round(good.length / 4));
