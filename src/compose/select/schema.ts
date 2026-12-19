import { z } from 'zod';
import type { ModuleId } from '../../data/types.js';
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

/** Keeps the parts of a JSON schema node that structured output supports; drops defaults and length limits. */
function plainNode(node: JsonNode): JsonNode {
    const out: JsonNode = {};
    for (const key of ['type', 'enum', 'description', 'minimum', 'maximum', 'minItems', 'maxItems']) {
        if (node[key] !== undefined) out[key] = node[key];
    }
    if (node.items && typeof node.items === 'object') out.items = plainNode(node.items as JsonNode);
    if (node.properties && typeof node.properties === 'object') {
        // Object settings such as a range {atLeast, below} (spec 009): closed, nothing required.
        out.properties = Object.fromEntries(
            Object.entries(node.properties as Record<string, JsonNode>).map(([k, v]) => [k, plainNode(v)]),
        );
        out.additionalProperties = false;
    }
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
        description: 'Settings of the module, as in the catalog; omit a setting to use its default',
        additionalProperties: false,
        properties,
    };
}

/**
 * Note (009 real runs): the primary model's provider refuses this schema (24+ optional fields, then
 * "Schema is too complex" even within its stated limits), so the choice of modules is answered by the
 * fallback model; the refusal is logged as primaryError. A schema per module is the way to bring it back.
 */
/** JSON schema sent as structured output, with `params` typed from the catalog (not strict: none is required). */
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
                            as: { type: 'string', description: 'Run name, only for a second run of the same module' },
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

/**
 * Step 1 of the choice (spec 011): modules only, with the part of the question each run covers, the language
 * and the uncovered parts. Every field is required, so the schema has no optional field (provider limits, R1).
 */
export function moduleChoiceJsonSchema(moduleIds: readonly ModuleId[]) {
    return {
        name: 'module_choice',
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
                        required: ['module', 'part'],
                        properties: {
                            module: { type: 'string', enum: [...moduleIds], description: 'Module id from the catalog' },
                            part: { type: 'string', description: 'The part of the question this run answers' },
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

/** Step 2 of the choice (spec 011): the settings of one module only, none required. */
export function moduleParamsJsonSchema(moduleId: ModuleId, paramsSchema: z.ZodType) {
    return { name: `${moduleId}_params`, strict: false, schema: paramsJsonSchema([paramsSchema]) };
}
