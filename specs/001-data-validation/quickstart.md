# Quickstart – verificare la 001

Prerequisiti: Node 22, `npm ci`.

```bash
npm run check                      # typecheck + lint + tutti i test
npx vitest run test/data           # solo i test di questa specifica
```

Esiti attesi:

| Scenario | Dove | Risultato atteso |
|---|---|---|
| Fixture reale di Milano | `test/data/milano.test.ts` | accettata, 100 `Place`, 0 esclusi, sito 90%, orari 98%, nessun giorno `unknown` (SC-002, SC-003) |
| 106 formati di orario | `test/data/hours.test.ts` | tutti interpretati; casi limite (mezzanotte, oltre mezzanotte, 24 ore, chiuso, trattino tipografico, AM/PM) con griglia attesa |
| Dataset di altro tipo | `test/data/reject.test.ts` | respinto `not-google-maps`, messaggio con soglia |
| Dataset vuoto | `test/data/reject.test.ts` | respinto `empty` |
| Campione con 60% di righe valide | `test/data/reject.test.ts` | respinto `too-few-valid-rows`, messaggio con 60% e 80% |
| Meno di 5 attività aperte | `test/data/reject.test.ts` | respinto `too-few-places` |
| Chiuse e duplicati | `test/data/normalize.test.ts` | esclusi e conteggiati per motivo |
| Moduli non eseguibili | `test/data/modules.test.ts` | motivo con copertura e soglia |
| 1.000 attività | `test/data/performance.test.ts` | validazione e normalizzazione in meno di 5 s (SC-004) |

Prova manuale dei messaggi (SC-005): lo script `npx tsx scripts/validate-file.ts <file.json>` stampa l'esito e il riepilogo di qualità di un file esportato dallo scraper.
