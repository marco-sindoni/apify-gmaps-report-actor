# Implementation Plan: Registrazione anonima delle domande e degli esiti

**Branch**: `claude/project-thread-y55jsc` (cartella `specs/013-query-telemetry`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'ok di Marco

## Summary

A ogni run l'actor costruisce un **record di telemetria** anonimo (domanda oscurata, sorgente, attività, moduli, parti non coperte, esito dell'impaginazione, esito della run con fase e codice, chiamate LLM, addebiti, tempi) e lo aggiunge al dataset con nome del mese, `gmaps-report-telemetry-AAAA-MM`, sull'account di Marco.

- **Credenziale**: un token Apify **con permessi limitati** che può solo creare dataset (e quindi scrivere in quelli che ha creato), salvato come variabile segreta dell'actor. Non chiede permessi in più al cliente e, se trapelasse, non dà accesso al resto dell'account (research R2).
- **Quando**: nel `finally` di `main.ts`, dopo addebiti e `Actor.fail`, con al più 5 s e un solo tentativo ripetuto. Qualunque errore diventa un avviso nel log; report, addebiti ed esito non cambiano (R6).
- **Cosa raccoglie**: un registro della run (`RunTrace`) che le fasi riempiono man mano, così anche un errore imprevisto ha fase e dati fino a lì (R9). Due campi nuovi in `Composition` (parti non coperte, codici dei rifiuti dell'impaginazione) e un `code` negli esiti falliti.
- **Cancellazione automatica dopo 6 mesi**: un piccolo actor privato di pulizia, avviato da una pianificazione di Apify il primo di ogni mese, cancella i dataset del mese M−6 e più vecchi (R4).
- **Lettura**: `scripts/telemetry-report.ts` scarica i mesi scelti e scrive l'esportazione JSON e un riepilogo in italiano. Niente LLM.
- **Trasparenza**: sezione Privacy nel README e una frase nel campo `question`.

Costo: una `getOrCreate` e una scrittura per run (0,005 $ ogni 1.000 scritture, più pochi KB di storage), una run di pulizia al mese sotto 0,001 $. Trascurabile nel prezzo della 010.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules (actor di pulizia: JavaScript ESM, Node 22).

**Primary Dependencies**: nessuna nuova. `apify-client` (già presente) per il sink e lo script, `zod` 4 per lo schema del record.

**Storage**: dataset con nome mensili sull'account dell'operatore; nessuno storage nuovo nella run del cliente.

**Testing**: Vitest, sink simulato (in memoria, che fallisce, che resta appeso con timer finti); test della pipeline esistenti estesi con il registro; test dello script su un file di record finti; test della funzione di scadenza dell'actor di pulizia.

**Target Platform**: container Apify (`apify/actor-node:22`).

**Project Type**: nuovo `src/telemetry/` (config, redact, trace, record, sink); piccoli cambi in `src/pipeline.ts`, `src/main.ts`, `src/compose/types.ts`, `src/compose/compose.ts` (rifiuti dell'impaginazione), `src/compose/select/plan.ts` (parti non coperte); nuovo `actors/telemetry-cleanup/`; nuovo `scripts/telemetry-report.ts`; README, `.actor/input_schema.json`, `src/input.ts`.

**Performance Goals**: al più +5 s nel caso peggiore (scrittura appesa), circa +0,3 s di solito (due chiamate API).

**Constraints**: record ≤ 16 KB e valido per lo schema; nessun dato vietato (FR-004) verificato da test; telemetria spenta senza variabili; nessun test usa la rete.

**Scale/Scope**: un record per run; anche con 10.000 run al mese un dataset mensile resta sotto 100 MB.

## Constitution Check

| Principio | Esito |
|---|---|
| I. Calcolo nel codice, LLM sul minimo | OK. Nessuna chiamata LLM nuova. Token e costo di ogni chiamata, già registrati nel log, ora restano anche nel record. |
| II. Validare prima, addebitare dopo | OK. La telemetria parte dopo addebiti ed esito e non li cambia; anche le run respinte senza addebito hanno il loro record. |
| III. Dati estratti non fidati | OK. Il record non contiene dati delle attività né testi dell'LLM. La domanda del cliente è testo non fidato: oscurata in scrittura, mostrata in blocchi di codice dallo script. Nessun dato nel riepilogo per gli agenti cambia. |
| IV. Test sui dati reali | OK. Test sulle fixture di Milano e New York e su domande vere delle run reali (`docs/run-reali*.md`) per l'oscuramento; nessuna rete nei test. |
| V. Moduli piccoli | OK. Modulo `telemetry` separato con funzioni pure; nessun modulo di analisi toccato. |
| VI. Costi prevedibili | OK. Costo trascurabile e fisso per run; README aggiornato. |

Vincolo tecnico "nessuna chiave API propria nell'MVP": riguarda l'LLM. Il token di telemetria è dell'account Apify di Marco, limitato alla creazione di dataset: nessuna eccezione da giustificare.

## Project Structure

### Documentation (this feature)

```text
specs/013-query-telemetry/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/telemetry.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/telemetry/
├── config.ts        # readTelemetryConfig (come readMapConfig)
├── redact.ts        # oscuramento di email, telefoni, link, controlli; taglio a 500
├── trace.ts         # RunTrace: fase corrente e dati raccolti
├── record.ts        # TelemetryRecordSchema v1, buildTelemetryRecord, datasetName
├── sink.ts          # sink Apify (token limitato, 1 retry, 5 s), sendTelemetry che non lancia mai
└── index.ts
src/pipeline.ts      # trace.enter / dati raccolti, code negli esiti falliti
src/main.ts          # trace, sink, finally
src/compose/         # Composition.uncoveredParts, Composition.layoutRejections
actors/telemetry-cleanup/
├── .actor/actor.json
├── Dockerfile
├── package.json     # solo apify
└── src/{main.js, select.js}
scripts/telemetry-report.ts
test/telemetry/      # redact, record, trace+pipeline, sink, script, select (pulizia)
test/fixtures/telemetry-records.json
README.md, .actor/input_schema.json, src/input.ts
```

**Structure Decision**: un modulo nuovo e piccoli agganci nella pipeline; l'actor di pulizia sta in una cartella a sé perché ha un'immagine e una pianificazione proprie, ma la sua logica (`select.js`) è testata dal progetto principale.

## Fasi

1. **Fondamenta**: config, redact (con almeno 20 casi), schema del record e nome del dataset.
2. **Registro e pipeline**: `RunTrace`, agganci nelle fasi, `code` negli esiti, campi nuovi in `Composition`; un test per ogni uscita della tabella in `data-model.md` e uno per l'errore imprevisto.
3. **Sink e main**: sink Apify con tetti, `sendTelemetry`, `finally` in `main.ts`; test di fallimento e di attesa (report e addebiti invariati), test "spenta senza variabili", test "nessun dato vietato".
4. **Pulizia**: actor `telemetry-cleanup` e test di `selectExpired` (mesi a cavallo d'anno, nomi estranei ignorati).
5. **Lettura**: `scripts/telemetry-report.ts` con `--file`, `--from/--to`, `--delete-expired`; test sul file di record finti.
6. **Trasparenza e documenti**: README Privacy, descrizione di `question`, CLAUDE.md (comandi e variabili), `docs/stato-progetto.md` (dopo il merge della 012), requisiti L3.
7. **Configurazione e prova reale** (con Marco): token limitato creato da Marco, variabili dell'actor, actor di pulizia e pianificazione; poi prova reale a pagamento (circa 0,05 $, solo con il suo ok) che verifica record, `operatorRun` e un rifiuto.

## Rischi

- **Permesso "Create" sui dataset non sufficiente per `getOrCreate` su un nome esistente**: la documentazione dice che il token ha pieno accesso alle risorse che ha creato; lo verifica la prova reale. Ripiego: permesso di scrittura sul singolo dataset del mese, ma andrebbe aggiornato ogni mese, quindi andrebbe cambiato il disegno (un dataset unico e nessuna cancellazione per mese). Lo segnalo subito se succede.
- **Conflitto con la spec 012**: tocca `src/compose/`; il cambio qui è piccolo (due campi). Se la 012 viene unita prima, si fa un merge da `main`.
- **Run interrotte dalla piattaforma**: nessun record (accettato dalla spec); restano in Insights.

## Complexity Tracking

| Aggiunta | Perché serve | Alternativa più semplice scartata perché |
|---|---|---|
| Secondo actor (pulizia) | Cancellazione automatica dopo 6 mesi anche a servizio fermo (decisione di Marco) | Pulizia dentro ogni run: a servizio fermo i dati restano oltre 6 mesi e ogni run fa chiamate in più |
| `RunTrace` mutabile | Record anche per errori imprevisti a metà pipeline | Costruire il record solo dall'esito: un'eccezione perde fase e dati raccolti |
