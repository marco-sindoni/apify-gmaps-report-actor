import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALLOWED_COMPONENTS, OPENUI_SPEC } from '../../src/compose/openui/parser.js';
import { TEXT_PROPS } from '../../src/compose/openui/text-props.js';
import { buildOpenUiSpec } from '../../scripts/build-openui-spec.js';

interface PropSchema {
    type?: string | string[];
    enum?: unknown[];
    items?: PropSchema & { $ref?: string; anyOf?: unknown[] };
    $ref?: string;
    anyOf?: unknown[];
}

const defs = (OPENUI_SPEC.schema as unknown as { $defs: Record<string, { properties?: Record<string, PropSchema> }> })
    .$defs;

/** A prop that can hold a literal string shown to the reader: string without enum, array of strings, untyped. */
function holdsText(schema: PropSchema): 'text' | 'array' | undefined {
    if (schema.enum) return undefined;
    if (schema.type === 'string') return 'text';
    const untyped = (s: PropSchema) => s.type === undefined && !s.$ref && !s.anyOf && !s.enum;
    if (untyped(schema)) return 'array';
    if (schema.type === 'array' && schema.items && (schema.items.type === 'string' || untyped(schema.items)))
        return 'array';
    return undefined;
}

describe('OpenUI library (research R6, R7)', () => {
    it('matches the library regenerated from @openuidev/react-ui', async () => {
        const committed = readFileSync(new URL('../../src/compose/openui/library.json', import.meta.url), 'utf8');
        expect(await buildOpenUiSpec()).toBe(committed);
    }, 30_000);

    it('has exactly the fourteen allowed components', () => {
        expect([...ALLOWED_COMPONENTS].sort()).toEqual(Object.keys(defs).sort());
        expect(Object.keys(TEXT_PROPS).sort()).toEqual(Object.keys(defs).sort());
    });

    it('classifies every prop that can hold a literal string', () => {
        const missing: string[] = [];
        for (const [component, def] of Object.entries(defs)) {
            const classes = TEXT_PROPS[component] ?? {};
            for (const [prop, schema] of Object.entries(def.properties ?? {})) {
                const kind = holdsText(schema);
                if (kind === undefined) continue;
                const known =
                    (kind === 'text' && (classes.text?.includes(prop) || classes.identifiers?.includes(prop))) ||
                    (kind === 'array' && classes.textArrays?.includes(prop));
                if (!known) missing.push(`${component}.${prop}`);
            }
        }
        expect(missing).toEqual([]);
    });
});
