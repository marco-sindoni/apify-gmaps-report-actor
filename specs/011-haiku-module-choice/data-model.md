# Data Model: Scelta dei moduli con Haiku, in due passi

Solo strutture interne della composizione; catalogo, risultati dei moduli, riepilogo JSON (schema v1) e `places.json` non cambiano.

## ModuleChoice (risposta del passo 1)

| Campo | Tipo | Regole |
|---|---|---|
| `runs` | `{ module, part }[]` | da 0 a `MAX_RUNS` (4); `module` fra gli id del catalogo, disponibile per il dataset; `part` testo del modello, troncato a `MAX_GENERATED_CHARS` |
| `language` | stringa | codice ISO 639-1 di due lettere |
| `uncovered` | `{ part, reason }[]` | testi del modello, troncati come oggi |

Zero esecuzioni: nessuna richiesta del passo 2, report predefinito con `question-not-covered` (come oggi).

## RunParamsRequest (richiesta del passo 2)

Una per esecuzione scelta: `index` (posizione in `runs`), `module`, `part`, `others` (modulo e `part` delle altre esecuzioni), messaggi, schema del solo modulo.

Risposta: oggetto delle impostazioni del modulo. Il codice tiene solo le chiavi del modulo (difesa), toglie testi e liste vuoti come oggi, riscrive le categorie con la grafia dei dati e controlla con `catalog.check`.

Stati di un'esecuzione:

```text
scelta ──► impostazioni chieste ──► valide ───────────────────────────► pianificata
                    │                  ▲
                    └─► errore ──► correzione ──► ancora errore ──► saltata (nota)
budget sotto la riserva prima della richiesta ──► impostazioni predefinite (nota run-params-default)
```

## PlannedRun (invariato)

`module`, `params`, `as?` (dato dal codice per la seconda esecuzione dello stesso modulo), `source: 'llm'`. L'origine della scelta resta `llm` o `llm-corrected` (corretta se almeno una correzione è stata accettata in uno dei due passi), oppure `fallback`.

## LlmCall (esteso)

Campi di oggi più:

| Campo | Tipo | Note |
|---|---|---|
| `step` | `'select' \| 'params' \| 'layout'` | `params` nuovo |
| `module` | stringa, facoltativo | solo per `params` |

## Note nuove (lista chiusa, tradotte en/it)

| Codice | Quando | Testo inglese |
|---|---|---|
| `run-params-invalid` | un'esecuzione salta perché le impostazioni restano non valide dopo la correzione | "This requested analysis could not be set up and is not shown:" + titolo del modulo |
| `run-params-default` | le chiamate rimaste non bastano: un'esecuzione gira con le impostazioni predefinite | "This analysis uses its default settings because the request limit was reached:" + titolo del modulo |

La nota porta il campo `module`: nella pagina il titolo è quello tradotto nella lingua del report, nel riepilogo JSON quello inglese.

## Configurazione (`COMPOSE_CONFIG`)

| Chiave | Oggi | 011 |
|---|---|---|
| `MAX_LLM_CALLS` | 4 | 10 |
| `LAYOUT_RESERVE` | — | 2 |
| `SELECT_INPUT_CAP` | 6.000 | 6.000 |
| `SELECT_MAX_OUTPUT` | 800 | 400 |
| `PARAMS_INPUT_CAP` | — | 4.000 |
| `PARAMS_MAX_OUTPUT` | — | 500 |
| `PROVIDER_MAX_OPTIONAL_FIELDS` | (nel test) 24 | 24 |
| `PROVIDER_MAX_UNION_FIELDS` | (nel test) 16 | 16 |
