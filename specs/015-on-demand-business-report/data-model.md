# Data Model: Report sull'andamento dell'actor a richiesta

Tutte le strutture sono interne allo script (nessuna persistenza). Nomi in inglese come nel codice.

## ReportArgs

| Campo | Tipo | Regole |
|---|---|---|
| from, to | `YYYY-MM` | `from` obbligatorio (default: mese corrente), `to` ≥ `from`, default `from` |
| insightsFile | path? | export JSON di Insights |
| telemetryFile | path? | record al posto della lettura online (come `--file` della 013) |
| excludeDays | `YYYY-MM-DD[]` | singoli giorni o intervalli `a..b`, dentro il periodo |
| outDir | path | default `out/business-report/<from>_<to>/` |

## ActorSnapshot (da `GET /v2/acts/{id}`, validato con Zod)

`stats`: totalUsers, totalUsers7Days, totalUsers30Days, totalUsers90Days, totalRuns, lastRunStartedAt?, actorReviewCount, actorReviewRating, bookmarkCount, publicActorRunStats30Days? { SUCCEEDED, FAILED, ABORTED, TIMED-OUT, TOTAL }.
`pricing`: dalla voce attiva di `pricingInfos` (PAY_PER_EVENT): eventi → { titolo, prezzi per fascia }, `apifyMarginPercentage`. Campi sconosciuti ignorati.

## AccountUsage (da `usage/monthly` e `limits`)

ciclo { startAt, endAt }, totalUsd (dopo sconto), servizi principali (nome → usd), maxMonthlyUsageUsd.

## ReportData (risultato di `buildReportData`)

| Sezione | Contenuto | Fonte |
|---|---|---|
| headline | utenti 30 giorni, run dei clienti, quota riuscite, ricavo stimato (min–max) o esatto, variazioni rispetto al periodo precedente o `null` | Store, telemetria, export |
| store | ActorSnapshot.stats | Store |
| runs | totale clienti, run operatore escluse, run nei giorni esclusi, esiti, motivi (fase/codice), run per giorno, moduli, lingue, impaginazione, attività medie | telemetria |
| revenue | `RevenueEstimate` e, se c'è, `InsightsFigures` | telemetria + prezzi, export |
| costs | costo LLM medio e massimo per run dei clienti, consumi dell'account e limite | telemetria, consumi |
| questions | ultime 200 domande (data, esito, moduli, domanda, parti non coperte) e totale | telemetria |
| meta | periodo, generato alle, fonti, note (export ignorato, dati mancanti, prezzi attuali) | — |

## RevenueEstimate

eventi { nome → conteggio }, grossMinUsd, grossMaxUsd, operatorShare (1 − margine), netMinUsd, netMaxUsd, tierMin, tierMax. Arrotondamento solo nella presentazione.

## InsightsFigures

Campi definiti dal file di esempio (R4): almeno ricavi, costi della piattaforma, profitto del periodo; utenti paganti e gratuiti se presenti. `periodMatches: boolean`.

## Regole

- Run del cliente = record con `operatorRun: false`, fuori dai giorni esclusi.
- Quota riuscite = `delivered` / run dei clienti; con zero run vale "—", mai divisione per zero.
- Il periodo precedente ha la stessa durata in mesi ed è subito prima; se non ha record, nessuna variazione.
