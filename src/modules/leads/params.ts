import { z } from 'zod';

/** Gaps in a weak online presence (data-model.md GapCode). */
export const GAP_CODES = ['noWebsite', 'unclaimed', 'noPhone', 'noHours', 'lowRating'] as const;
export const GapCodeSchema = z.enum(GAP_CODES);
export type GapCode = z.infer<typeof GapCodeSchema>;

/** Settings of the leads module (data-model.md LeadsParams); `{}` gives the defaults. */
export const LeadsParamsSchema = z.strictObject({
    categories: z
        .array(z.string().trim().min(1).max(80))
        .max(10)
        .default([])
        .describe('Only places with one of these categories (primary or additional, case-insensitive); empty = all'),
    gaps: z
        .array(GapCodeSchema)
        .min(1)
        .refine((gaps) => new Set(gaps).size === gaps.length, { message: 'Gaps must not repeat' })
        .default([...GAP_CODES])
        .describe('Gaps that make a place a lead and count in the score'),
    minReviews: z.number().int().min(0).max(100_000).default(0).describe('Only places with at least this many reviews'),
    topK: z.number().int().min(1).max(25).default(10).describe('Leads in the selection for the composer'),
});
export type LeadsParams = z.infer<typeof LeadsParamsSchema>;
