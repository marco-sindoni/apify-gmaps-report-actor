# Implementation Plan: Modulo `hours` (fasce orarie scoperte)

**Branch**: `claude/project-thread-dzhoh7` (cartella `specs/008-hours-module`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'ok di Marco

## Summary

Un nuovo modulo `src/modules/hours/` si registra nel catalogo accanto a `leads` e `density`. Usa gli orari settimanali già letti dalla 001 (`Place.hours`) e li conta in 168 fasce di un'ora: un'attività è aperta in una fascia se è aperta per almeno 30 minuti di quell'ora. Le attività senza orari, o con quel giorno non leggibile, escono dalla base di quel giorno.

Il punteggio 0–100 di una fascia viene dal più forte di due segnali, entrambi relativi:

- **calo rispetto agli altri giorni**: quota di offerta aperta rispetto alla quota più alta della stessa ora negli altri giorni;
- **calo rispetto al contesto**: quota di offerta aperta rispetto alla quota delle altre categorie aperte nella stessa fascia. Si usa solo se l'utente ha indicato una categoria e il dataset ne ha anche altre.

Si considerano solo le fasce "attive", dove almeno il 25% dell'offerta (in un giorno qualsiasi a quell'ora) o del contesto è aperto, così la notte fonda non entra mai. Le fasce con punteggio da 40 sono scoperte. Le ore consecutive vengono unite, poi le stesse ore in giorni consecutivi. Sulle fixture questo dà, per le farmacie di Milano: "lun–sab 20–24", "dom 19–24", "dom 8–10", "sab 8–9". Per i ristoranti di New York dà "dom 22–24", "lun–mer 22–24", "gio 22–23".

Per far vedere giorni e ore nella lingua del report senza che l'LLM scriva cifre, i formati dei numeri guadagnano `weekday`, `hour` e `weekband`. Una fascia è codificata come un intero e il renderer la scrive "lun–ven 20–24" o "Mon–Fri 8 PM–12 AM". Lo stesso formato serve al segnaposto della fascia più scoperta nei testi.

Il renderer guadagna un componente `WeekGrid(rows, value, caption?)`: una griglia di 7 giorni per 24 ore con le celle colorate in 5 classi e le fasce scoperte bordate. Su schermi stretti si gira, con i giorni in colonna. Il componente entra nella libreria, nella validazione dell'impaginazione e nell'impaginazione di riserva, dove sostituisce la tabella di 168 righe.

La descrizione del catalogo supera il tetto attuale (1.439 token stimati su 1.500 con due moduli): il tetto sale a 2.400, verificando che la chiamata di scelta resti sotto i 5.000 token della 004. Riepilogo e `places.json` della 006 si ottengono dalle dichiarazioni delle tabelle, come per `density`. Due domande di prova nuove portano le domande della composizione a 16, verificate con l'LLM simulato. Nessuna chiamata LLM nuova, nessun costo nuovo, nessuna run reale necessaria.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. `zod` 4 (impostazioni e risultati), `@openuidev/lang-core` (libreria dei componenti, `library.json` rigenerato), React e il renderer di OpenUI già nel bundle; `Intl.DateTimeFormat` per i nomi dei giorni e le ore.

**Storage**: nessuno nuovo; i risultati vanno nello store dei risultati (003) e negli output della 006.

**Testing**: Vitest su fixture reali e casi costruiti; test di pagina in Chromium (Playwright 1.63) per `WeekGrid` e i nuovi formati; LLM sempre simulato.

**Target Platform**: container Apify (`apify/actor-node:22`); report aperto in browser su telefono e computer, senza rete.

**Project Type**: modulo dell'actor (`src/modules/hours/`), modifiche a `src/modules/` (tipi, catalogo, tetto dei token), `src/render/` (formati, componente, testi), `src/compose/` (validazione, riserva, istruzioni), script di valutazione e anteprima. Nessuna modifica a `src/data/` (il parser degli orari della 001 resta com'è).

**Performance Goals**: modulo sotto 1 s con 2.000 attività (SC-004); 168 righe nella tabella della griglia, peso del report che cresce di pochi KB.

**Constraints**: descrizione del catalogo sotto `CATALOG_TOKEN_CAP` (che sale a 2.400) con tre moduli; chiamata di scelta sotto `SELECT_INPUT_CAP` (5.000, invariato); programma di impaginazione entro i limiti della 004.

**Scale/Scope**: fino a 1.000 attività analizzate (2.000 nei test di prestazione); 168 fasce; tipicamente 2–8 fasce scoperte; 4 tabelle (una interna), 1 aggregato, 11 metriche, 7 codici di nota, 2 codici di motivo.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Conteggi, quote, punteggi, fasce unite, motivi e metriche sono calcolati dal codice in modo deterministico. Al compositore arrivano solo la descrizione del catalogo, le metriche e le prime `topK` fasce, senza righe di attività. Giorni e ore nei testi passano da segnaposto con il formato `weekband`, quindi l'LLM non scrive cifre | ✅ |
| II. Validare prima, addebitare dopo | Il modulo gira solo se la 001 lo dichiara eseguibile (orari leggibili ≥ 50%, lingua it/en). Le classifiche non giustificate non escono: troppo poche attività con orari, nessuna categoria trovata, nessuna fascia scoperta. Gli orari mancanti non contano come chiusi e sono dichiarati. Eventi a pagamento invariati | ✅ |
| III. Dati estratti non fidati | I nomi delle attività nella tabella "chi copre" arrivano al compositore solo come `{ untrusted }` (e solo se servono alla selezione, che contiene fasce, non attività). Nella pagina sono escapati come ogni valore | ✅ |
| IV. Test sui dati reali | Test del modulo sulle due fixture reali (conteggi confrontati con un calcolo indipendente) e su casi costruiti con risposta nota; pipeline completa con LLM simulato; pagina in Chromium | ✅ |
| V. Moduli piccoli, catalogo esplicito | Impostazioni e risultati in Zod, registrazione in `MVP_MODULES`. Le aggiunte generiche (`weekValue` nelle dichiarazioni, formati `weekday`/`hour`/`weekband`, `WeekGrid`) servono anche a moduli futuri | ✅ |
| VI. Costi prevedibili | Nessuna chiamata esterna né LLM in più. Il tetto più alto della descrizione del catalogo aggiunge circa 700 token in ingresso alla chiamata di scelta, cioè meno di 0,0001 $ per report con i prezzi attuali del modello principale (0,10 $ per milione di token in ingresso): trascurabile, ma va nel calcolo dei prezzi della 010 | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: il formato `weekband` è un intero, quindi passa dai controlli dei segnaposto della 004 senza eccezioni; la didascalia di `WeekGrid` è testo dell'LLM, trattato come quelle di `PlaceMap` e `ZoneMap` (escape, nessuna cifra). ✅

## Project Structure

### Documentation (this feature)

```text
specs/008-hours-module/
├── spec.md
├── plan.md              # questo file
├── research.md          # R1–R11
├── data-model.md        # HoursParams, WeekSlot, UncoveredBand, Reason, Coverer, PlaceHours, metriche, note
├── quickstart.md        # verifica locale e prova facoltativa con l'LLM vero
├── contracts/
│   └── hours.md         # chiavi dei dati, descrizione per il compositore, WeekGrid, formati, output
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/
├── modules/
│   ├── hours/
│   │   ├── index.ts      # hoursModule: dichiarazione e run
│   │   ├── params.ts     # HoursParamsSchema
│   │   ├── schema.ts     # schemi dei risultati (WeekSlot, UncoveredBand, Reason, Coverer, PlaceHours, selezione)
│   │   ├── config.ts     # soglie e pesi
│   │   ├── week.ts       # minuti aperti per ora, griglia 7×24, basi per giorno
│   │   ├── score.ts      # fasce attive, segnali, punteggio, motivi
│   │   ├── bands.ts      # unione delle fasce, codifica weekband, etichetta inglese, ordine
│   │   └── places.ts     # ore settimanali, domenica, sera, 24 ore, fasce coperte
│   ├── types.ts          # NUMBER_FORMATS + weekday, hour, weekband; TableDeclaration.weekValue; WEEK_GRID_COLUMNS
│   ├── tokens.ts         # CATALOG_TOKEN_CAP 2.400
│   ├── catalog.ts        # registra hoursModule; controlli di weekValue
│   └── index.ts          # MVP_MODULES con hours
├── compose/layout/       # validate.ts (WeekGrid), fallback.ts (WeekGrid al posto della tabella), prompt (WeekGrid, weekband)
├── render/
│   ├── format.ts         # weekday, hour, weekband con Intl, nella lingua del report
│   ├── components-spec.ts            # WeekGrid nella libreria, gruppo Charts
│   ├── browser/components/WeekGrid.tsx
│   ├── program.ts        # annota il formato della colonna di WeekGrid, come per ZoneMap
│   └── texts.ts          # testi fissi nuovi it/en (motivi, legenda, "fascia scoperta")
scripts/compose-eval.ts, scripts/real-runs.ts   # 16 domande
scripts/render-preview.ts                       # anteprime con una domanda sugli orari
test/modules/hours/   # week, score, bands, places, fixture, casi costruiti, prestazioni
test/render/, test/compose/   # formati, WeekGrid (validazione, riserva, pagina in Chromium), domande nuove
```

**Structure Decision**: stessa forma di `src/modules/density/`, una cartella per modulo con file piccoli e puri. `WeekGrid` è un componente a sé (non una mappa): non usa la mappa di sfondo né la cornice di `MapStage`.

## Fasi di lavoro

1. **Fondamenta**: formati `weekday`, `hour`, `weekband` (Node e pagina); `weekValue` e `WEEK_GRID_COLUMNS` nelle dichiarazioni con i controlli del catalogo; tetto dei token a 2.400; schemi e configurazione di `hours`.
2. **US2** (P1): griglia 7×24 con basi per giorno, regola dei 30 minuti, mezzanotte e 24 ore; tabella `week`; test contro un conteggio indipendente sulle fixture.
3. **US1** (P1): fasce attive, segnali, punteggio, motivi; unione delle fasce, codifica, etichetta, ordine; tabella `bands`; test sulle fixture e sui casi costruiti.
4. **US3** (P2): ore settimanali e indicatori per attività, tabelle `coverers` e `placeHours`.
5. **US4 e US5** (P2): impostazioni `categories`, `days`, `fromHour`/`toHour`, `topK`; rifiuti del catalogo; note.
6. **US6** (P1): registrazione nel catalogo, descrizione entro il tetto, metriche di testata, selezione; `placeHours` in `places.json`; riepilogo.
7. **WeekGrid**: componente, libreria e `library.json`, validazione dell'impaginazione, riserva, testi; test di pagina in Chromium su telefono e computer.
8. **Composizione**: domande di prova nuove (16), risposte dell'LLM simulato, test della pipeline completa con una domanda sugli orari; misura della chiamata di scelta con tre moduli; anteprime aggiornate pubblicate come artifact per Marco.
9. **Chiusura**: `docs/requisiti.md` (A2: `hours` fatto; orari di servizio e incrocio zone×orari fra i "Dopo"), `docs/stato-progetto.md`, PR verso `main`. Prova con l'LLM vero solo se Marco dà l'ok (facoltativa, circa 0,01 $).

## Coordinamento con le spec in parallelo

- **009 (`explore`)** aggiunge anche lei un modulo al catalogo: il tetto della descrizione va rivisto da chi arriva per secondo su `main`. Questa spec lo porta a 2.400 per tre moduli; se la 009 arriva prima, si parte dal suo valore e si ricontrolla.
- **010 (prezzi)**: il costo LLM per report cresce un poco per la descrizione più lunga (Constitution Check, VI); il dato misurato va nella 010.
- `docs/stato-progetto.md` e `docs/requisiti.md` sono toccati da tutte e tre: modifiche piccole, solo alle righe della 008.

## Complexity Tracking

Nessuna violazione da giustificare.
