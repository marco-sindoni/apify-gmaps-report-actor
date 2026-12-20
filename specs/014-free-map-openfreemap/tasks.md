# Tasks: Mappa del report gratuita con OpenFreeMap

**Input**: documenti in `specs/014-free-map-openfreemap/` (spec, plan, research, data-model, contracts/basemap.md, quickstart)

**Status**: Approvato (2026-12-20); implementazione in corso

**Tests**: richiesti (spec FR-013, SC-003, SC-006, SC-007; costituzione IV). Nessun test usa la rete: le tessere vere sono salvate nel repository. Le uniche azioni a pagamento sono T003 (run temporanea su Apify per le tessere, < 0,01 $, ok di Marco del 2026-12-20) e T040 (run reale con 2 domande, < 0,02 $, serve un nuovo ok).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup e tessere vere

- [ ] T001 Aggiungere `@mapbox/vector-tile` 3.x e `pbf` 5.x con npm ≥ 11; `npm run check` verde
- [ ] T002 `scripts/fetch-map-fixtures.ts`: per le fixture di Milano e New York calcola il riquadro con `mapPoints` + `planTiles` (come la pipeline, punti dei lead e celle delle zone della 007), scarica TileJSON e tessere al livello `min(zoom, 14)` con 4 richieste in parallelo e lo User-Agent dell'actor, scrive `test/fixtures/map-tiles/<fixture>/{tilejson.json,<z>-<x>-<y>.pbf}`; opzione `--on-apify --confirm-paid-run` che fa lo stesso in un actor temporaneo privato (come `scripts/schema-probe.ts`), legge i file dal suo store e cancella l'actor
- [ ] T003 Eseguire `NODE_USE_ENV_PROXY=1 npx tsx scripts/fetch-map-fixtures.ts --on-apify --confirm-paid-run` (ok di Marco del 2026-12-20, < 0,01 $); controllare che le tessere si decodifichino e annotare numero, pesi e versione in `research.md` R6/R10. Se la run non riesce: chiedere a Marco di eseguire lo script dal suo computer
- [ ] T004 Misurare con un prototipo di disegno (anche grezzo) il peso dell'SVG su Milano e New York e confermare o abbassare i tetti di R6 (700 KB, livelli di dettaglio); aggiornare `research.md` se cambiano

## Phase 2: Fondamenta (bloccano tutte le storie)

- [ ] T005 `src/render/types.ts`: nuovi `MapConfig`, `MapDeps`, `Basemap` e `BasemapNeutralReason` di data-model.md; `RenderedReport.basemap` senza `credits`; `BASEMAP_NOTED_REASONS` = `provider-error`, `too-heavy`
- [ ] T006 [P] `src/render/map/config.ts`: `readMapConfig` accesa per impostazione, `off` spegne, valore non valido spegne con problema, variabili Geoapify ignorate con problema (contracts/basemap.md)
- [ ] T007 [P] Test in `test/render/map/config.test.ts`: assente, vuota, `on`, `ON `, `off`, `of` (non valida), variabili Geoapify presenti; i problemi non contengono valori
- [ ] T008 `src/render/map/tiles.ts`: `fetchTilesFor(plan)` che dal riquadro di `planTiles` ricava le tessere al livello `min(zoom, 14)`, al massimo `MAP_MAX_TILES`; tolta `tileCredits`; test in `tiles.test.ts` (riquadro a 16 → tessere a 14 che lo coprono; riquadro a 12 → tessere a 12)

## Phase 3: User Story 1 - Lo sfondo vero nel report (P1) 🎯 MVP

**Goal**: dalle tessere un SVG con strade, acqua, verde e nomi, nel riquadro della mappa.

**Independent Test**: con le tessere salvate, il report di Milano ha lo sfondo incorporato con gli strati attesi, i punti allineati e l'attribuzione.

### Tests

- [ ] T009 [P] [US1] `test/render/map/draw.test.ts` su tessere vere di Milano e New York: SVG valido (parse XML), contiene acqua, verde, strade di almeno 3 classi, nomi di quartieri noti (per esempio "Brera" o "Navigli" a Milano, un quartiere di Manhattan a New York), peso sotto il tetto, stesso risultato a ogni esecuzione
- [ ] T010 [P] [US1] Nello stesso file: proiezione: un incrocio noto (coordinate da OpenStreetMap) cade entro 2 px dalla strada disegnata nel riquadro; le geometrie sono tagliate ai bordi con il margine
- [ ] T011 [P] [US1] `test/render/map/labels.test.ts`: nessuna etichetta sovrapposta a un'altra; i nomi delle strade non sono capovolti; un tratto più corto del nome non ha etichetta; ordine città → quartieri → strade → acqua
- [ ] T012 [P] [US1] `test/render/map/basemap.test.ts` (riscritto): `prepareBasemap` con `fetch` che legge le tessere salvate → `kind: 'tiles'` con riquadro e immagine `data:image/svg+xml;base64`; mappe di lead e zone nello stesso report → una sola serie di download e un solo sfondo
- [ ] T013 [P] [US1] `test/render/browser/map.test.ts` e `zone-map.test.ts`: con lo sfondo vettoriale i punti e le celle sono sopra l'immagine nelle posizioni attese, l'attribuzione è visibile in italiano e in inglese, a 2× l'immagine resta vettoriale (`<image>` con SVG, nessuna PNG)
- [ ] T014 [P] [US1] `test/render/browser/offline.test.ts`: con lo sfondo vero, nessuna richiesta di rete all'apertura (SC-007)

### Implementation

- [ ] T015 [P] [US1] `src/render/map/style.ts`: colori Positron e larghezze per classe di strada e livello, cosa entra in ogni livello di dettaglio (research R5, R6)
- [ ] T016 [US1] `src/render/map/draw.ts`: `drawBasemap(tiles, frame, detail)`: proiezione delle coordinate della tessera nel riquadro, taglio, semplificazione Douglas-Peucker 0,5 px, arrotondamento 0,1 px, scarto dei poligoni minuscoli, ordine degli strati (contracts/basemap.md)
- [ ] T017 [US1] `src/render/map/labels.ts`: etichette di luoghi, strade (lungo la linea, `textPath`) e acqua con controllo delle sovrapposizioni; nomi con escape XML, senza caratteri di controllo, al più 60 caratteri
- [ ] T018 [US1] `src/render/map/basemap.ts`: `prepareBasemap` (TileJSON → tessere → decodifica → disegno con dettaglio 1/2/3 → riserva) e `createMapDeps`
- [ ] T019 [US1] `src/render/browser/components/MapStage.tsx`: riquadro da `basemap.origin/width/height`, una sola `<image>`, attribuzione da `texts`
- [ ] T020 [P] [US1] `src/render/texts.ts`: `mapAttribution` in italiano e inglese (research R2); test in `texts.test.ts` che ogni lingua l'abbia
- [ ] T021 [US1] `src/render/render.ts`, `src/main.ts`, `src/pipeline.ts`: nuova configurazione e dipendenze, problemi di configurazione nel log, riga del log senza crediti; `npm run check` verde

**Checkpoint**: report di Milano e New York con lo sfondo vero dalle tessere salvate.

## Phase 4: User Story 2 - Gratis, senza account, con interruttore (P1)

**Goal**: nessuna traccia di Geoapify; mappa accesa per impostazione, spegnibile.

**Independent Test**: senza variabili la mappa c'è; con `off` zero richieste e sfondo neutro senza nota.

- [ ] T022 [P] [US2] Test in `basemap.test.ts`: `REPORT_MAP_TILES=off` → `createMapDeps` non crea niente, `neutral('disabled')`, `fetch` mai chiamato, nessuna nota
- [ ] T023 [US2] Togliere `src/render/map/geoapify.ts`, `src/render/map/usage.ts`, `test/render/map/usage.test.ts`, la parte Geoapify di `test/render/map/fakes.ts` e ogni riferimento (`MAP_ENV.apiKey`, `usageToken`, `dailyCredits`, store `gmaps-report-usage`); `grep -ri geoapify src test scripts` vuoto
- [ ] T024 [US2] `scripts/render-preview.ts`: `--map-fixtures` (sfondo dalle tessere salvate, senza rete) al posto di `--real-tiles`; commento in testa aggiornato

## Phase 5: User Story 3 - OpenFreeMap non risponde (P1)

**Goal**: sfondo neutro con nota, mai una run fallita o troppo lunga.

**Independent Test**: con `fetch` simulato in errore, lento, corrotto o inatteso, report con sfondo neutro e nota, entro il tempo massimo.

- [ ] T025 [P] [US3] `test/render/map/openfreemap.test.ts`: TileJSON con host diverso, schema `http`, versione con caratteri strani, `{z}` mancante, JSON non valido → `provider-error`; tessera 404, tessera > 1 MB, totale > 8 MB, tessera non decodificabile, una tessera lenta oltre 10 s, totale oltre 20 s (timer finti) → `provider-error`; al più 4 richieste contemporanee; User-Agent presente; nessun errore contiene l'URL completo
- [ ] T026 [P] [US3] Test in `basemap.test.ts`: SVG oltre il tetto anche al dettaglio 3 (tetto abbassato nel test) → `too-heavy` con nota; tetto superato solo al dettaglio 1 → dettaglio 2 usato
- [ ] T027 [P] [US3] Test della pipeline (`test/output/` o `test/render/render.test.ts`): con il servizio in errore la run consegna il report con la nota `map-basemap-unavailable` nella lingua del report e gli stessi addebiti
- [ ] T028 [US3] `src/render/map/openfreemap.ts`: `readTileSource` (validazione TileJSON), download tutto-o-niente con 4 in parallelo, tempi, tetti di peso, User-Agent `gmaps-market-report/<versione> (Apify Actor)` con la versione da `package.json` o `ACTOR_BUILD_NUMBER`

## Phase 6: User Story 4 - Nomi ostili (P2)

- [ ] T029 [P] [US4] Helper di test che scrive una tessera MVT sintetica con `pbf` (pochi strati, nomi scelti) in `test/render/map/mvt.ts`
- [ ] T030 [P] [US4] `test/render/map/draw.test.ts`: nomi `<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`, `</svg><script>`, `&amp;`, virgolette, caratteri di controllo, 500 caratteri → SVG valido, nessun elemento `script`/`foreignObject`/attributo `on*`, testo letto identico (tranne controllo e taglio)
- [ ] T031 [P] [US4] `test/render/browser/hostile.test.ts`: report con lo sfondo dalla tessera ostile → zero script eseguiti, zero elementi aggiunti (SC-006)

## Phase 7: Documenti e pulizia

- [ ] T032 [P] `README.md`: crediti della mappa (OpenFreeMap, OpenMapTiles, OpenStreetMap) e nella sezione Privacy una riga: per lo sfondo della mappa l'actor scarica da OpenFreeMap solo i numeri delle tessere dell'area, nessun dato del cliente o delle attività
- [ ] T033 [P] `docs/sviluppo.md` (variabili della mappa: solo `REPORT_MAP_TILES`), `docs/lancio.md` (niente variabili Geoapify; email a OpenFreeMap prima di pubblicare), `docs/requisiti.md` O11 (OpenFreeMap, accesa, fatta dalla 014), `CLAUDE.md` (regola sulla mappa e comando delle anteprime)
- [ ] T034 [P] `docs/openfreemap-uso.md`: bozza dell'email a info@openfreemap.org (in inglese, con spiegazione in italiano per Marco): uso descritto, limiti rispettati, domanda di conferma; togliere `docs/geoapify-richiesta.md`
- [ ] T035 Telemetria e Privacy (FR-012): verificare che il record v1 resti valido (solo `kind`), che i codici tolti non compaiano più e che la sezione Privacy del README corrisponda; test esistenti della telemetria verdi
- [ ] T036 `docs/stato-progetto.md`: riga 014, decisione sulla mappa (OpenFreeMap al posto di Geoapify), "In sospeso" senza Geoapify
- [ ] T037 Controllo dei pesi: test di performance esistenti (`test/render/performance.test.ts`) con lo sfondo vero dalle tessere salvate: sotto 2 MB con 100 attività, sotto 5 MB con 2.000, disegno sotto 1 s (SC-003)

## Phase 8: Verifica e PR

- [ ] T038 `npm run check` completo verde
- [ ] T039 Anteprime di Milano (italiano) e New York (inglese) con `--map-fixtures`, pubblicate come artifact per il telefono di Marco (SC-005)
- [ ] T040 Run reale su Apify con 2 domande (una con lead, una con zone), < 0,02 $, **solo con un nuovo ok di Marco**: sfondo scaricato davvero da OpenFreeMap dentro Apify (SC-001); risultati in `docs/run-reali-014.md`
- [ ] T041 PR verso `main` con riepilogo e anteprime allegate; merge solo con l'ok di Marco

## Dipendenze

- Phase 1 → Phase 2 → Phase 3 (MVP). Phase 4, 5, 6 dopo T018; dentro ogni fase i task [P] vanno in parallelo.
- T003 serve a T009–T014, T037, T039. Se T003 non riesce, i test di disegno partono con tessere sintetiche (T029) e quelle vere arrivano appena Marco esegue lo script.
- Phase 7 dopo Phase 4 (pulizia Geoapify). Phase 8 alla fine.
