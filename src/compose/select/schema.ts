import { z } from 'zod';
import { COMPOSE_CONFIG } from '../config.js';

const cap = (max: number) => z.string().transform((s) => (s.length > max ? s.slice(0, max) : s));

/** Answer of the select step (data-model.md Selection, research R4). Params are checked by the catalog. */
export const SelectionSchema = z.object({
    runs: z.array(
        z.object({
            module: z.string(),
            params: z.record(z.string(), z.unknown()).default({}),
            as: z.string().optional(),
        }),
    ),
    language: z.string().regex(/^[a-z]{2}$/, { error: 'language must be a two-letter ISO 639-1 code, e.g. "en"' }),
    uncovered: z
        .array(
            z.object({
                part: cap(COMPOSE_CONFIG.MAX_GENERATED_CHARS),
                reason: cap(COMPOSE_CONFIG.MAX_GENERATED_CHARS),
            }),
        )
        .default([]),
});
export type Selection = z.infer<typeof SelectionSchema>;

type JsonNode = Record<string, unknown>;

/**
 * Keeps the parts of a JSON schema node that the primary model's provider accepts in structured output:
 * type, enum, description; limits stay in the catalog text and the code checks. Settings stay optional and
 * not nullable: the provider allows at most 24 optional fields and 16 nullable or union fields in a schema
 * (009 real runs, where every choice of modules had gone to the fallback model). A test keeps both counts.
 */
function plainNode(node: JsonNode): JsonNode {
    const out: JsonNode = {};
    for (const key of ['type', 'enum', 'description']) if (node[key] !== undefined) out[key] = node[key];
    if (node.items && typeof node.items === 'object') out.items = plainNode(node.items as JsonNode);
    if (node.properties && typeof node.properties === 'object') {
        // Object settings such as a range {atLeast, below} (spec 009): closed, nothing required.
        const props = node.properties as Record<string, JsonNode>;
        out.properties = Object.fromEntries(Object.entries(props).map(([k, v]) => [k, plainNode(v)]));
        out.additionalProperties = false;
    }
    return out;
}

const SHARED_SETTINGS = ['categories', 'topK'];

/**
 * Typed `params` for structured output: every setting of every module of the catalog, none required. A free
 * `{ type: "object" }` came back always empty from the real model (spec 006, first real runs): structured output
 * closes objects without properties, so the model could never set categories, gaps or limits.
 */
export function paramsJsonSchema(paramsSchemas: readonly z.ZodType[]): JsonNode {
    const properties: Record<string, JsonNode> = {};
    for (const schema of paramsSchemas) {
        const json = z.toJSONSchema(schema, { io: 'input' }) as { properties?: Record<string, JsonNode> };
        for (const [name, node] of Object.entries(json.properties ?? {})) {
            const plain = plainNode(node);
            const known = properties[name];
            if (known === undefined) properties[name] = plain;
            else if (JSON.stringify(known) !== JSON.stringify(plain)) properties[name] = { anyOf: [known, plain] };
        }
    }
    // Settings every module has are required (categories: [] = all), to keep the optional fields under the
    // provider limit of 24 (009 real runs).
    const shared = SHARED_SETTINGS.filter((name) => properties[name] !== undefined);
    return {
        type: 'object',
        description: 'Settings of the module, as in the catalog; omit a setting to use its default',
        additionalProperties: false,
        ...(shared.length > 0 ? { required: shared } : {}),
        properties,
    };
}

/** JSON schema sent as structured output, with `params` typed from the catalog (not strict: none is required; no run names, a second run of a module is named by code). */
export function selectionJsonSchema(paramsSchemas: readonly z.ZodType[]) {
    return {
        name: 'module_selection',
        strict: false,
        schema: {
            type: 'object',
            additionalProperties: false,
            required: ['runs', 'language', 'uncovered'],
            properties: {
                runs: {
                    type: 'array',
                    maxItems: COMPOSE_CONFIG.MAX_RUNS,
                    items: {
                        type: 'object',
                        additionalProperties: false,
                        required: ['module', 'params'],
                        properties: {
                            module: { type: 'string', description: 'Module id from the catalog' },
                            params: paramsJsonSchema(paramsSchemas),
                        },
                    },
                },
                language: { type: 'string', description: 'ISO 639-1 code of the language of the question' },
                uncovered: {
                    type: 'array',
                    items: {
                        type: 'object',
                        additionalProperties: false,
                        required: ['part', 'reason'],
                        properties: { part: { type: 'string' }, reason: { type: 'string' } },
                    },
                },
            },
        },
    } as const;
}
