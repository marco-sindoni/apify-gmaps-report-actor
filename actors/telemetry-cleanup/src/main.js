import { Actor, log } from 'apify';
import { selectExpired } from './select.js';

/**
 * Monthly cleanup of the telemetry datasets (spec 013 FR-011): started by an Apify schedule on the operator's
 * account, so the run token is the owner's and can list and delete the datasets the scoped token created.
 */
await Actor.init();

const input = (await Actor.getInput()) ?? {};
const prefix = typeof input.prefix === 'string' && input.prefix ? input.prefix : 'gmaps-report-telemetry';
const keepMonths = Number.isInteger(input.keepMonths) && input.keepMonths > 0 ? input.keepMonths : 6;

const client = Actor.newClient();
const names = [];
for (let offset = 0; ; offset += 1000) {
    const page = await client.datasets().list({ unnamed: false, offset, limit: 1000 });
    for (const item of page.items) if (item.name) names.push(item.name);
    if (page.items.length < 1000) break;
}

const expired = selectExpired(names, prefix, new Date(), keepMonths);
log.info(`Telemetry datasets: ${names.filter((n) => n.startsWith(`${prefix}-`)).length}, expired: ${expired.length}`, {
    expired,
});

const failures = [];
for (const name of expired) {
    try {
        await client.dataset(`~${name}`).delete();
        log.info(`Deleted ${name}`);
    } catch (err) {
        failures.push(name);
        log.error(`Could not delete ${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
}

if (failures.length > 0) await Actor.fail(`Could not delete ${failures.length} expired telemetry dataset(s).`);
await Actor.exit(`Deleted ${expired.length} expired telemetry dataset(s).`);
