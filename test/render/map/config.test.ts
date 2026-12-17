import { describe, expect, it } from 'vitest';
import { DEFAULT_DAILY_CREDITS, readMapConfig } from '../../../src/render/map/config.js';

const ALL = {
    REPORT_MAP_TILES: 'on',
    GEOAPIFY_API_KEY: 'key',
    REPORT_MAP_USAGE_TOKEN: 'token',
    REPORT_MAP_DAILY_CREDITS: '1000',
};

describe('readMapConfig', () => {
    it('is off by default', () => {
        const { config, problems } = readMapConfig({});
        expect(config).toEqual({ requested: false, enabled: false, dailyCredits: DEFAULT_DAILY_CREDITS });
        expect(problems).toEqual([]);
        expect(DEFAULT_DAILY_CREDITS).toBe(2500);
    });

    it('stays off when the switch is off, even with the keys', () => {
        const { config } = readMapConfig({ ...ALL, REPORT_MAP_TILES: 'off' });
        expect(config.enabled).toBe(false);
        expect(config.requested).toBe(false);
    });

    it('is on only with every variable valid', () => {
        const { config, problems } = readMapConfig(ALL);
        expect(config).toEqual({
            requested: true,
            enabled: true,
            apiKey: 'key',
            usageToken: 'token',
            dailyCredits: 1000,
        });
        expect(problems).toEqual([]);
        expect(readMapConfig({ ...ALL, REPORT_MAP_TILES: ' ON ' }).config.enabled).toBe(true);
    });

    it.each([
        ['GEOAPIFY_API_KEY', 'GEOAPIFY_API_KEY is missing'],
        ['REPORT_MAP_USAGE_TOKEN', 'REPORT_MAP_USAGE_TOKEN is missing'],
    ])('without %s the switch is requested but not enabled', (name, problem) => {
        const { config, problems } = readMapConfig({ ...ALL, [name]: '' });
        expect(config.requested).toBe(true);
        expect(config.enabled).toBe(false);
        expect(problems).toContain(problem);
    });

    it('uses the default cap when the variable is absent', () => {
        const rest: Record<string, string | undefined> = { ...ALL, REPORT_MAP_DAILY_CREDITS: undefined };
        expect(readMapConfig(rest).config.dailyCredits).toBe(2500);
    });

    it.each(['abc', '-5', '12.5'])('rejects the cap %s and stays off', (value) => {
        const { config, problems } = readMapConfig({ ...ALL, REPORT_MAP_DAILY_CREDITS: value });
        expect(config.enabled).toBe(false);
        expect(problems).toContain('REPORT_MAP_DAILY_CREDITS must be a whole number');
    });

    it('reports an unknown switch value', () => {
        const { config, problems } = readMapConfig({ ...ALL, REPORT_MAP_TILES: 'yes' });
        expect(config.enabled).toBe(false);
        expect(problems).toContain('REPORT_MAP_TILES must be "on" or "off"');
    });

    it('never puts secrets in the problems', () => {
        const { problems } = readMapConfig({ REPORT_MAP_TILES: 'on', GEOAPIFY_API_KEY: 'secret-key-123' });
        expect(problems.join(' ')).not.toContain('secret-key-123');
    });
});
