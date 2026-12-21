import type { Catalog } from '../../modules/catalog.js';
import type { ResultStore } from '../../modules/store.js';
import { ZONE_BOUNDS_COLUMNS, type TableDeclaration } from '../../modules/types.js';
import { isValidPoint } from '../../render/map/projection.js';
import { DATA_TOOL } from '../config.js';
import type { ExecutedRun } from '../types.js';
import { fallbackTexts } from './fallback.js';
import { applyEdits, argText, quote, viewProgram, type Call, type Edit, type ProgramView } from './program-text.js';

const MAPS: ReadonlySet<string> = new Set(['PlaceMap', 'ZoneMap']);
/** What a card that only promises a map may hold (seen in a real run: "Where the leads are" with one sentence). */
const TEXT_ONLY: ReadonlySet<string> = new Set(['CardHeader', 'TextContent']);
const MAP_TITLE = /\b(maps?|where|locations?|mappa|mappe|dove|posizion[ei])\b/i;
const QUERY_KEY = /^\{\s*key\s*:\s*"([^"\\]+)"\s*\}$/;

interface MapView {
    key: string;
    /** Column that colors the zones; absent for a map of places. */
    zoneValue?: string;
}

/** The map a table can feed, or undefined: no coordinates declared, or no row with valid ones. */
function mapOf(key: string, table: TableDeclaration, store: ResultStore): MapView | undefined {
    if (table.internal) return undefined;
    const names = table.columns.map((c) => c.name);
    const rows = store.has(key) ? store.get(key) : undefined;
    if (!Array.isArray(rows)) return undefined;
    const zones = ZONE_BOUNDS_COLUMNS.every((c) => names.includes(c));
    if (zones)
        return table.zoneValue !== undefined && rows.length > 0 ? { key, zoneValue: table.zoneValue } : undefined;
    if (!names.includes('lat') || !names.includes('lng')) return undefined;
    const drawable = (rows as Record<string, unknown>[]).some((r) => isValidPoint({ lat: r.lat, lng: r.lng }));
    return drawable ? { key } : undefined;
}

/** Query statements: id → data key. */
function queriesOf(program: string, view: ProgramView): Map<string, string> {
    const queries = new Map<string, string>();
    for (const call of view.calls) {
        if (call.name !== 'Query' || call.parent !== -1) continue;
        const key = QUERY_KEY.exec(argText(program, call, 1) ?? '')?.[1];
        const statement = view.statements[call.statement];
        if (key && statement) queries.set(statement.id, key);
    }
    return queries;
}

/** Position of the closing bracket of the array that is the first argument of `call`, or undefined. */
function arrayEnd(program: string, call: Call): number | undefined {
    const text = argText(program, call, 0);
    if (!text?.startsWith('[') || !text.endsWith(']') || text.slice(1, -1).trim() === '') return undefined;
    return program.lastIndexOf(']', call.bounds[1]! - 1);
}

const references = (code: string, id: string) =>
    new RegExp(`(?<![\\w$.])${id.replace(/\$/g, '\\$')}(?![\\w$(])`).test(code);

/** Root child after which the map goes: the first one that shows data of the run, directly or through statements. */
function anchorIn(rootChildren: readonly string[], view: ProgramView, wanted: ReadonlySet<string>): string | undefined {
    const showsData = (id: string, seen: Set<string>): boolean => {
        if (wanted.has(id)) return true;
        if (seen.has(id)) return false;
        seen.add(id);
        const statement = view.statements.find((s) => s.id === id);
        if (!statement) return false;
        const code = view.code.slice(statement.rhs, statement.end);
        return view.statements.some((s) => s.id !== id && references(code, s.id) && showsData(s.id, seen));
    };
    return rootChildren.find((id) => showsData(id, new Set()));
}

/**
 * Adds the map that a valid layout of the LLM left out (requirement A14): the leads or the underserved zones always
 * come with their map when they have coordinates. A run gets one when the layout shows its main table's run, or any
 * table with coordinates, and no map at all of that run. The map goes into the card that promises it, otherwise into
 * a new card after the data. The caller keeps the result only if it passes the validation.
 */
export function addMissingMaps(
    program: string,
    runs: readonly ExecutedRun[],
    store: ResultStore,
    catalog: Catalog,
    language: string,
): { program: string; added: number } {
    const unchanged = { program, added: 0 };
    const view = viewProgram(program);
    const root = view.statements.find((s) => s.id === 'root');
    const rootCall = view.calls.find((c) => root && c.parent === -1 && view.statements[c.statement] === root);
    const rootEnd = rootCall?.name === 'Stack' ? arrayEnd(program, rootCall) : undefined;
    if (!rootCall || rootEnd === undefined) return unchanged;

    const queries = queriesOf(program, view);
    const shown = new Set(queries.values());
    const mapped = new Set<string>();
    for (const call of view.calls) {
        if (!MAPS.has(call.name)) continue;
        const key = queries.get(argText(program, call, 0) ?? '');
        if (key) mapped.add(key.split('.')[0]!);
    }

    const taken = new Set(view.statements.map((s) => s.id));
    const freeName = (base: string) => {
        let name = base;
        while (taken.has(name)) name += 'X';
        taken.add(name);
        return name;
    };
    const emptyCards = view.calls.filter((card, index) => {
        if (card.name !== 'Card' || arrayEnd(program, card) === undefined) return false;
        const inside = view.calls.filter((c) => c.start > card.start && c.end > 0 && c.end < card.end);
        const title = inside.find((c) => c.name === 'CardHeader' && c.parent === index);
        const names = view.code.slice(card.bounds[0]!, card.end);
        return (
            title !== undefined &&
            MAP_TITLE.test(argText(program, title, 0) ?? '') &&
            inside.every((c) => TEXT_ONLY.has(c.name)) &&
            !view.statements.some((s) => references(names, s.id))
        );
    });

    const edits: Edit[] = [];
    const statements: string[] = [];
    const rootChildren = [
        ...view.code.slice(rootCall.bounds[0]!, rootEnd).matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*(?![\w$(])/g),
    ];
    let added = 0;
    for (const run of runs) {
        if (mapped.has(run.runId)) continue;
        const runKeys = [...shown].filter((k) => k.startsWith(`${run.runId}.`));
        if (runKeys.length === 0) continue;
        const candidate = catalog
            .declaration(run.module)
            .tables.filter((t, i) => i === 0 || shown.has(`${run.runId}.${t.name}`))
            .map((t) => mapOf(`${run.runId}.${t.name}`, t, store))
            .find((m) => m !== undefined);
        if (!candidate) continue;

        let query = [...queries].find(([, key]) => key === candidate.key)?.[0];
        if (!query) {
            query = freeName('mapData');
            statements.push(`${query} = Query(${quote(DATA_TOOL)}, {key: ${quote(candidate.key)}}, [])`);
        }
        const map = candidate.zoneValue ? `ZoneMap(${query}, ${quote(candidate.zoneValue)})` : `PlaceMap(${query})`;
        const card = emptyCards.shift();
        if (card) {
            const at = arrayEnd(program, card)!;
            edits.push({ start: at, end: at, text: `, ${map}` });
        } else {
            const id = freeName('mapView');
            statements.push(`${id} = Card([CardHeader(${quote(fallbackTexts(language).map)}), ${map}])`);
            const wanted = new Set([...queries].filter(([, key]) => runKeys.includes(key)).map(([name]) => name));
            const anchor = anchorIn(
                rootChildren.map((m) => m[0]),
                view,
                wanted,
            );
            const match = rootChildren.find((m) => m[0] === anchor);
            const at = match ? rootCall.bounds[0]! + match.index + match[0].length : rootEnd;
            edits.push({ start: at, end: at, text: `, ${id}` });
        }
        added++;
    }
    if (added === 0) return unchanged;
    return { program: [applyEdits(program, edits), ...statements].join('\n'), added };
}
