/** Map background configuration from the actor environment (research R8, data-model.md MapConfig). */
import type { MapConfig } from '../types.js';

export const MAP_ENV = {
    switch: 'REPORT_MAP_TILES',
    apiKey: 'GEOAPIFY_API_KEY',
    dailyCredits: 'REPORT_MAP_DAILY_CREDITS',
    usageToken: 'REPORT_MAP_USAGE_TOKEN',
} as const;

export const DEFAULT_DAILY_CREDITS = 2500;

export interface MapConfigResult {
    config: MapConfig;
    /** Why the background is off, for the log (never secrets). */
    problems: string[];
}

/** Off unless every variable is present and valid (FR-023c). */
export function readMapConfig(env: Record<string, string | undefined>): MapConfigResult {
    const problems: string[] = [];
    const switchValue = (env[MAP_ENV.switch] ?? 'off').trim().toLowerCase();
    const wanted = switchValue === 'on';
    if (!['on', 'off', ''].includes(switchValue)) problems.push(`${MAP_ENV.switch} must be "on" or "off"`);

    const apiKey = env[MAP_ENV.apiKey]?.trim() || undefined;
    const usageToken = env[MAP_ENV.usageToken]?.trim() || undefined;
    const rawCredits = env[MAP_ENV.dailyCredits]?.trim();
    let dailyCredits = DEFAULT_DAILY_CREDITS;
    let creditsValid = true;
    if (rawCredits) {
        const n = Number(rawCredits);
        if (Number.isInteger(n) && n >= 0) dailyCredits = n;
        else {
            creditsValid = false;
            problems.push(`${MAP_ENV.dailyCredits} must be a whole number`);
        }
    }
    if (wanted && !apiKey) problems.push(`${MAP_ENV.apiKey} is missing`);
    if (wanted && !usageToken) problems.push(`${MAP_ENV.usageToken} is missing`);

    const enabled = wanted && !!apiKey && !!usageToken && creditsValid;
    return {
        config: {
            requested: wanted,
            enabled,
            dailyCredits,
            ...(apiKey ? { apiKey } : {}),
            ...(usageToken ? { usageToken } : {}),
        },
        problems,
    };
}
