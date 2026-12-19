# Implementation Plan: Modulo generico `explore` (filtra, raggruppa, ordina)

**Branch**: `claude/project-thread-zs3x8m` (cartella `specs/009-explore-module`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: Approvato (2026-12-19), con i due scostamenti

## Summary

Un nuovo modulo `src/modules/explore/` si registra nel catalogo accanto a `leads`, `density` e `hours`. Prende le attività normalizzate, le **filtra** con impostazioni piatte da un elenco chiuso (categorie incluse ed escluse, voto "almeno/sotto", recensioni "almeno/sotto", presenza o assenza di sito, telefono, orari e scheda rivendicata, CAP, quartieri, una parola nel nome), le **raggruppa** per un campo (categoria principale, CAP, quartiere, fascia di voto, fascia di recensioni, sito, telefono, scheda) oppure le lascia come elenco, e le **ordina** per un indicatore con spareggio stabile. Per ogni gruppo calcola numero, quota, voto medio, recensioni totali e mediane, quota con sito e con scheda rivendicata.

I nomi "atLeast/below" delle soglie tolgono all'LLM il dubbio sul limite incluso ("voto sotto 4" è `ratingBelow: 4`). Le combinazioni impossibili (intervallo vuoto, ordinamento del caso sbagliato, stesso campo in `has` e `lacks`) sono rifiutate dal catalogo con il messaggio dei valori ammessi, che diventa l'errore per la correzione della 004.

Il modulo è sempre disponibile e non entra nel report senza domanda (nuovo flag `inDefaultReport: false`). Usa solo componenti esistenti: tabella, grafico a barre, indicatori, mappa a cluster. La riserva salta la tabella vuota fra `groups` e `places` (nuovo flag `emptyByDesign`).

Tutti i testi fissi sono nella lingua del report con il meccanismo della 008: etichette delle fasce, "Sì/No", "Non indicato", "Altri" e le note. Una correzione generica fa scrivere le celle booleane "Sì/No" invece di `true`/`false` in ogni tabella, compresa la colonna `allDay` di `hours`.

Con `explore` la descrizione del catalogo passa da circa 2.250 a 3.200 token stimati e la chiamata di scelta da 4.030 a 5.110. I tetti salgono a 3.300 e 6.000, per circa 0,00015 $ in più per report. Quattro domande di prova nuove portano le domande della composizione a 20. Nessuna chiamata LLM nuova, nessuna run reale necessaria.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. `zod` 4 (impostazioni con `superRefine`, risultati), `Intl` già usato dal renderer.

**Storage**: nessuno nuovo; risultati nello store dei risultati (003) e negli output della 006.

**Testing**: Vitest su fixture reali e casi costruiti; test di pagina in Chromium (Playwright 1.63) per le etichette tradotte e i booleani; LLM sempre simulato.

**Target Platform**: container Apify (`apify/actor-node:22`); report aperto in browser su telefono e computer, senza rete.

**Project Type**: modulo dell'actor (`src/modules/explore/`), piccole modifiche a `src/data/` (identificativo e disponibilità), `src/modules/` (tipi, catalogo, predefiniti, tetto), `src/compose/` (verifica categorie, prompt, riserva, tetto della scelta), `src/render/` (etichette, note, booleani), script di valutazione e anteprima.

**Performance Goals**: modulo sotto 1 s con 2.000 attività (SC-004); report che cresce di pochi KB (una tabella con le attività trovate).

**Constraints**: descrizione del catalogo ≤ `CATALOG_TOKEN_CAP` (3.300) con quattro moduli; chiamata di scelta ≤ `SELECT_INPUT_CAP` (6.000) con 40 categorie, senza riduzione; impostazioni al primo livello (lette da `describeParams`).

**Scale/Scope**: fino a 1.000 attività analizzate (2.000 nei test di prestazione); fino a 30 gruppi più "non indicato" e "altri"; 3 tabelle (una interna), 1 aggregato, 7 metriche, 8 codici di nota, 13 codici di etichetta.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Filtri, gruppi, indicatori, ordine e metriche sono calcolati dal codice in modo deterministico. L'LLM sceglie solo impostazioni da elenchi chiusi, senza espressioni. Al compositore arrivano descrizione, metriche e prime `topK` righe con i soli campi chiave | ✅ |
| II. Validare prima, addebitare dopo | Le impostazioni sono controllate dal catalogo prima dell'esecuzione. Dati mancanti esclusi e contati, campi non raccolti dichiarati, raccolta incompleta segnalata. Eventi a pagamento invariati | ✅ |
| III. Dati estratti non fidati | Categorie, CAP, quartieri e nomi sono `{ untrusted }` nella selezione e nelle tabelle, escapati nella pagina. Il termine `nameContains` viene dalla domanda e serve solo come sottostringa, mai come istruzione | ✅ |
| IV. Test sui dati reali | Test su entrambe le fixture (somme confrontate con un conteggio indipendente) e su casi costruiti; pipeline completa con LLM simulato; pagina in Chromium | ✅ |
| V. Moduli piccoli, catalogo esplicito | È il "modulo generico" previsto dalla costituzione. Impostazioni e risultati in Zod, registrazione in `MVP_MODULES`. I flag `inDefaultReport` ed `emptyByDesign` sono generici | ✅ |
| VI. Costi prevedibili | Nessuna chiamata esterna né LLM in più. Tetti più alti: circa 1.500 token in ingresso per report, circa 0,00015 $; il dato va nella 010 | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: le etichette delle fasce contengono cifre ma sono dati del modulo nelle tabelle, non testi dell'LLM, quindi il controllo delle cifre della 004 non le tocca; le soglie usate nei testi passano dai segnaposto `explore.params.*`. ✅

## Project Structure

### Documentation (this feature)

```text
specs/009-explore-module/
├── spec.md
├── plan.md              # questo file
├── research.md          # R1–R12
├── data-model.md        # ExploreParams, GroupRow, PlaceRow, MatchRow, metriche, note, configurazione
├── quickstart.md        # verifica locale e prova facoltativa con l'LLM vero
└── contracts/
    └── explore.md       # chiavi dei dati, descrizione per il compositore, rifiuti, riserva, testi fissi, output
```

### Source Code (repository root)

```text
src/
├── data/
│   ├── types.ts          # MODULE_IDS + explore
│   └── profile.ts        # explore sempre disponibile
├── modules/
│   ├── explore/
│   │   ├── index.ts      # exploreModule: dichiarazione e run
│   │   ├── params.ts     # ExploreParamsSchema con superRefine
│   │   ├── schema.ts     # GroupRow, PlaceRow, MatchRow, selezione, codici di nota e di etichetta
│   │   ├── config.ts     # tetti, soglie, fasce
│   │   ├── filter.ts     # filtri, dati mancanti, campi non raccolti
│   │   ├── group.ts      # chiavi, fasce, indicatori, minimo, "altri", "non indicato"
│   │   └── sort.ts       # ordinamenti e spareggi
│   ├── types.ts          # ModuleMeta.inDefaultReport, TableDeclaration.emptyByDesign
│   ├── defaults.ts       # salta i moduli con inDefaultReport: false
│   ├── tokens.ts         # CATALOG_TOKEN_CAP 3.300
│   └── catalog.ts        # registra exploreModule
├── compose/
│   ├── config.ts         # SELECT_INPUT_CAP 6.000
│   ├── select/check.ts   # verifica e riscrittura anche di excludeCategories
│   ├── select/prompt.ts  # mezza frase sulla regola 4
│   └── layout/           # fallback.ts (emptyByDesign), fallback-texts.ts (explore it/en)
└── render/
    ├── labels.ts         # nuovi codici di etichetta it/en
    ├── module-notes.ts   # note di explore in italiano
    └── browser/context.ts  # celle booleane nella lingua del report
scripts/compose-eval.ts, scripts/real-runs.ts   # 20 domande
scripts/render-preview.ts                       # anteprime con domande explore
test/modules/explore/  # filtri, gruppi, ordinamento, fixture, casi costruiti, prestazioni
test/compose/, test/render/, test/output/  # tetti, predefiniti, riserva, traduzioni, riepilogo e places.json
```

**Structure Decision**: stessa forma di `src/modules/density/` e `hours/`, una cartella per modulo con file piccoli e puri. Nessun componente nuovo nel renderer.

## Fasi di lavoro

1. **Fondamenta**: `MODULE_IDS` e disponibilità; flag `inDefaultReport` ed `emptyByDesign` con i loro usi (predefiniti, riserva); tetti a 3.300 e 6.000; schemi, impostazioni e configurazione di `explore`.
2. **US2** (P1): filtri, dati mancanti, campi non raccolti; elenco ordinato `places`; test su casi costruiti e fixture.
3. **US1** (P1): gruppi, fasce, indicatori, minimo, "altri", "non indicato", ordinamenti e spareggi; tabella `groups` e aggregato `byGroup`; test.
4. **US4** (P2): rifiuti delle impostazioni con messaggi; note; testi estratti marcati; test con dataset ostile.
5. **US5** (P1): registrazione nel catalogo con descrizione compatta, metriche di testata, selezione, `matches` per `places.json`, riepilogo; misura dei tetti sulle due fixture.
6. **Lingua del report**: etichette e note in italiano, celle booleane tradotte; testi della riserva; test di pagina.
7. **US3** (P1), composizione: verifica di `excludeCategories`, regola nel prompt della scelta, `explore` escluso senza domanda; domande 17–20 e attesa della 11 aggiornata; pipeline completa con LLM simulato; anteprime pubblicate come artifact per Marco.
8. **Chiusura**: `docs/requisiti.md` (A4 fatto), `docs/stato-progetto.md` (riga 009), PR verso `main`. Prova con l'LLM vero solo se Marco dà l'ok (facoltativa, circa 0,01 $).

## Scostamenti dalla spec da approvare

- **FR-019, grafico della riserva**: mostra il numero di attività per gruppo nell'ordine dell'indicatore scelto, non il valore dell'indicatore (research R8). Le impaginazioni dell'LLM possono disegnare qualsiasi colonna.
- **Domanda di prova 11**: l'attesa passa da "`density`" a "`density` o `explore` per quartiere" (research R12).

## Coordinamento

- **008** è su `main`: questa spec parte dal tetto di 2.400 e lo porta a 3.300; riusa le traduzioni per codice della 008.
- **010 (prezzi)**: il costo LLM per report cresce di circa 0,00015 $ (Constitution Check, VI). Una run con solo `explore` addebita `report` e `place-analyzed` come le altre. Il README può citare le domande libere.

## Complexity Tracking

Nessuna violazione da giustificare.
