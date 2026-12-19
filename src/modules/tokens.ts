/** Size cap (estimated tokens) of the whole catalog description for the composer (FR-005); 2,400 for three modules (spec 008, research R10). */
export const CATALOG_TOKEN_CAP = 2400;

/**
 * Conservative token estimate of a value as JSON: ceil(characters / 3) (research R4).
 * JSON and English text usually run at 3.5-4 characters per token, so this overestimates.
 */
export function estimateTokens(value: unknown): number {
    const json = JSON.stringify(value);
    return json === undefined ? 0 : Math.ceil(json.length / 3);
}
