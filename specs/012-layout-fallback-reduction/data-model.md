# Modello dei dati: meno impaginazioni standard (spec 012)

## RepairKind

Elenco chiuso, in inglese (log e riepilogo sono letti da programmi):

| Valore | Significato |
|---|---|
| `outside-text` | tolto testo prima o dopo il programma |
| `digits-to-placeholder` | numero sostituito con il segnaposto di un solo numero offerto |
| `text-dropped` | testo con cifre non riparabili tolto (elemento o argomento facoltativo) |
| `standard-title` | titolo o etichetta sostituiti con il testo standard tradotto |
| `query-defaults` | valori predefiniti di una Query svuotati |
| `data-key-reference` | chiave dei dati usata come nome riscritta con una Query (confermata dalla Fase A) |
| `inline-query` | Query scritta dentro un'espressione spostata in una istruzione propria (trovata nella Fase A) |

## ExpressionKind

Tipo di un'espressione vietata, nel log e nei messaggi di correzione: `operator:<op>` (op fra `+ - * / % == != > < >= <= && || !`), `ternary`, `function:<nome>` (solo nomi noti di lang-core, altrimenti `function:other`), `variable`, `index`, `number`, `member-of-non-query`, `reference`, `mutation`, `query-defaults`, `query-refresh`.

## LayoutError (esteso)

Come oggi (`code`, `message`, `statementId?`), più `kind?: ExpressionKind` per `forbidden-expression` e `place?` (componente e proprietà, già calcolato per il log).

## RepairResult

| Campo | Tipo | Note |
|---|---|---|
| `program` | string | programma dopo le riparazioni |
| `repairs` | `{ kind: RepairKind; place?: string }[]` | nessun testo |
| `changed` | boolean | falso se nessuna riparazione era possibile |

Regola: si usa solo se `validateLayout(program)` passa; altrimenti si tiene il programma di prima e si registrano le riparazioni come scartate.

## SalvageResult

| Campo | Tipo | Note |
|---|---|---|
| `program` | string | programma senza le istruzioni rotte, con le sezioni standard aggiunte |
| `droppedStatements` | number | 1–`MAX_DROPPED_STATEMENTS` |
| `addedRuns` | string[] | run a cui è stata aggiunta la sezione standard |

## LayoutOrigin (esteso)

`none` · `llm` · `llm-repaired` · `llm-corrected` · `llm-corrected-repaired` · `llm-partial` · `fallback` (più `render-fallback` del renderer).

Transizioni: prima risposta valida → `llm`; valida dopo riparazione → `llm-repaired`; correzione valida → `llm-corrected`; correzione valida dopo riparazione → `llm-corrected-repaired`; ripiego parziale riuscito → `llm-partial`; altrimenti → `fallback`.

## Riepilogo v1 (aggiunte)

- `layout`: enum con i tre valori nuovi.
- `layoutRepairs?`: `{ kinds: RepairKind[]; droppedStatements: number }`, presente solo se c'è stata almeno una riparazione o un ripiego parziale.

## Voce del log `Layout rejected` (estesa)

`{ attempt, errors: code[], places: string[], kinds: ExpressionKind[] }`. Nuova voce `Layout repaired`: `{ attempt, repairs: RepairKind[], kept: boolean }`. Nuova voce `Layout salvaged`: `{ droppedStatements, addedRuns: number }`.

## Risposta rifiutata salvata (solo diagnostica)

Chiave `LAYOUT_REJECTED` nello store della run, array di `{ attempt: 1 | 2, program: string, errors: LayoutError[] }`. Nel corpus (`test/fixtures/layout-rejected/<n>-<tentativo>.json`) si aggiungono `question`, `fixture`, `language` e `runs` (modulo e impostazioni effettive dal riepilogo), che bastano a ricostruire lo store senza rete.
