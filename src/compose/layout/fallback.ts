import type { Catalog } from '../../modules/catalog.js';
import type { ResultStore } from '../../modules/store.js';
import { ZONE_BOUNDS_COLUMNS } from '../../modules/types.js';
import { DATA_TOOL } from '../config.js';
import type { ExecutedRun } from '../types.js';

const MAX_TABLE_COLUMNS = 8;
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'];

/** "reviewsCount" → "Reviews count", "byGap" → "By gap". */
export function humanize(name: string): string {
    const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

const str = (text: string) => JSON.stringify(text);
const query = (key: string, empty: '[]' | '{}') => `Query(${str(DATA_TOOL)}, {key: ${str(key)}}, ${empty})`;

/**
 * Layout built by code from the module declarations only (FR-017, research R9): for each run a card with
 * the headline metrics as placeholders, a bar chart per non-empty aggregate, the declared tables and the notes.
 * Deterministic; fixed English texts without digits; passes validateLayout by construction (tested).
 */
export function buildFallbackLayout(runs: readonly ExecutedRun[], store: ResultStore, catalog: Catalog): string {
    const lines: string[] = [];
    const sections: string[] = [];

    runs.forEach((run, i) => {
        const declaration = catalog.declaration(run.module);
        const id = `r${String.fromCharCode(97 + i)}`; // ra, rb, … (identifiers without digits)
        const parts: string[] = [];
        const sameModuleBefore = runs.slice(0, i).filter((r) => r.module === run.module).length;
        const title =
            sameModuleBefore === 0
                ? declaration.title
                : `${declaration.title}, ${ORDINALS[sameModuleBefore] ?? 'another'} view`;
        lines.push(`${id}Head = CardHeader(${str(title)})`);
        parts.push(`${id}Head`);

        const headline = (declaration.headline ?? []).filter((h) => store.has(`${run.runId}.metrics.${h.metric}`));
        if (headline.length > 0) {
            const kpis = headline.map((h, k) => {
                const name = `${id}Kpi${String.fromCharCode(65 + k)}`;
                lines.push(
                    `${name} = Card([TextContent(${str(h.label)}, "small"), TextContent(${str(`{{${run.runId}.metrics.${h.metric}}}`)}, "large-heavy")], "sunk")`,
                );
                return name;
            });
            lines.push(`${id}Kpis = Stack([${kpis.join(', ')}], "row", "m", "stretch", "start", true)`);
            parts.push(`${id}Kpis`);
        }

        declaration.aggregates.forEach((aggregate, k) => {
            const key = `${run.runId}.${aggregate}`;
            const rows = store.get(key);
            if (!Array.isArray(rows) || rows.length === 0) return;
            const q = `${id}Agg${String.fromCharCode(65 + k)}Data`;
            const card = `${id}Agg${String.fromCharCode(65 + k)}`;
            lines.push(`${q} = ${query(key, '[]')}`);
            lines.push(
                `${card} = Card([CardHeader(${str(humanize(aggregate))}), HorizontalBarChart(${q}.label, [Series("Places", ${q}.count)])])`,
            );
            parts.push(card);
        });

        declaration.tables.forEach((table, k) => {
            if (table.internal) return;
            const key = `${run.runId}.${table.name}`;
            const q = `${id}Table${String.fromCharCode(65 + k)}Data`;
            const card = `${id}Table${String.fromCharCode(65 + k)}`;
            // A week table is shown only as a WeekGrid (spec 008): its 168 rows are not useful as a table.
            if (table.weekValue !== undefined) {
                lines.push(`${q} = ${query(key, '[]')}`);
                lines.push(
                    `${card} = Card([CardHeader(${str(humanize(table.name))}), WeekGrid(${q}, ${str(table.weekValue)})])`,
                );
                parts.push(card);
                return;
            }
            const columns = table.columns
                .slice(0, MAX_TABLE_COLUMNS)
                .map((c) => `Col(${str(humanize(c.name))}, ${q}.${c.name})`)
                .join(', ');
            lines.push(`${q} = ${query(key, '[]')}`);
            lines.push(
                `${card} = Card([CardHeader(${str(humanize(table.name === 'all' ? 'details' : table.name))}), Table([${columns}])])`,
            );
            parts.push(card);
            // A zone map for zone tables (spec 007), otherwise a map for every table with coordinates (spec 005).
            const names = table.columns.map((c) => c.name);
            const zones = ZONE_BOUNDS_COLUMNS.every((c) => names.includes(c));
            if (zones && table.zoneValue !== undefined) {
                const mapCard = `${id}Map${String.fromCharCode(65 + k)}`;
                lines.push(`${mapCard} = Card([CardHeader("Map"), ZoneMap(${q}, ${str(table.zoneValue)})])`);
                parts.push(mapCard);
            } else if (!zones && names.includes('lat') && names.includes('lng')) {
                const mapCard = `${id}Map${String.fromCharCode(65 + k)}`;
                lines.push(`${mapCard} = Card([CardHeader("Map"), PlaceMap(${q})])`);
                parts.push(mapCard);
            }
        });

        const notes = store.get(`${run.runId}.notes`);
        if (Array.isArray(notes) && notes.length > 0) {
            lines.push(`${id}NotesData = ${query(`${run.runId}.notes`, '[]')}`);
            lines.push(`${id}Notes = Card([CardHeader("Notes"), Table([Col("Note", ${id}NotesData.message)])])`);
            parts.push(`${id}Notes`);
        }

        lines.push(`${id} = Card([${parts.join(', ')}])`);
        sections.push(id);
    });

    return [`root = Stack([${sections.join(', ')}])`, ...lines].join('\n');
}
