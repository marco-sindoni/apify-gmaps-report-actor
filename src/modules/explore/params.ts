import { z } from 'zod';
import { CategoriesParamSchema, TOP_K_DESCRIPTION } from '../shared.js';
import { EXPLORE } from './config.js';

/** Fields of `has` / `lacks` (data-model.md ExploreParams). */
export const PRESENCE_FIELDS = ['website', 'phone', 'hours', 'claimed'] as const;
export type PresenceField = (typeof PRESENCE_FIELDS)[number];

export const GROUP_BY = [
    'category',
    'postalCode',
    'neighborhood',
    'ratingBand',
    'reviewsBand',
    'website',
    'phone',
    'claimed',
    'none',
] as const;
export type GroupBy = (typeof GROUP_BY)[number];

/** Sort keys of a grouped run (group indicators) and of a list of places. */
export const GROUP_SORTS = [
    'count',
    'avgRating',
    'totalReviews',
    'medianReviews',
    'websiteShare',
    'claimedShare',
    'name',
] as const;
export const LIST_SORTS = ['rating', 'reviews', 'name'] as const;
export type GroupSort = (typeof GROUP_SORTS)[number];
export type ListSort = (typeof LIST_SORTS)[number];
const SORTS = [...new Set([...GROUP_SORTS, ...LIST_SORTS])] as [string, ...string[]];

const unique = <T>(list: readonly T[]) => new Set(list).size === list.length;
// Lists are optional rather than defaulted to [], which keeps the catalog description short (research R10).
const presence = z.array(z.enum(PRESENCE_FIELDS)).refine(unique, { message: 'values must not repeat' }).optional();
const texts = (max: number) => z.array(z.string().trim().min(1).max(max)).max(10).optional();
const lower = (s: string) => s.trim().toLowerCase();

/** Settings of the explore module (data-model.md ExploreParams); `{}` gives places per primary category. */
/** Reminder in the refusals of a threshold pair: the composer mixed the two scales in the 009 real runs. */
const SCALES =
    'ratingAtLeast and ratingBelow are the star rating (1 to 5); reviewsAtLeast and reviewsBelow count reviews.';

/**
 * Grouping when the composer gives none: a list when it sorts by a place field (rating, reviews), else by
 * category. In the 009 real runs the composer left it out for "most reviewed first" and lost a filter
 * when correcting the refused choice.
 */
function groupByOf(p: { groupBy?: GroupBy | undefined; sortBy?: string | undefined }): GroupBy {
    if (p.groupBy !== undefined) return p.groupBy;
    return p.sortBy === 'rating' || p.sortBy === 'reviews' ? 'none' : 'category';
}

export const ExploreParamsSchema = z
    .strictObject({
        categories: CategoriesParamSchema,
        excludeCategories: z
            .array(z.string().trim().min(1).max(80))
            .max(10)
            .optional()
            .describe('Leave out these categories'),
        // atLeast is inclusive, below exclusive: the names say it, no description needed (research R2).
        ratingAtLeast: z.number().min(1).max(5).optional(),
        ratingBelow: z.number().min(1).max(5).optional().describe('Stars, e.g. rating below 4.5'),
        reviewsAtLeast: z.number().int().min(0).max(100_000).optional(),
        reviewsBelow: z.number().int().min(1).max(100_000).optional().describe('Review count'),
        has: presence.describe('Keep places having all'),
        lacks: presence.describe('Keep places lacking all'),
        postalCodes: texts(20).describe('Keep these postal codes'),
        neighborhoods: texts(80).describe('Keep these neighborhoods'),
        nameContains: z
            .string()
            .trim()
            .min(EXPLORE.NAME_MIN)
            .max(EXPLORE.NAME_MAX)
            .optional()
            .describe('Part of the name'),
        groupBy: z
            .enum(GROUP_BY)
            .optional()
            .describe('Field to group by; none = list. Default category, or none if sortBy is rating or reviews'),
        sortBy: z
            .enum(SORTS)
            .optional()
            .describe(`Lists: ${LIST_SORTS.join(', ')} only`),
        order: z.enum(['desc', 'asc']).default('desc'),
        minGroupSize: z.number().int().min(1).max(100).default(1).describe('Drop smaller groups'),
        topK: z.number().int().min(1).max(25).default(EXPLORE.DEFAULT_TOP_K).describe(TOP_K_DESCRIPTION),
    })
    .superRefine((given, ctx) => {
        const p = { ...given, groupBy: groupByOf(given) };
        const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
        if (p.ratingAtLeast !== undefined && p.ratingBelow !== undefined && p.ratingAtLeast >= p.ratingBelow) {
            issue('ratingBelow', `ratingAtLeast must be lower than ratingBelow. ${SCALES}`);
        }
        if (p.reviewsAtLeast !== undefined && p.reviewsBelow !== undefined && p.reviewsAtLeast >= p.reviewsBelow) {
            issue('reviewsBelow', `reviewsAtLeast must be lower than reviewsBelow. ${SCALES}`);
        }
        const has = p.has ?? [];
        const lacks = p.lacks ?? [];
        const both = has.filter((f) => lacks.includes(f));
        if (both.length > 0) issue('lacks', `${both.join(', ')} cannot be in both has and lacks`);
        const included = new Set(p.categories.map(lower));
        const clash = (p.excludeCategories ?? []).filter((c) => included.has(lower(c)));
        if (clash.length > 0) issue('excludeCategories', `${clash.join(', ')} cannot be both included and excluded`);
        if (p.sortBy !== undefined) {
            if (p.groupBy === 'none' && !(LIST_SORTS as readonly string[]).includes(p.sortBy)) {
                issue('sortBy', `sortBy "${p.sortBy}" needs a grouping; for a list use ${LIST_SORTS.join(', ')}`);
            }
            if (p.groupBy !== 'none' && !(GROUP_SORTS as readonly string[]).includes(p.sortBy)) {
                issue('sortBy', `sortBy "${p.sortBy}" is for a list; for groups use ${GROUP_SORTS.join(', ')}`);
            }
        }
        if (p.groupBy === 'none' && p.minGroupSize > 1) issue('minGroupSize', 'minGroupSize needs a grouping');
    })
    .transform((p) => ({ ...p, groupBy: groupByOf(p) }));
export type ExploreParams = z.infer<typeof ExploreParamsSchema>;

/** The sort key actually used: the given one or the default of the case. */
export const effectiveSort = (p: ExploreParams): GroupSort | ListSort =>
    (p.sortBy as GroupSort | ListSort | undefined) ?? (p.groupBy === 'none' ? 'reviews' : 'count');
