# Data Model: Output e pipeline completa

Tipi nuovi in `src/output/`; aggiunte compatibili in `src/data/` e `src/modules/`. Tutti gli schemi in Zod.

## Aggiunte alle entità esistenti

- **Place** (spec 001): `address: string | null` (da `address` della riga), `mapsUrl: string | null` (da `url`, solo se http/https). Testi estratti: vanno solo in `places.json`, mai all'LLM né nel riepilogo.
- **TableDeclaration** (spec 003): `summaryColumns?: string[]` (colonne copiate in `topRows`, sottoinsieme di `columns`); `placeKey?: string` (colonna che contiene l'id dell'attività: la tabella ha una riga per attività e finisce in `places.json`). `leads.all`: `summaryColumns = [rank, name, category, score, gaps, contact, rating, reviewsCount]`, `placeKey = id`.
- **PipelineOutcome**: lo stato `rendered` diventa `delivered` con `{ summary, charged, outputs }`; si aggiunge il motivo di fallimento `spending-limit` (fase 1b).

## SpendingCap

Esito della fase 1b, funzione pura di prezzi, limite, già addebitato e `maxPlaces`.

| Campo | Tipo | Note |
|---|---|---|
| `kind` | `'none' \| 'reduced' \| 'insufficient'` | `none`: nessun limite o run non pay-per-event |
| `requested` | int | `maxPlaces` dell'input |
| `applied` | int | `maxPlaces` usato (= `requested` se `none`) |
| `limitUsd` | number? | limite della run |
| `requiredUsd` | number? | solo `insufficient`: `p_r + 10 · p_a` |

## ChargePlan

| Campo | Tipo | Note |
|---|---|---|
| `report` | 0 \| 1 | 1 per ogni report consegnato |
| `placeAnalyzed` | int ≥ 0 | attività analizzate; 0 se nessun modulo ha girato (FR-013) |
| `alreadyCharged` | `Record<event, int>` | dal conteggio dell'SDK (riavvio) |
| `toCharge` | `Record<event, int>` | piano − già addebitato, mai < 0 |

Esito dell'addebito (`ChargeOutcome`): per evento richiesti, addebitati, errore eventuale.

## RunSummary (riepilogo, versione 1)

Unico elemento del dataset. Inglese, solo dati, < 20 KB.

| Campo | Tipo | Note |
|---|---|---|
| `formatVersion` | `1` | |
| `query` | string \| null | domanda dell'utente (testo dell'utente, troncato a 500) |
| `language` | string | lingua del report |
| `source` | `{ kind: 'search', searchTerms, location } \| { kind: 'dataset', datasetId }` | |
| `placesAnalyzed` | int | |
| `places` | `{ rowsRead, invalid, permanentlyClosed, temporarilyClosed, duplicates, overLimit }` | da `QualityReport` |
| `limitReduced` | `{ requested, applied, reason: 'spending-limit' }` \| null | FR-012 |
| `modules` | `{ runId, module, params }[]` | run eseguite |
| `layout` | `'llm' \| 'llm-corrected' \| 'fallback' \| 'none' \| 'render-fallback'` | |
| `keyFindings` | `{ runId, metric, label, value: number }[]` | metriche di testata |
| `topRows` | `{ runId, table, rows: object[] }[]` | ≤ 5 righe, solo `summaryColumns`, testi ≤ 120 caratteri, lacune come codici |
| `notes` | `{ code, message }[]` | messaggi fissi del codice, nessun testo dell'LLM |
| `reportUrl` | string | link pubblico (firmato se lo store è privato) |
| `detailsUrl` | string | idem per `places.json` |
| `generatedAt` | string ISO 8601 | |
| `retention` | string | frase fissa: i link valgono finché gli storage della run sono conservati |

## PlacesDetail (`places.json`, versione 1)

| Campo | Tipo | Note |
|---|---|---|
| `formatVersion` | `1` | |
| `generatedAt`, `source` | come nel riepilogo | |
| `counts` | come `places` del riepilogo, più `analyzed` | |
| `places` | `(Place & { results: Record<runId, object> })[]` | `results` dalle tabelle con `placeKey`; per `leads`: `rank`, `score`, `gaps` (codici), `possibleChain` |

Tetto 8 MB; oltre, via `serviceHours` e `attributes` con avviso nel log.

## RealRunOutcome (documento delle run reali)

Per ogni run: numero della domanda, fixture o ricerca, domanda, scelta attesa, moduli e impostazioni scelti, esito (atteso sì/no), origine dell'impaginazione, chiamate, token in ingresso e in uscita, costo LLM, costo di calcolo, costo dello scraper (solo ricerca), durata, memoria di picco, link al report. Totali e medie in fondo, con il verdetto su SC-005 della 004.

## Transizioni della run

```text
input ─▶ limite di spesa ─┬─ insufficient ─▶ FAILED (nessun evento)
                          └─▶ acquisizione ─▶ validazione ─▶ … ─▶ rendering
rendering ─▶ report.html ─▶ places.json ─▶ riepilogo ─▶ addebito ─▶ messaggio di stato ─▶ SUCCEEDED
qualsiasi errore prima dell'addebito ─▶ FAILED (nessun evento)
errore dell'addebito ─▶ SUCCEEDED con errore nel log
```
