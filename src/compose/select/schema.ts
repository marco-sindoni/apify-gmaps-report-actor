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
 * Keeps the parts of a JSON schema node that every model of the route accepts in structured output (type,
 * enum, description) and makes it nullable: every setting is required and null means "default". The
 * primary model's provider refuses schemas with more than 24 optional parameters, which the catalog passed
 * with explore (009 real runs: every choice of modules went to the fallback model). Limits stay in the
 * catalog text and in the code checks.
 */
function plainNode(node: JsonNode): JsonNode {
    if (Array.isArray(node.enum)) {
        // An enum with a type list is refused by the primary model's provider: null goes in an anyOf.
        const choice: JsonNode = { type: node.type, enum: node.enum };
        return {
            anyOf: [choice, { type: 'null' }],
            ...(node.description !== undefined ? { description: node.description } : {}),
        };
    }
    const out: JsonNode = {};
    if (node.type !== undefined) out.type = [node.type, 'null'];
    if (node.description !== undefined) out.description = node.description;
    if (node.items && typeof node.items === 'object') out.items = itemNode(node.items as JsonNode);
    if (node.properties && typeof node.properties === 'object') {
        // Object settings such as a range {atLeast, below} (spec 009): closed, every field required or null.
        const props = node.properties as Record<string, JsonNode>;
        out.properties = Object.fromEntries(Object.entries(props).map(([k, v]) => [k, plainNode(v)]));
        out.required = Object.keys(props);
        out.additionalProperties = false;
    }
    return out;
}

/** Array items: not nullable themselves. */
function itemNode(node: JsonNode): JsonNode {
    const out: JsonNode = {};
    for (const key of ['type', 'enum', 'description']) if (node[key] !== undefined) out[key] = node[key];
    return out;
}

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
    return {
        type: 'object',
        description: 'Settings of the module, as in the catalog; null = default (or not used by this module)',
        additionalProperties: false,
        required: Object.keys(properties),
        properties,
    };
}

/** JSON schema sent as structured output, with `params` typed from the catalog (every field required, null = default). */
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
                        required: ['module', 'params', 'as'],
                        properties: {
                            module: { type: 'string', description: 'Module id from the catalog' },
                            params: paramsJsonSchema(paramsSchemas),
                            as: {
                                type: ['string', 'null'],
                                description: 'Run name, only for a second run of the same module; else null',
                            },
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
