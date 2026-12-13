# Modello dei dati – 004 Composizione del report con LLM

Tipi derivati da schemi Zod dove arrivano dall'esterno (risposte dell'LLM); nomi in inglese come nel codice. In ingresso: domanda facoltativa, `Place[]` e `QualityReport` della 001, `Catalog` della 003. Riferimenti alle decisioni: `research.md` (Rn).

## Ingressi

### Question

Stringa facoltativa dell'input (`ActorInput.question`), già ripulita dagli spazi, al massimo 500 caratteri (`.actor/input_schema.json` `maxLength` e Zod in `src/input.ts`). Una domanda vuota vale come assente.

### CategoryList (R5)

| Campo | Tipo | Note |
|---|---|---|
| `categories` | `{ name: UntrustedText, places: number }[]` | principali e aggiuntive, contate una volta per attività; ordine: `places` decrescente, poi nome |
| `total` | number | categorie distinte nel dataset |
| `partial` | boolean | `true` se `total` supera il limite usato (40, ridotto a 20 o 10 da R10) |

## Scelta dei moduli

### Selection (risposta del passo `select`, R4)

| Campo | Tipo | Regola |
|---|---|---|
| `runs` | `{ module: string, params: object, as?: string }[]` | da 0 a 4; ciascuna controllata con `catalog.check`; categorie dentro `CategoryList` (maiuscole indifferenti) |
| `language` | string | `^[a-z]{2}$` |
| `uncovered` | `{ part: string, reason: string }[]` | parti della domanda non coperte; ciascuna al massimo 300 caratteri |

`runs` vuoto con `uncovered` non vuoto ⇒ scelta predefinita e nota `question-not-covered`.

### PlannedRun

`{ module: ModuleId, params: unknown, as?: string, source: 'llm' | 'default' }`: la scelta accettata, con le categorie riscritte come compaiono nei dati.

## Impaginazione

### LayoutContext (cosa riceve il passo `layout`, FR-004)

| Campo | Contenuto |
|---|---|
| `question` | la domanda, o assente |
| `language` | lingua dei testi |
| `runs` | per ogni esecuzione riuscita: `runId`, `module`, `title`, `params` effettive, `ComposerPackage` della 003 (selezione eventualmente ridotta da R10) |
| `dataKeys` | per ogni chiave servita da `get_report_data`: nome, tipo (`table`, `aggregate`, `metrics`, `metric`, `params`, `param`, `notes`), descrizione e colonne dalla dichiarazione del modulo |
| `placeholders` | chiavi con valore numerico, con descrizione |
| `components` | prompt dei componenti da `library.json` (R6) |

### LayoutValidation (R7)

`{ ok: true, program: string, dataKeys: string[], placeholders: string[] }` oppure `{ ok: false, errors: LayoutError[] }`.

`LayoutError = { code, statementId?, message }`, con `code` tra: `truncated`, `parse-error` (messaggio del parser: `unknown-component`, `missing-required`, tipi), `unresolved-reference`, `missing-root`, `forbidden-expression`, `invalid-query`, `unknown-data-key`, `unknown-placeholder`, `non-numeric-placeholder`, `digits-in-text`, `too-large`. `message` è in inglese e dice cosa è ammesso (per esempio le chiavi disponibili, al massimo 30 elencate).

## Store (estensione della 003, R8)

`ResultStore.add(runId, module, result, params)`: in più rispetto alla 003 registra `<runId>.params` (oggetto) e `<runId>.params.<nome>` (ogni impostazione). Nuovo metodo `numericKeys(): string[]`, le chiavi il cui valore è un numero finito (metriche e impostazioni numeriche): sono i segnaposto ammessi.

Nota per la 005: negli aggregati le etichette estratte sono `{ untrusted }` (deviazione 1 della 003); il fornitore di `get_report_data` del renderer dovrà servirle come stringhe, con escape.

## Registrazione delle chiamate

### LlmCall (FR-022, R11)

| Campo | Tipo |
|---|---|
| `step` | `'select' \| 'layout'` |
| `attempt` | `1 \| 2` (2 = correzione) |
| `model` | string, il modello che ha risposto (da OpenRouter) |
| `inputTokens`, `outputTokens` | number (0 se la chiamata non è partita o è fallita prima della risposta) |
| `cost` | number in dollari |
| `costEstimated` | boolean, `true` se calcolato dalla tabella dei prezzi |
| `durationMs` | number |
| `outcome` | `'accepted' \| 'rejected' \| 'error' \| 'skipped-too-large'` |
| `errorKind?` | `'network' \| 'http' \| 'timeout' \| 'empty' \| 'credit'` |

Nessun campo contiene la domanda o testi estratti.

### LlmUsage

`{ calls: LlmCall[], totalInputTokens, totalOutputTokens, totalCost, costEstimated }`.

## Note per l'utente (R13)

`UserNote = { code, message, details?: { generated: string }[] }`; `code` tra `no-module-available`, `question-not-covered`, `category-not-found`, `module-unavailable`, `selection-fallback`, `layout-fallback`, `llm-unavailable`, `input-too-large`. `message` è generato dal codice; `details` contiene solo le spiegazioni del compositore sulle parti non coperte, marcate come testo generato.

## Risultato

### Composition (FR-023)

| Campo | Tipo | Note |
|---|---|---|
| `language` | string | lingua dei testi |
| `runs` | `{ runId, module, params, source: 'llm' \| 'default' }[]` | esecuzioni fatte |
| `refusedRuns` | `{ module, code, message }[]` | esecuzioni rifiutate dal catalogo nella scelta finale (se la correzione non le ha sistemate e la scelta resta valida per le altre) |
| `store` | `ResultStore` | risultati con chiavi stabili, fonte di `get_report_data` |
| `layout` | `{ program: string, dataKeys: string[], placeholders: string[] }` | impaginazione validata (LLM o riserva); assente solo con `no-module-available` |
| `origin` | `{ selection: 'none' \| 'default' \| 'llm' \| 'llm-corrected' \| 'fallback', layout: 'llm' \| 'llm-corrected' \| 'fallback' \| 'none' }` | `none`: nessun modulo eseguibile |
| `notes` | `UserNote[]` | per il report e per il riepilogo |
| `usage` | `LlmUsage` | |

## Transizioni

```
start ─┬─ nessun modulo eseguibile ───────────────────────────────▶ done (origin none/none)
       ├─ nessuna domanda ─▶ default ─┐
       └─ domanda ─▶ select ─┬─ ok ───┤
                             ├─ errori ─▶ select (correzione) ─┬─ ok ─┤
                             │                                 └─ errori ─▶ default + nota
                             ├─ fuori catalogo ─▶ default + nota
                             └─ errore LLM / troppo grande ─▶ default + nota
       run modules ─▶ layout ─┬─ ok ─▶ done
                              ├─ errori ─▶ layout (correzione) ─┬─ ok ─▶ done
                              │                                 └─ errori ─▶ fallback + nota ─▶ done
                              └─ errore LLM / troppo grande ─▶ fallback + nota ─▶ done
```

Al massimo due chiamate per passo, quattro in tutto.
