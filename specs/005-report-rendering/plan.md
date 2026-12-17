# Implementation Plan: Rendering del report

**Branch**: `005-report-rendering` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Status**: Approvato (2026-12-15)

## Summary

Una nuova cartella `src/render/` trasforma la `Composition` della 004 in un documento HTML autosufficiente. Il lavoro si divide in due metà:

- **In Node, a ogni run** (`renderReport()`): tolgo dal programma le istruzioni non raggiungibili, sostituisco i segnaposto con i numeri già formattati nella lingua del report, annoto le colonne delle tabelle con il formato dichiarato dal modulo, raccolgo solo i dati che l'impaginazione usa, scarico se permesso lo sfondo della mappa e assemblo la pagina: stile, codice dell'interfaccia, dati e programma codificati in modo sicuro, politica di sicurezza che vieta la rete.
- **Nel browser** (bundle costruito una volta in fase di build): React con il renderer di `@openuidev/react-lang` e una **libreria di componenti nostra**, con gli stessi nomi e le stesse proprietà della libreria ridotta della 004 più `PlaceMap`. Ho misurato la libreria di `@openuidev/react-ui`: anche ridotta a 14 componenti pesa 3,4 MB, perché si porta dietro tutti i componenti e le librerie dei grafici. Con i componenti nostri il codice scende sotto 1 MB (research R1). Grafici in SVG, tabelle paginate e ordinabili, markdown ridotto e sicuro, tema e stampa sono nostri.

La validazione della 004 si estende con il controllo dei campi letti dalle `Query` (codice `unknown-field`) e con `PlaceMap`. `library.json` si rigenera dalla libreria nostra, così il compositore e il renderer usano un solo contratto.

Lo sfondo della mappa viene da Geoapify (tessere raster dello stile `positron`, dati OpenStreetMap). È spento per impostazione predefinita, si accende con variabili d'ambiente dell'actor e ha un tetto giornaliero di crediti condiviso fra tutte le run, contato in uno store con nome sull'account del gestore. Se una di queste condizioni manca, la mappa usa lo sfondo neutro, senza chiamate (research R7–R9).

La pipeline aggiunge la fase 7 (rendering) e scrive nel log peso e impaginazione usata. Un comando locale scrive l'anteprima su file.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules; nel browser ES2020

**Primary Dependencies**: presenti `@openuidev/lang-core` (runtime), `@openuidev/react-lang`, `react`, `react-dom` (sviluppo, solo nel bundle). Nuove di sviluppo: `esbuild` (bundle del browser, già presente come dipendenza indiretta, da dichiarare) e `playwright` 1.63 (test nel browser). `@openuidev/react-ui`, `@openuidev/react-headless` e `zustand` escono dalle dipendenze. Nessuna nuova dipendenza di runtime: lo sfondo si scarica con `fetch` e il contatore usa il client di `apify`.

**Storage**: in lettura e scrittura solo lo store con nome del contatore della mappa (`gmaps-report-usage`, account del gestore). Il documento resta in memoria; il salvataggio è della 006.

**Testing**: Vitest. Test in Node per assemblaggio, formattazione, sicurezza della codifica, potatura, validazione, mappa e contatore, con `fetch` e store simulati. Test nel browser con Playwright e Chromium senza rete (`page.route` che blocca tutto) sulle pagine generate dalle fixture: sezioni visibili, zero richieste, zero errori, testi ostili, larghezze 360 e 1.280 px.

**Target Platform**: container Apify (`apify/actor-node:22`) per il rendering; per la pagina i browser moderni e l'iframe della console Apify.

**Project Type**: modulo interno dell'actor (`src/render/`), codice del browser (`src/render/browser/`) costruito con esbuild in `dist/report-app.js`, più modifiche a `src/compose/`, `src/modules/` e `src/pipeline.ts`.

**Performance Goals**: `renderReport` sotto 2 s con 2.000 attività senza sfondo (SC-005); pagina leggibile in meno di 3 s.

**Constraints**: documento < 2 MB con 100 attività e < 5 MB con 2.000 (SC-004); codice del browser ≤ 1 MB; sfondo ≤ 24 tessere (6 crediti, circa 300–500 KB); nessuna richiesta all'apertura; render deterministico.

**Scale/Scope**: fino a 2.000 attività; 15 componenti (14 della 004 più `PlaceMap`); testi fissi in italiano e inglese.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | I segnaposto sono sostituiti in Node con i valori dei risultati (A1.5). Le barre "Altre" sono una somma fatta dal codice. Il formato dei numeri è dichiarato dai moduli. L'LLM non vede nulla di nuovo: il prompt dei componenti cresce solo con `PlaceMap` | ✅ |
| II. Validare prima, addebitare dopo | Il rendering parte solo da una composizione validata. Nessun addebito. Un errore del renderer porta alla riserva o a un errore chiaro prima di qualsiasi evento a pagamento (010) | ✅ |
| III. Dati estratti non fidati | Ogni valore è inserito da React come testo. Il markdown ridotto non accetta HTML grezzo né immagini. I collegamenti sono solo http/https con `rel="noopener noreferrer nofollow"`. Il JSON incorporato è codificato contro `</script>` e `<!--`. La CSP vieta tutto tranne gli inline del documento e le immagini `data:`. Al fornitore della mappa va solo l'area | ✅ |
| IV. Test sui dati reali | Pagine generate dalle due fixture reali e da un dataset ostile, verificate nel browser senza rete. LLM e servizio di mappe sempre simulati | ✅ |
| V. Moduli piccoli, catalogo esplicito | Il formato dei numeri è un'aggiunta compatibile alle dichiarazioni. La riserva usa `PlaceMap` per ogni tabella con `lat`/`lng`, così i moduli futuri la ottengono senza codice nuovo | ✅ |
| VI. Costi prevedibili | Lo sfondo è spento per impostazione predefinita e ha un tetto giornaliero di crediti, con prenotazione prima della chiamata. Il costo per report (≤ 6 crediti) è dentro la quota gratuita | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: la sostituzione della libreria `react-ui` con componenti nostri è giustificata dal peso (R1) e dal controllo su sicurezza e formattazione; il contratto verso il compositore non cambia, salvo `PlaceMap`. ✅

## Project Structure

### Documentation (this feature)

```text
specs/005-report-rendering/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── render.md
└── tasks.md             # da /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── pipeline.ts                  # + fase 7: renderReport, log di peso e impaginazione
├── main.ts                      # metadati della run; avviso "non implementato" solo per la fase 8
├── modules/
│   ├── types.ts                 # + format su MetricDeclaration e ColumnDeclaration
│   └── leads/index.ts           # + format per metriche e colonne numeriche
├── compose/
│   ├── layout/validate.ts       # + unknown-field (campi letti), PlaceMap
│   ├── layout/fallback.ts       # + PlaceMap per le tabelle con lat/lng
│   ├── layout/fields.ts         # campi disponibili per chiave (tabelle, aggregati, metriche, note)
│   └── openui/library.json      # rigenerato dalla libreria nostra
└── render/
    ├── index.ts                 # API pubblica (contracts/render.md)
    ├── render.ts                # renderReport: orchestrazione e ripiego sulla riserva
    ├── program.ts               # potatura, segnaposto, annotazione dei formati
    ├── format.ts                # formattazione per tipo e lingua (Node e browser)
    ├── embed.ts                 # raccolta dei dati usati, codifica sicura
    ├── document.ts              # assemblaggio HTML, CSP
    ├── texts.ts                 # testi fissi it/en
    ├── map/
    │   ├── tiles.ts             # area, zoom, elenco delle tessere (Web Mercator)
    │   ├── geoapify.ts          # download con timeout, tutto o niente
    │   ├── usage.ts             # contatore giornaliero dei crediti (store del gestore)
    │   └── config.ts            # variabili d'ambiente, valori predefiniti
    └── browser/                 # codice della pagina (bundle esbuild)
        ├── main.tsx             # avvio, toolProvider get_report_data, error boundary
        ├── library.ts           # createLibrary con i 15 componenti
        ├── components/          # Card, Stack, TextContent, Table, charts, PlaceMap…
        ├── markdown.tsx         # markdown ridotto → elementi React
        └── theme.css
scripts/
├── build-openui-spec.ts         # genera library.json dalla libreria nostra
├── build-report-app.ts          # esbuild → dist/report-app.js (+ css)
└── render-preview.ts            # anteprima dalle fixture → out/preview-*.html
test/render/                     # test in Node e nel browser
```

**Structure Decision**: un solo progetto; il codice del browser vive in `src/render/browser/` con un proprio `tsconfig` (DOM, JSX) ed è escluso dalla build `tsc` dell'actor. `npm run build` esegue prima `build-report-app` e poi `tsc`; i test generano il bundle una volta nel `globalSetup` di Vitest.

## Complexity Tracking

| Scelta | Perché serve | Alternativa più semplice scartata perché |
|---|---|---|
| Componenti nostri al posto di `@openuidev/react-ui` | Peso (3,4 MB contro < 1 MB), formattazione per colonna, ordinamento, markdown sicuro, tema | La libreria pronta non si riduce (nessun tree shaking con `extend/remove`) e non permette di formattare le celle per tipo |
| Contatore dei crediti in uno store del gestore | Marco non vuole costi per la mappa finché il servizio non ha entrate stabili; il tetto deve valere fra tutte le run e tutti gli account | Affidarsi al blocco del piano gratuito di Geoapify: non è documentato cosa succede oltre la quota |
| Test nel browser con Playwright | Sicurezza (SC-002), assenza di rete (SC-001) e impaginazione (SC-006) si verificano solo eseguendo la pagina | Test solo in Node con un DOM simulato: non applica la CSP e non misura il layout |
