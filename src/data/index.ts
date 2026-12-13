import { RawPlaceSchema } from './raw-schema.js';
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
    void options;
    const sample = checkSample(rows);
    if (!sample.ok) return sample.rejection;

    const seen = new Set<string>();
    let permanentlyClosed = 0;
    let temporarilyClosed = 0;
    let duplicates = 0;
    let invalid = 0;
    for (const row of rows) {
        const parsed = RawPlaceSchema.safeParse(row);
        if (!parsed.success) invalid++;
        else if (parsed.data.permanentlyClosed) permanentlyClosed++;
        else if (parsed.data.temporarilyClosed) temporarilyClosed++;
        else if (seen.has(parsed.data.placeId)) duplicates++;
        else seen.add(parsed.data.placeId);
    }
    const places = seen.size;
    if (places < THRESHOLDS.minPlaces) {
        return {
            status: 'rejected',
            reason: 'too-few-places',
            message:
                `Only ${places} open places remain after excluding ${permanentlyClosed} permanently closed, ` +
                `${temporarilyClosed} temporarily closed, ${duplicates} duplicates and ${invalid} invalid rows; ` +
                `at least ${THRESHOLDS.minPlaces} are required for a report.`,
            details: {
                places,
                minPlaces: THRESHOLDS.minPlaces,
                permanentlyClosed,
                temporarilyClosed,
                duplicates,
                invalid,
            },
        };
    }

    return {
        status: 'accepted',
        places: [],
        quality: {
            rowsRead: rows.length,
            rowsValid: rows.length - invalid,
            rowsInvalid: invalid,
            excluded: { permanentlyClosed, temporarilyClosed, duplicates },
            truncatedByLimit: 0,
            profile: { language: 'unsupported', placeCount: 0, coverage: {} as never },
            modules: {} as never,
            hoursWarnings: { placesWithUnknownDays: 0, placesWithRepeatedDays: 0, unknownSamples: [] },
        },
    };
}

export { THRESHOLDS } from './thresholds.js';
export type * from './types.js';
export { parseDayHours } from './hours/parse-day.js';
export { parseWeekHours, parseWeekHoursDetailed } from './hours/parse-week.js';
