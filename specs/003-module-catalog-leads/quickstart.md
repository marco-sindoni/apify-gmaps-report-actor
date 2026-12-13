# Quickstart – verificare la 003

Prerequisiti: Node 22, `npm ci`.

```bash
npm run check
npx vitest run test/modules
```

Esiti attesi (tutti senza rete, sulle fixture reali passate da `validateAndNormalize`):

| Scenario | Dove | Risultato atteso |
|---|---|---|
| Lead di Milano | `test/modules/leads-fixtures.test.ts` | 40 lead, gli stessi di un calcolo indipendente con le regole di FR-010 (SC-001); Bosco Verticale prima di Farmacia Municipale 5 |
| Lead di New York | `test/modules/leads-fixtures.test.ts` | 24 lead; le sedi di Dunkin' marcate come `possibleChain` |
| Determinismo | `test/modules/leads-fixtures.test.ts` | due esecuzioni profondamente uguali |
| Ordine e SC-002 | `test/modules/leads-score.test.ts` | stesse lacune: ≥ 100 recensioni prima di < 10; tie-break recensioni, nome, id |
| Lacune singole | `test/modules/leads-gaps.test.ts` | una per regola, voto basso con 3 recensioni escluso, orari "unknown" non sono una lacuna |
| Lacuna non valutabile | `test/modules/leads-gaps.test.ts` | `unclaimed` con copertura 0: esclusa, nota `gap-not-evaluable` |
| Filtri (US3) | `test/modules/leads-params.test.ts` | Farmacia + noWebsite; minReviews 50 con conteggio degli esclusi; categoria inesistente con nota; topK 10 |
| Testi non fidati (US4) | `test/modules/leads-params.test.ts` | nome con istruzioni o markup in `{ untrusted }` |
| Catalogo | `test/modules/catalog.test.ts` | descrizione senza testi estratti e sotto 1.500; rifiuti `unknown-module`, `module-unavailable`, `invalid-params`, `duplicate-run-id` (SC-006); due esecuzioni con `as` |
| Chiavi | `test/modules/catalog.test.ts` | `leads.all`, `leads.metrics.leadCount` esistono, `leadz.all` no |
| Tetti e prestazioni | `test/modules/performance.test.ts` | 1.000 attività (fixture ripetute con id diversi): meno di 1 s e pacchetto sotto 2.000 con topK 25 (SC-004, SC-005) |
| Pipeline | `test/modules/pipeline.test.ts` | `runDefaultModules` sulla fixture di New York: esegue `leads`, riepilogo con `leadCount` 24; nessun addebito |

## Prova locale (facoltativa, gratuita)

Con un `INPUT.json` in modalità dataset su un dataset già raccolto, oppure con lo storage locale: `npm run start:dev`. Il log mostra `Modules run` con il numero di lead. Nessuna run a pagamento serve per questa specifica.
