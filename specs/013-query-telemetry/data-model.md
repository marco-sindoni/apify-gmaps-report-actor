# Modello dei dati: telemetria (spec 013)

## TelemetryRecord (formatVersion 1)

Un elemento per run nel dataset `gmaps-report-telemetry-AAAA-MM`. Campi in inglese (output letto da macchine). Schema Zod `TelemetryRecordSchema` stretto (niente campi in più), controllato prima della scrittura; dimensione massima 16 KB (oltre: `modules[].params` e `llm.calls` vengono tagliati e `truncated: true`).

| Campo | Tipo | Note |
|---|---|---|
| `formatVersion` | `1` | |
| `actorVersion` | string | `ACTOR_BUILD_NUMBER`, o `local` |
| `finishedAt` | ISO string | fine del processo, UTC |
| `durationMs` | int | dall'avvio alla scrittura |
| `timingsMs` | object | tempi per fase (`StageTimings` di oggi) |
| `outcome` | `delivered` \| `rejected` \| `failed` | vedi tabella sotto |
| `stage` | `input` \| `spending-limit` \| `acquire` \| `validate` \| `compose` \| `render` \| `deliver` \| `done` | ultima fase raggiunta |
| `code` | string \| null | codice del motivo; `null` se `delivered` |
| `errorName` | string \| null | solo per `unexpected-error`: nome della classe (`TypeError`), mai il messaggio |
| `operatorRun` | boolean | R5 |
| `question` | string \| null | oscurata (R8), ≤ 500 caratteri |
| `language` | string \| null | lingua del report |
| `source` | object \| null | `{ mode: 'search', searchTerms: string[], location: string }` oscurati, o `{ mode: 'dataset' }` senza ID |
| `places` | object \| null | `requested`, `analyzed`, `rowsRead`, `invalid`, `permanentlyClosed`, `temporarilyClosed`, `duplicates`, `overLimit` |
| `limitReduced` | object \| null | `{ requested, applied }` |
| `modules` | array | `{ module, source: 'llm' \| 'default', params }`, stringhe di `params` oscurate |
| `refusedModules` | array | `{ module, code }` |
| `uncoveredParts` | string[] | parti citate della domanda, oscurate; niente motivi dell'LLM |
| `selection` | string \| null | `SelectionOrigin` |
| `layout` | string \| null | `llm`, `llm-corrected`, `fallback`, `render-fallback`, `none` |
| `layoutRejections` | array | `{ attempt: 1 \| 2, codes: LayoutErrorCode[] }` |
| `notes` | string[] | codici delle note del report |
| `llm` | object | `calls: { step, module?, attempt, model, inputTokens, outputTokens, cost, costEstimated, durationMs, outcome, errorKind?, finishReason? }[]`, `totalCost`, `totalInputTokens`, `totalOutputTokens` |
| `charged` | object | `{ [event]: count }` addebitati in questa run |
| `basemap` | string \| null | `tiles`, `neutral`… |
| `reportBytes` | int \| null | |
| `truncated` | boolean | |

Mai presenti (FR-004, verificato da un test che scansiona il JSON): ID di run, utente, account, dataset, store; link a report o dettaglio; nomi, indirizzi, telefoni, recensioni delle attività; testi generati dall'LLM (`details`, motivi delle parti non coperte, `primaryError`); messaggi di errore; token.

### Esito e codice

| Fine della run | `outcome` | `stage` | `code` |
|---|---|---|---|
| Report consegnato | `delivered` | `done` | `null` |
| Input non valido | `rejected` | `input` | `input-invalid` |
| Limite di spesa troppo basso | `rejected` | `spending-limit` | `spending-limit` |
| Nessun risultato, dataset non trovato o vuoto | `rejected` | `acquire` | `no-results`, `dataset-not-found`, `dataset-empty` |
| Scraper non partito, fallito, tempo insufficiente | `failed` | `acquire` | `scraper-start-failed`, `scraper-failed`, `insufficient-time` |
| Dati respinti dalla validazione | `rejected` | `validate` | il `RejectReason` della 001 |
| Salvataggio degli output fallito | `failed` | `deliver` | `deliver-failed` |
| Eccezione non prevista | `failed` | fase in corso | `unexpected-error` |

## RunTrace

Oggetto mutabile creato in `main.ts`, passato in `ActorDeps.trace` (facoltativo: assente nei test che non lo usano). Le fasi chiamano `trace.enter(stage)` e salvano quello che hanno: `input`, `cap`, `provenance`, `quality`, `composition`, `report`, `charged`, `timings`, `failure: { code }`. `buildTelemetryRecord(trace, env, now)` è una funzione pura.

## TelemetryConfig

Letta da `process.env` come la mappa (`readMapConfig`):

| Variabile | Obbligatoria | Default |
|---|---|---|
| `REPORT_TELEMETRY` | sì, `on` per accendere | spenta |
| `REPORT_TELEMETRY_TOKEN` | sì (segreta) | |
| `REPORT_TELEMETRY_DATASET_PREFIX` | no | `gmaps-report-telemetry` |
| `REPORT_TELEMETRY_OPERATOR_USER_ID` | no | nessuna run marcata come dell'operatore |

Accesa ma senza token: spenta con un avviso nel log (come la mappa).

## Dataset di telemetria

`<prefix>-AAAA-MM`, creato dal token di telemetria alla prima run del mese. Cancellato dalla pulizia mensile quando `AAAA-MM ≤ mese corrente − 6`.

## Riepilogo di telemetria (script)

`out/telemetry/<da>_<a>/records.json` (tutti i record del periodo, quelli dell'operatore compresi e marcati) e `out/telemetry/<da>_<a>/riepilogo.md` (in italiano, senza le run dell'operatore): run per giorno, esiti e codici più frequenti, moduli più scelti, quota di impaginazioni `llm`/`llm-corrected`/`fallback`, lingue, attività medie, costo LLM medio e massimo, eventi addebitati, elenco delle domande con le parti non coperte.
