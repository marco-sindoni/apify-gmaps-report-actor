# Contratto: scelta dei moduli in due passi

Sostituisce la parte "select" di `specs/004-llm-composition/contracts/compose.md`. Il resto della composizione (impaginazione, ripieghi dell'impaginazione) non cambia.

## Entrata e uscita di `planRuns`

Invariate: `PlanInput` → `PlanResult` (`store`, `runs`, `refusedRuns`, `language`, `origin`, `notes`). Senza domanda: moduli predefiniti, nessuna chiamata.

## Passo 1 (`step: 'select'`)

- **Messaggi**: sistema (regole della scelta, senza regole sulle impostazioni); utente con `{ catalog: compatto, categories }`; domanda come blocco non fidato (`questionMessage`).
- **Schema** `module_choice`: `runs[] { module: enum(id del catalogo), part: string }` (maxItems `MAX_RUNS`), `language: string`, `uncovered[] { part, reason }`; tutto obbligatorio, `additionalProperties: false`.
- **Tetti**: `SELECT_INPUT_CAP`, `SELECT_MAX_OUTPUT`; riduzione delle categorie come oggi.
- **Controllo** `checkChoice`: formato, `no-runs` (con `uncovered` vuoto), `too-many-runs`, `unknown-module`, `module-unavailable`. Al più una correzione. Dopo la correzione ancora errori → report predefinito con le note di oggi.

## Passo 2 (`step: 'params'`, una richiesta per esecuzione, in parallelo)

- **Messaggi**: sistema (regole delle impostazioni); utente con `{ module: descrizione completa, categories, others: [{ module, part }] }`; domanda come blocco non fidato con la parte da coprire.
- **Schema** `<module>_params`: oggetto delle impostazioni del modulo, nessuna obbligatoria, `additionalProperties: false`, non strict.
- **Tetti**: `PARAMS_INPUT_CAP`, `PARAMS_MAX_OUTPUT`; riduzione delle categorie come il passo 1.
- **Controllo** `checkRunParams`: solo chiavi del modulo, valori vuoti tolti, categorie esistenti (riscritte), `catalog.check`. Al più una correzione per esecuzione, con i soli suoi errori.
- **Riserva**: nessuna richiesta del passo 2 parte se `budget.remaining() <= LAYOUT_RESERVE`.

## Dopo il passo 2

1. Nomi automatici della seconda esecuzione dello stesso modulo (`explore2`).
2. Controllo dei numeri sull'insieme; al più una tornata di correzione (R6), accettata solo se i numeri mancanti calano.
3. Note: `question-not-covered` con `uncovered`, `run-params-invalid`, `run-params-default`, `category-not-found`, `question-number-unused`, tutte nella lingua del report.
4. Nessuna esecuzione valida → report predefinito con `selection-fallback`.

## Limiti dello schema (test)

Per lo schema del passo 1 e per lo schema di ogni modulo del catalogo: campi facoltativi (contando quelli annidati) ≤ 24, campi con `anyOf` o tipo a lista ≤ 16.

## Registrazione

Riga di log `LLM call` per ogni chiamata: `step`, `module` (passo 2), `attempt`, `model`, token, costo, durata, `outcome`, `primaryError` se ha risposto la riserva.
