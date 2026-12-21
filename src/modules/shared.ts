import { z } from 'zod';
import type { Place } from '../data/types.js';

/** Category filter shared by the modules (leads, density): same schema, so structured output gets one. */
export const CategoriesParamSchema = z
    .array(z.string().trim().min(1).max(80))
    .max(40)
    .default([])
    .describe('Only places with one of these categories or a more specific one; empty = all');

/** Description of `topK`, identical in every module so the structured output schema has a single entry. */
export const TOP_K_DESCRIPTION = 'Rows in the selection for the composer';

/** Lower-cased set of the wanted categories. */
export const categorySet = (categories: readonly string[]): ReadonlySet<string> =>
    new Set(categories.map((c) => c.toLowerCase()));

/** Last words of English categories that name something else ("Restaurant supply store" is not a restaurant). */
const OTHER_BUSINESS =
    /\b(store|shop|supplier|supply|service|services|wholesaler|school|equipment|consultant|association|agency|company|manufacturer|contractor)$/;

/**
 * True when `category` is `wanted` or one of its more specific kinds: the generic word ends the name in English
 * ("Restaurant" → "Korean restaurant") and starts it in Italian ("Ristorante" → "Ristorante italiano"). Google often
 * gives a place only the specific category, so an exact match would leave most restaurants out of "Restaurant".
 */
function isKindOf(category: string, wanted: string): boolean {
    if (category === wanted || category.endsWith(` ${wanted}`)) return true;
    return category.startsWith(`${wanted} `) && !OTHER_BUSINESS.test(category);
}

/** True when the place has one of the wanted categories (primary or additional) or a kind of it; empty matches all. */
export function matchesCategories(p: Place, wanted: ReadonlySet<string>): boolean {
    if (wanted.size === 0) return true;
    return [p.category, ...p.categories].some((c) => {
        const category = c.trim().toLowerCase();
        return [...wanted].some((w) => isKindOf(category, w));
    });
}
