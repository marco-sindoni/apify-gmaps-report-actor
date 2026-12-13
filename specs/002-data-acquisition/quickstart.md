# Quickstart – verificare la 002

Prerequisiti: Node 22, `npm ci`.

```bash
npm run check                      # typecheck + lint + tutti i test
npx vitest run test/acquire test/input.test.ts
```

Esiti attesi (tutti con il finto gateway, senza rete):

| Scenario | Dove | Risultato atteso |
|---|---|---|
| Ricerca con 2 termini, limite 100 | `test/acquire/search.test.ts` | scraper chiamato una volta, `language: "en"`, 50 per termine, ≤ 100 righe; origine completa |
| Scraper che restituisce più righe del limite | `test/acquire/search.test.ts` | righe troncate al limite |
| Scraper `FAILED`, `TIMED-OUT`, `ABORTED`, avvio rifiutato | `test/acquire/search.test.ts` | `failed` con stato e ID |
| Ricerca senza risultati | `test/acquire/search.test.ts` | `no-results`, messaggio su termini e località |
| Tempo rimasto insufficiente | `test/acquire/search.test.ts` | `insufficient-time`, scraper non chiamato |
| Dataset con la fixture di Milano | `test/acquire/dataset.test.ts` | 100 righe, scraper non chiamato, origine con ID |
| Dataset e termini insieme | `test/acquire/dataset.test.ts` | vale il dataset, `ignoredSearch` vero |
| Dataset inesistente / vuoto | `test/acquire/dataset.test.ts` | `dataset-not-found` / `dataset-empty` |
| Dataset grande | `test/acquire/dataset.test.ts` | letto al massimo `min(2 × maxPlaces, 2000)` |
| Input incompleti, termini sporchi | `test/input.test.ts` | messaggi leggibili; termini ripuliti |
| Fixture di New York dallo scraper finto fino alla 001 | `test/acquire/pipeline.test.ts` | righe accettate da `validateAndNormalize` |
| Scelta della modalità | `test/acquire/request.test.ts` | dataset, ricerca, entrambi (vale il dataset) |
| Origine dei dati | `test/acquire/provenance.test.ts` | campi completi; termini e lingua ricavati dalle righe di New York |
| Nessun addebito | `test/acquire/no-charge.test.ts` | nessuna chiamata di addebito in `src/acquire/`; gateway senza metodi di addebito |

## Prova reale (SC-004, manuale, a pagamento)

Serve un token Apify. Costo atteso: 100 posti dello scraper, meno di 1 $ sul piano Free.

```bash
apify login
apify run --input '{"searchTerms":["gym"],"location":"Bergamo, Italy","maxPlaces":100}'
```

Controlli: la run termina in meno di 10 minuti; il log riporta l'origine dei dati e l'esito della 001 (accettato); nella console la run dello scraper risulta figlia della nostra e addebitata all'account che ha lanciato l'actor (research R3). Nessun evento a pagamento del nostro actor.
