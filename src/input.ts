import { z } from 'zod';

/** Actor input, mirrors .actor/input_schema.json. */
export const ActorInputSchema = z
    .object({
        question: z.string().trim().optional(),
        searchTerms: z.array(z.string().trim().min(1)).optional(),
        location: z.string().trim().optional(),
        maxPlaces: z.number().int().min(10).max(1000).default(100),
        datasetId: z.string().trim().min(1).optional(),
    })
    .refine((i) => i.datasetId || (i.searchTerms?.length && i.location), {
        message: 'Provide either an existing dataset ID, or search terms and a location.',
    });

export type ActorInput = z.infer<typeof ActorInputSchema>;

export function parseInput(raw: unknown): ActorInput {
    return ActorInputSchema.parse(raw ?? {});
}
