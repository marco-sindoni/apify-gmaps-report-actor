# Contratto: riparazione e ripiego parziale dell'impaginazione (spec 012)

## `repairLayout(program, errors, context) → RepairResult`

- `context`: `{ store, catalog, language, placeholders }` dove `placeholders` sono quelli offerti all'LLM (`describeKeys`).
- Ripara solo gli errori dell'elenco in research R6; non tocca istruzioni senza errori.
- Numero → segnaposto solo con **una** corrispondenza esatta (valore grezzo o testo formattato come nel renderer, nella lingua del report). Zero o più corrispondenze: nessuna sostituzione.
- Titoli ed etichette standard solo se la lingua del report ha i testi standard (oggi `it` ed `en`).
- Non aggiunge testo preso dai dati, non inventa numeri, non chiama l'LLM.
- Deterministica: stesso input, stessa uscita.

## `salvageLayout(program, errors, context) → SalvageResult | undefined`

- `undefined` se: un errore non ha `statementId`; un errore riguarda `root`; c'è `truncated`, `missing-root` o `too-large`; servirebbe togliere più di `MAX_DROPPED_STATEMENTS` istruzioni.
- Toglie le istruzioni con errori e i loro riferimenti; aggiunge la sezione standard di ogni run rimasta senza viste dei suoi dati, con identificatori `fb…`.

## Ordine nel compositore (`composeLayout`)

```text
risposta 1 → validate ─ok→ llm
             └─ko→ repair → validate ─ok→ llm-repaired
                            └─ko→ correzione (programma riparato + errori rimasti + suggerimenti)
risposta 2 → validate ─ok→ llm-corrected
             └─ko→ repair → validate ─ok→ llm-corrected-repaired
                            └─ko→ salvage → validate ─ok→ llm-partial
                                            └─ko→ fallback (nota layout-fallback)
```

Ripieghi invariati: LLM non disponibile o input troppo grande → `fallback` con le note di oggi.

## Messaggio di correzione

Elenco degli errori come oggi (messaggi del validatore, senza testo della risposta), più un suggerimento fisso per ogni codice o tipo di espressione presente, con un esempio sbagliato e uno giusto senza dati reali.

## Diagnostica

- `REPORT_LAYOUT_DIAGNOSTICS=on` (variabile d'ambiente della versione dell'actor): salva `LAYOUT_REJECTED`; spenta per impostazione; con l'opzione accesa il log scrive un avviso.
- `scripts/real-runs.ts --layout-diagnostics --confirm-paid-run [n…]`: imposta la variabile, esegue, scarica il corpus in `test/fixtures/layout-rejected/`, toglie la variabile.
