/**
 * Regenerates src/compose/openui/library.json from the OpenUI React library (research R6):
 * the JSON schema of the reduced component library, its root and the component prompt for the LLM.
 * The actor only needs @openuidev/lang-core at runtime; React stays a dev dependency.
 *
 *   npx tsx scripts/build-openui-spec.ts          # writes the file
 *   npx tsx scripts/build-openui-spec.ts --print  # prints it (used by the test)
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.env.DO_NOT_TRACK = '1';
process.env.OPENUI_TELEMETRY_DISABLED = '1';

/** Components the composer may use (research R6). Update text-props.ts when this list changes. */
export const ALLOWED_COMPONENTS = [
    'Stack',
    'Card',
    'CardHeader',
    'TextContent',
    'Callout',
    'Separator',
    'Table',
    'Col',
    'BarChart',
    'HorizontalBarChart',
    'Series',
    'PieChart',
    'Tabs',
    'TabItem',
] as const;

export const DATA_TOOL_SPEC = {
    name: 'get_report_data',
    description:
        'Returns precomputed report data by key. Keys are listed in the request (tables, aggregates, metrics, params).',
    inputSchema: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'] },
    outputSchema: {
        description:
            'A table (array of rows), an aggregate (array of {key, label, count}), an object of metrics or params, or a single number.',
    },
};

export async function buildOpenUiSpec(): Promise<string> {
    const { openuiLibrary } = await import('@openuidev/react-ui/genui-lib');
    const keep = new Set<string>(ALLOWED_COMPONENTS);
    const remove = Object.keys(openuiLibrary.components).filter((name) => !keep.has(name));
    const library = openuiLibrary.extend({ components: { remove } });
    const spec = {
        components: [...ALLOWED_COMPONENTS],
        root: library.root,
        schema: library.toJSONSchema(),
        prompt: library.prompt({ tools: [DATA_TOOL_SPEC], bindings: false, builtinFunctions: false }),
    };
    return JSON.stringify(spec, null, 2) + '\n';
}

const OUTPUT = fileURLToPath(new URL('../src/compose/openui/library.json', import.meta.url));

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    const json = await buildOpenUiSpec();
    if (process.argv.includes('--print')) process.stdout.write(json);
    else {
        writeFileSync(OUTPUT, json);
        console.log(`Wrote ${OUTPUT} (${json.length} chars)`);
    }
}
