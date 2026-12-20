# Implementation Plan: Report sull'andamento dell'actor a richiesta

**Branch**: `claude/project-thread-c6n698` (cartella `specs/015-on-demand-business-report`) | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'ok di Marco

## Summary

Un nuovo comando dell'operatore, `scripts/business-report.ts`, legge da Apify in sola lettura le statistiche e i prezzi dell'actor pubblico, i consumi dell'account e la telemetria del periodo e di quello precedente. Facoltativamente legge anche un export JSON di Insights. Con questi dati calcola nel codice i numeri del report e scrive due file in `out/business-report/<da>_<a>/`: una pagina HTML autonoma, in italiano e pensata per il telefono, e un riepilogo markdown.

- **Niente LLM, niente scritture su Apify.** Il costo è quello delle letture dei dataset di telemetria: circa 0,0004 $ ogni 1.000 record letti, quindi sotto 0,001 $ per report anche con migliaia di run (research R2).
- **Ricavi**: stima dagli eventi addebitati della telemetria per i prezzi attuali delle fasce, come intervallo tra la fascia più economica e la più cara, con la quota di Marco al netto della commissione di Apify (20%, letta da `apifyMarginPercentage`). Se c'è l'export di Insights e lo riconosciamo, i valori esatti sostituiscono la stima (R3, R4).
- **Pagina**: HTML statico generato nel codice, CSS incluso, **nessuno script**, ogni testo passato da escape. Le barre dei grafici sono `div` larghi in percentuale, così la pagina regge su qualunque telefono e nella CSP degli artifact (R5).
- **Su richiesta in chat**: Claude esegue il comando dal cloud (`NODE_USE_ENV_PROXY=1`), pubblica `report.html` come artifact privato e risponde con il link e il riepilogo. La procedura è scritta in `docs/sviluppo.md` (R6).

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules (come il resto del progetto).

**Primary Dependencies**: nessuna nuova. `apify-client` per le letture, `zod` per validare le risposte dell'API e l'export di Insights, le funzioni della telemetria (`TelemetryRecordSchema`, `recordsOfPeriod`, `monthsBetween`) già in `src/telemetry/` e `scripts/telemetry-report.ts`.

**Storage**: nessuno. Lettura dei dataset `gmaps-report-telemetry-AAAA-MM`, scrittura solo di file locali in `out/` (già ignorata da git).

**Testing**: Vitest, progetto `node`: argomenti, calcoli, stima dei ricavi, lettura dell'export, HTML (escape, sezioni, fonti) e markdown, su fixture locali senza rete. Progetto `browser`: un test che apre la pagina generata in Chromium con viewport da telefono (390 × 844) e verifica che non ci sia scorrimento orizzontale e che i numeri chiave siano nella prima schermata.

**Target Platform**: macchina dell'operatore o container cloud di Claude con `APIFY_TOKEN`; non gira dentro l'actor.

**Project Type**: script dell'operatore. Codice in `scripts/business-report/` e punto d'ingresso `scripts/business-report.ts`.

**Performance Goals**: meno di 30 s per un report di un mese (poche chiamate API); SC-001 (5 minuti dalla richiesta al link) lascia ampio margine.

**Constraints**: nessun dato vietato nella pagina (FR-012): niente token, ID di run, dataset o storage, niente link alle risorse dei clienti, niente dati delle attività. Pagina sotto 300 KB, senza risorse esterne.

**Scale/Scope**: fino a qualche migliaio di record al mese; l'elenco delle domande è limitato alle ultime 200, con il totale indicato.

## Constitution Check

| Principio | Esito |
|---|---|
| I. Calcolo nel codice, LLM sul minimo | OK. Nessun LLM; ogni numero è calcolato nel codice da dati letti e verificato dai test. |
| II. Validare prima, addebitare dopo | Non si applica: nessuna run e nessun addebito. Le risposte dell'API e l'export sono validati con Zod; un export non valido viene ignorato con una nota. |
| III. Dati estratti non fidati | OK. Le domande dei clienti e ogni stringa letta passano da escape; un test con una domanda ostile lo verifica. Nessun testo viene dato a un LLM. |
| IV. Test sui dati reali | OK. Fixture ricavate dalle risposte reali dell'API del 2026-12-20 (senza ID né dati personali) e dai record di telemetria di `test/fixtures/telemetry-records.json`; l'export di Insights da un file vero di Marco. |
| V. Moduli piccoli | OK. Funzioni pure per calcoli e HTML; l'I/O sta solo nel punto d'ingresso. Nessun modulo dell'actor toccato. |
| VI. Costi prevedibili | OK. Costo per report sotto 0,001 $, dichiarato nella documentazione. |

## Project Structure

### Documentation (this feature)

```text
specs/015-on-demand-business-report/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/business-report.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
scripts/business-report.ts          # CLI: argomenti, letture, scrittura dei file
scripts/business-report/
├── args.ts            # parseReportArgs: --from/--to, --insights, --file, --exclude-days, --out
├── sources.ts         # schemi Zod e letture: actor (stats, prezzi), consumi, telemetria (riusa readFromApify)
├── metrics.ts         # buildReportData: numeri chiave, sezioni, confronto col periodo precedente
├── revenue.ts         # estimateRevenue: eventi × prezzi, intervallo per fasce, quota dell'operatore
├── insights.ts        # parseInsightsExport: formato dell'export, controllo del periodo
├── html.ts            # renderReportHtml: pagina autonoma, escape, CSS da telefono
└── markdown.ts        # renderReportMarkdown: riepilogo breve
test/scripts/business-report/       # test node di ciascun file
test/scripts/browser/business-report.test.ts   # viewport da telefono
test/fixtures/business-report/      # actor.json, usage.json, insights-export.json (da Marco)
vitest.config.ts       # il progetto browser include anche test/scripts/browser/
docs/sviluppo.md, CLAUDE.md, docs/requisiti.md (L6), docs/stato-progetto.md (riga 015, numeri dopo il lancio +1)
```

**Structure Decision**: tutto sta sotto `scripts/` come `telemetry-report.ts`, perché è uno strumento dell'operatore e non deve finire in `dist/` né nell'immagine dell'actor. `readFromApify`, `recordsOfPeriod` e `monthsBetween` vengono esportate da `scripts/telemetry-report.ts` (oggi in parte private) e riusate.

## Fasi

1. **Fondamenta**: argomenti, schemi delle risposte dell'API con le fixture reali, letture con client simulato nei test.
2. **Numeri**: `buildReportData` (run dei clienti, esiti, moduli, lingue, impaginazione, costi LLM, giorni esclusi, run dell'operatore escluse), `estimateRevenue`, confronto col periodo precedente; test con calcoli a mano.
3. **Pagina e riepilogo**: `renderReportHtml` e `renderReportMarkdown`; test di sezioni, fonti, escape, nessun dato vietato; test browser da telefono.
4. **Export di Insights**: `parseInsightsExport` sul file di esempio di Marco. **Bloccata finché Marco non scarica un export** da Development > Insights > Analytics; senza file la fase resta aperta e il report usa la stima.
5. **Documenti e prova reale**: `docs/sviluppo.md` (procedura a richiesta), CLAUDE.md (comando), `docs/requisiti.md` (L6), `docs/stato-progetto.md`. Poi un report vero dal cloud su dicembre (gratuito, solo letture), pubblicato come artifact privato per Marco.

## Rischi

- **Formato dell'export di Insights sconosciuto e senza documentazione**: lo ricaviamo dal file di Marco e lo validiamo con Zod; se Apify lo cambia, il report ignora l'export con una nota e torna alla stima (FR-007).
- **`publicActorRunStats30Days` assente**: oggi l'API non lo restituisce, perché finora le run sono solo di Marco e Apify esclude quelle del proprietario. È facoltativo nello schema e la pagina scrive "non ancora disponibile".
- **Periodo dei consumi diverso dal mese**: il ciclo di fatturazione dell'account va dal 13 al 12. La pagina mostra il ciclo con le sue date e il limite mensile dell'account, senza riproporzionarlo al periodo del report.

## Complexity Tracking

Nessuna complessità da giustificare: uno script con funzioni pure, nessuna dipendenza nuova.
