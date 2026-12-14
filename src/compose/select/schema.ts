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

/** JSON schema sent as structured output (not strict: `params` is a free object checked by the catalog). */
export const SELECTION_JSON_SCHEMA = {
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
                        params: { type: 'object', description: 'Settings of the module, as in the catalog' },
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
