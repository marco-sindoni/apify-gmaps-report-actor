import { RawPlaceSchema } from './raw-schema.js';
import { detectDatasetLanguage } from './language.js';
import { normalizeRows } from './normalize.js';
import { computeModules, computeProfile } from './profile.js';
import { checkSample } from './sample-check.js';
import { THRESHOLDS } from './thresholds.js';
import type { ValidationResult } from './types.js';

export interface ValidateOptions {
    /** Max places to keep after exclusions (input `maxPlaces`). Default: no limit. */
    maxPlaces?: number;
}

/**
 * Validates scraper rows and normalizes them into places (spec 001).
 * Pure and synchronous: no network, no Apify, no LLM, no charging. Never throws on bad data.
 */
export function validateAndNormalize(rows: readonly unknown[], options: ValidateOptions = {}): ValidationResult {
    const sample = checkSample(rows);
    if (!sample.ok) return sample.rejection;

    const sampleRows = rows
        .slice(0, THRESHOLDS.sampleSize)
        .map((row) => RawPlaceSchema.safeParse(row))
        .filter((r) => r.success)
        .map((r) => r.data);
    const language = detectDatasetLanguage(sampleRows);

    const normalized = normalizeRows(rows, {
        language,
        ...(options.maxPlaces === undefined ? {} : { maxPlaces: options.maxPlaces }),
    });
    const { excluded, rowsInvalid } = normalized;
    // Counted before the maxPlaces limit: the limit is the user's choice, not a data problem.
    const remaining = normalized.places.length + normalized.truncatedByLimit;
    if (remaining < THRESHOLDS.minPlaces) {
        return {
            status: 'rejected',
            reason: 'too-few-places',
            message:
                `Only ${remaining} open places remain after excluding ${excluded.permanentlyClosed} permanently closed, ` +
                `${excluded.temporarilyClosed} temporarily closed, ${excluded.duplicates} duplicates and ` +
                `${rowsInvalid} invalid rows; at least ${THRESHOLDS.minPlaces} are required for a report.`,
            details: { places: remaining, minPlaces: THRESHOLDS.minPlaces, ...excluded, invalid: rowsInvalid },
        };
    }

    const profile = computeProfile(normalized.places, language);
    return {
        status: 'accepted',
        places: normalized.places,
        quality: {
            rowsRead: normalized.rowsRead,
            rowsValid: normalized.rowsValid,
            rowsInvalid,
            excluded,
            truncatedByLimit: normalized.truncatedByLimit,
            profile,
            modules: computeModules(profile),
            hoursWarnings: { placesWithUnknownDays: 0, placesWithRepeatedDays: 0, unknownSamples: [] },
        },
    };
}

export { THRESHOLDS } from './thresholds.js';
export type * from './types.js';
export { parseDayHours } from './hours/parse-day.js';
export { parseWeekHours, parseWeekHoursDetailed } from './hours/parse-week.js';
