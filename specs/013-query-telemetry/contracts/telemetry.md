# Contratto: telemetria (spec 013)

## Modulo `src/telemetry/`

```ts
// config.ts
export const TELEMETRY_ENV = { switch: 'REPORT_TELEMETRY', token: 'REPORT_TELEMETRY_TOKEN',
  prefix: 'REPORT_TELEMETRY_DATASET_PREFIX', operator: 'REPORT_TELEMETRY_OPERATOR_USER_ID' } as const;
export interface TelemetryConfig { token: string; prefix: string; operatorUserId?: string }
export function readTelemetryConfig(env: NodeJS.ProcessEnv): { config?: TelemetryConfig; problems: string[] };

// redact.ts
export function redact(text: string, max?: number): string;           // R8, pura
export function redactDeep(value: unknown): unknown;                    // stringhe dentro params

// trace.ts
export type TraceStage = 'input' | 'spending-limit' | 'acquire' | 'validate' | 'compose' | 'render' | 'deliver' | 'done';
export interface RunTrace { /* campi in data-model.md */ enter(stage: TraceStage): void; fail(code: string): void }
export function createRunTrace(startedAt: number): RunTrace;

// record.ts
export const TelemetryRecordSchema: z.ZodType<TelemetryRecord>;        // strictObject, formatVersion 1
export function buildTelemetryRecord(trace: RunTrace, ctx: {
  env: NodeJS.ProcessEnv; operatorUserId?: string; now: Date; error?: unknown }): TelemetryRecord;
export function datasetName(prefix: string, at: Date): string;          // `${prefix}-AAAA-MM`, UTC

// sink.ts
export interface TelemetrySink { write(record: TelemetryRecord): Promise<void> }
export function createApifyTelemetrySink(config: TelemetryConfig): TelemetrySink; // R6: 1 retry, 5 s max
export async function sendTelemetry(sink: TelemetrySink | undefined, record: () => TelemetryRecord,
  logger: PipelineLogger, timeoutMs?: number): Promise<void>;           // mai lancia, al più un warning
```

## Pipeline

- `ActorDeps.trace?: RunTrace`. `runPipeline` e `runActor` chiamano `trace?.enter(...)` all'inizio di ogni fase e salvano input, limite, provenienza, qualità, composizione, report, addebiti e tempi.
- `PipelineOutcome` e `ActorOutcome` falliti prendono `code: string` (tabella in data-model.md). I messaggi all'utente non cambiano.
- `Composition` prende `uncoveredParts: string[]` (solo `part`) e `layoutRejections: { attempt: 1 | 2; codes: LayoutErrorCode[] }[]`. Nessun altro cambio in `compose/`.

## `main.ts`

```ts
const trace = createRunTrace(Date.now());
let error: unknown;
try { ... runActor(input, { ...deps, trace }) ... } catch (err) { error = err; await Actor.fail(...) }
finally { await sendTelemetry(sink, () => buildTelemetryRecord(trace, { env: process.env, ..., now: new Date(), error }), log) }
await Actor.exit();
```

La telemetria parte dopo l'addebito e dopo `Actor.fail`, così non può cambiare né l'uno né l'altro. Senza configurazione `sink` è `undefined` e non succede niente.

## Actor di pulizia `actors/telemetry-cleanup/`

- Privato, `actor.json` con nome `gmaps-report-telemetry-cleanup`, input vuoto o `{ prefix?, keepMonths? }` (default `gmaps-report-telemetry`, 6), Node 22, solo `apify`.
- `selectExpired(names: string[], prefix: string, now: Date, keepMonths: number): string[]` pura, testata dal progetto principale.
- `expiredCandidates(prefix, now, keepMonths, span = 30)`: nomi dei mesi da M−keepMonths indietro per 30 mesi. Con il token di telemetria (variabile segreta `REPORT_TELEMETRY_TOKEN` anche su questo actor) apre ciascun nome e lo cancella se esiste; scrive nel log i nomi cancellati; fallisce (run rossa) se una cancellazione fallisce. Niente elenco dell'account e niente permessi pieni.
- Pianificazione Apify: `0 3 1 * *`, Europe/Rome.

## Script `scripts/telemetry-report.ts`

```
npx tsx scripts/telemetry-report.ts --from 2027-01 [--to 2027-03] [--file records.json] [--delete-expired]
```

- Senza `--file` legge i dataset `<prefix>-AAAA-MM` del periodo con `APIFY_TOKEN` (letture: 0,0004 $ ogni 1.000) e serve `NODE_USE_ENV_PROXY=1` nel cloud. Con `--file` non usa la rete.
- Scrive `out/telemetry/<da>_<a>/records.json` e `riepilogo.md`.
- `--delete-expired` fa la stessa pulizia dell'actor (scorta manuale), chiedendo conferma con l'elenco.
- Le domande sono testo non fidato: nel riepilogo sono in blocchi di codice, non interpretate.

## README e schema di input

- README: sezione `## Privacy` (inglese) con: cosa si registra (domanda senza email, telefoni e link completi; ricerca e località; moduli, esiti, tempi, costi), cosa no (nessun ID di account o di run, nessun dato delle attività, nessun report), perché (migliorare il servizio), quanto (6 mesi, poi cancellazione automatica), dove (account Apify dello sviluppatore), niente vendita né condivisione.
- `.actor/input_schema.json` e `src/input.ts`, campo `question`: in fondo alla descrizione "Questions are logged anonymously to improve the service (see Privacy in the README)."
