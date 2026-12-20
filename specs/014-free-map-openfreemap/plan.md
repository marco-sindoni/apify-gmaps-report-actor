# Implementation Plan: Mappa del report gratuita con OpenFreeMap

**Branch**: `claude/project-thread-2esa6d` (cartella `specs/014-free-map-openfreemap`) | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'ok di Marco

## Summary

Durante la run l'actor scarica da OpenFreeMap le tessere vettoriali dell'area delle mappe (di solito 2–6, al massimo 24), le disegna **in un solo SVG** con strade, acqua, verde e nomi nello stile chiaro Positron, e lo incorpora nel report come immagine. Il report resta un unico file senza rete, la mappa resta nitida all'ingrandimento, e un SVG caricato come immagine non può eseguire niente, anche se un nome di OpenStreetMap fosse ostile.

- **Condizioni d'uso** (research R1): le condizioni di OpenFreeMap, aggiornate il 19 dicembre, vietano la raccolta automatica **salvo i download offline** entro 3.000 tessere, 50 MB, 4 richieste in parallelo e con uno User-Agent che identifica l'app. Ogni run è un download offline piccolo voluto dal cliente: stiamo ben dentro i limiti (≤ 24 tessere, 4 in parallelo, User-Agent `gmaps-market-report/<versione>`). È una nostra lettura: propongo che Marco mandi una breve email di conferma prima della pubblicazione (bozza pronta nell'implementazione); se dicessero di no, `REPORT_MAP_TILES=off` spegne la mappa.
- **Accesa per impostazione** (decisione di Marco), spegnibile con `REPORT_MAP_TILES=off`.
- **Via Geoapify**: chiave, contatore giornaliero dei crediti, token del gestore, tetto, store `gmaps-report-usage`, `docs/geoapify-richiesta.md`.
- **Riserva**: sfondo neutro con nota se OpenFreeMap è lento (20 s in tutto), in errore, risponde in modo inatteso, o se l'SVG supera 700 KB anche col dettaglio ridotto.
- **Tessere vere per i test** (R10): il cloud non raggiunge OpenFreeMap, quindi le scarico con una run di un actor temporaneo su Apify (meno di 0,01 $, **serve il tuo ok**) o le scarichi tu dal computer con un comando.

Costo della mappa: zero. Tempo aggiunto alla run: di solito sotto 2 s, al massimo 20 s come oggi.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules.

**Primary Dependencies**: nuove `@mapbox/vector-tile` 3.x e `pbf` 5.x (BSD-3, pure JS, solo lato Node). Tolta nessuna dipendenza (il contatore usava `apify`, che resta).

**Storage**: nessuno. Sparisce lo store `gmaps-report-usage`.

**Testing**: Vitest con tessere vere salvate (`test/fixtures/map-tiles/`, Milano e New York) e tessere sintetiche (ostili, corrotte, vuote) generate con `pbf`; `fetch` simulato per errori, lentezza, TileJSON inatteso; test nel browser (Playwright) per allineamento, nitidezza a 2×, nessuna richiesta di rete, nomi ostili.

**Target Platform**: container Apify (`apify/actor-node:22`); pagina nei browser moderni, anche su telefono.

**Project Type**: modifica di `src/render/map/` e di `MapStage.tsx`; piccoli cambi in `src/render/types.ts`, `render.ts`, `texts.ts`, `src/main.ts`, `src/pipeline.ts` (riga del log).

**Performance Goals**: decodifica e disegno di 24 tessere sotto 1 s; documento di 100 attività sotto 2 MB.

**Constraints**: nessuna richiesta all'apertura del report (CSP invariata, `img-src data:`); a OpenFreeMap solo livello e numeri delle tessere; nessun test usa la rete.

**Scale/Scope**: una richiesta TileJSON + 2–24 tessere per run con mappa.

## Constitution Check

| Principio | Esito |
|---|---|
| I. Calcolo nel codice, LLM sul minimo | OK. Nessun cambio all'LLM; il disegno è codice deterministico. |
| II. Validare prima, addebitare dopo | OK. La mappa non cambia validazione né addebiti; un errore della mappa non fa fallire la run. |
| III. Dati estratti non fidati | OK. I nomi di OpenStreetMap sono trattati come non fidati: escape XML, caratteri di controllo tolti, lunghezza limitata, e l'SVG entra come immagine, che non esegue script. Test con nomi ostili. Il TileJSON è validato (host e forma dell'URL fissi). |
| IV. Test sui dati reali | OK. Tessere vere di OpenFreeMap per le due fixture reali (Milano, New York). |
| V. Moduli piccoli | OK. `map/` diviso in config, sorgente (TileJSON + download), disegno (puro), stile. |
| VI. Costi prevedibili | OK. Costo zero; il README non cambia nei prezzi. |

Vincolo "report autosufficiente, nessuna risorsa esterna": rispettato, lo sfondo è dentro il file.

## Project Structure

### Documentation (this feature)

```text
specs/014-free-map-openfreemap/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/basemap.md
└── tasks.md            # dopo l'ok al piano
```

### Source Code

```text
src/render/map/
├── config.ts        # cambia: solo l'interruttore, accesa per impostazione
├── basemap.ts       # cambia: createMapDeps, prepareBasemap (TileJSON → tessere → disegno → riserva)
├── openfreemap.ts   # nuovo: TileJSON validato, download (4 in parallelo, tempi, pesi), User-Agent
├── draw.ts          # nuovo: tessere decodificate → SVG (proiezione, taglio, semplificazione, etichette)
├── style.ts         # nuovo: colori e larghezze Positron, classi per livello di dettaglio
├── labels.ts        # nuovo: posa delle etichette e controllo delle sovrapposizioni
├── tiles.ts         # cambia poco: planTiles resta; nuova funzione per le tessere al livello di download
├── projection.ts    # invariato
├── geoapify.ts      # tolto
└── usage.ts         # tolto
src/render/browser/components/MapStage.tsx   # una sola <image>, riquadro dal basemap, attribuzione da texts
src/render/types.ts, render.ts, texts.ts      # Basemap, motivi, attribuzione it/en
src/main.ts, src/pipeline.ts                  # configurazione e riga del log
scripts/fetch-map-fixtures.ts                 # nuovo: scarica le tessere delle fixture (anche su Apify)
scripts/render-preview.ts                     # --map-fixtures al posto di --real-tiles
test/fixtures/map-tiles/{milano,newyork}/     # tessere vere + TileJSON
test/render/map/                              # config, openfreemap, draw, labels, basemap; tolto usage
test/render/browser/                          # mappa con sfondo vettoriale
docs/: sviluppo.md, lancio.md, requisiti.md (O11), stato-progetto.md, openfreemap-uso.md (bozza email); tolto geoapify-richiesta.md
README.md (crediti e una riga nella Privacy), CLAUDE.md (regola sulla mappa)
```

## Fasi

1. **Tessere dei test**: script `fetch-map-fixtures.ts`; esecuzione su Apify con il tuo ok (o sul tuo computer); tessere nel repository. Misura dei pesi reali per confermare i tetti di R6.
2. **Configurazione e sorgente**: `config.ts`, `openfreemap.ts`, test di errori, tempi e TileJSON ostile.
3. **Disegno**: `style.ts`, `draw.ts`, `labels.ts`, test su tessere vere (peso, strati presenti, determinismo) e ostili.
4. **Integrazione**: `basemap.ts`, tipi, `MapStage.tsx`, testi, log; test nel browser.
5. **Pulizia**: via Geoapify da codice e documenti; README, `docs/`, `CLAUDE.md`.
6. **Verifica**: anteprime di Milano e New York come artifact per il telefono; run reale su Apify con 2 domande (meno di 0,02 $) solo con il tuo ok; PR verso `main`.

## Rischi

- **OpenFreeMap non ammette questo uso**: la lettura di R1 è prudente ma non confermata. Mitigazione: email prima della pubblicazione, interruttore.
- **SVG troppo pesante nei centri densi**: mitigato dai tre livelli di dettaglio; i tetti si confermano con le tessere vere nella fase 1.
- **Etichette meno curate di una mappa professionale**: niente font incorporati né algoritmi di posa complessi; obiettivo leggibilità (SC-005, giudizio di Marco sulle anteprime).
- **OpenFreeMap chiude o cambia formato**: sfondo neutro automatico; si potrà ospitare le tessere da sé con i file pubblici del pianeta, fuori da questa spec.
