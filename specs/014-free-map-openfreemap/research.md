# Research: Mappa del report gratuita con OpenFreeMap

Data: 2026-12-20. Fonti lette dal repository pubblico di OpenFreeMap (`hyperknot/openfreemap`, cartella `website/content`) e da quello degli stili (`hyperknot/openfreemap-styles`), perché `openfreemap.org` e `tiles.openfreemap.org` non sono raggiungibili dall'ambiente cloud.

## R1. Condizioni d'uso di OpenFreeMap (aggiornate il 19 dicembre 2026)

**Fatti**:

- Servizio gratuito, "così com'è", senza garanzie; può essere interrotto senza preavviso (annunci sul blog).
- Nella sezione "User Conduct" è vietato "raccogliere dati dal servizio in modo automatico, **salvo i download offline** descritti sotto".
- Download offline ammessi se ogni download è: al massimo **3.000 tessere e 50 MB**, con al massimo **4 richieste in parallelo**, con uno **User-Agent unico che identifica l'app**. Per altro, scrivere a info@openfreemap.org.
- Privacy: nessun cookie, niente IP nei log di accesso; nell'URL della tessera c'è solo l'area mostrata.

**Decisione**: trattiamo ogni run come un **download offline** di un'area piccola, voluto dal cliente che lancia la run: il report è proprio una mappa da leggere offline. Rispettiamo tutti i limiti con margine: al massimo **24 tessere** per run (contro 3.000), **4 richieste in parallelo**, User-Agent `gmaps-market-report/<versione> (Apify Actor)`, nessun dato del cliente.

**Da segnalare a Marco**: la nostra lettura è ragionevole, ma è un'interpretazione. Proposta: prima della pubblicazione Marco manda una breve email a info@openfreemap.org che descrive l'uso (bozza in `docs/openfreemap-uso.md`, scritta nell'implementazione). Non blocca il lavoro: se rispondessero di no, l'interruttore spegne la mappa senza nuovo codice.

**Alternative scartate**: scaricare il pianeta (PMTiles, ~90 GB) e servirlo noi: costoso e fuori scopo. Overpass: il server pubblico sconsiglia l'uso commerciale.

## R2. Attribuzione

**Fatto**: testo richiesto per i client diversi da MapLibre: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap". Le parti OpenMapTiles e OpenStreetMap sono obbligatorie per licenza, OpenFreeMap è facoltativa ma gradita.

**Decisione**: sotto ogni mappa con sfondo vero, in inglese "OpenFreeMap © OpenMapTiles · Data from OpenStreetMap", in italiano "OpenFreeMap © OpenMapTiles · Dati da OpenStreetMap" (regola di Marco: ogni testo del report nella sua lingua; i nomi restano). Testo, non link (il report non ha link verso servizi della mappa). Nel README una riga nei crediti.

## R3. Tessere: formato, versione, livelli di dettaglio

**Fatti**: tessere vettoriali Mapbox Vector Tile (protobuf), schema OpenMapTiles invariato, livello massimo 14 (oltre si ingrandisce la 14). `https://tiles.openfreemap.org/planet` restituisce un TileJSON con l'URL delle tessere di una versione precisa (`/planet/<versione>/{z}/{x}/{y}.pbf`); le versioni inesistenti vengono servite come l'ultima.

**Decisione**:

- Una richiesta al TileJSON, poi tutte le tessere dall'URL **di quella versione**: un report non mescola versioni (caso limite della spec). L'URL del TileJSON è non fidato: accettiamo solo `https://tiles.openfreemap.org/planet/<versione>/{z}/{x}/{y}.pbf` con versione `[A-Za-z0-9_.-]+`; altrimenti sfondo neutro.
- **Inquadratura invariata**: `planTiles` (005) continua a scegliere livello (9–16) e area del riquadro. Le tessere si scaricano al livello `min(livello del riquadro, 14)` per l'area del riquadro: con il riquadro a 15–16 bastano di solito 2–6 tessere.
- Massimo 1 MB per tessera e 8 MB in totale scaricati; risposta non decodificabile = sfondo neutro.

## R4. Disegno: SVG costruito nel codice, incorporato come immagine

**Decisione**: dalle tessere costruiamo in Node **un solo SVG** grande quanto il riquadro della mappa, alle coordinate in pixel del riquadro, e lo incorporiamo come `data:image/svg+xml;base64,...` nell'`<image>` che oggi mostra le tessere PNG (`MapStage.tsx`).

Perché:

- **Nitido all'ingrandimento** (FR-003): un SVG si ridisegna a ogni scala, le PNG si sgranano.
- **Sicuro per costruzione** (FR-010): un SVG caricato come immagine non esegue script e non carica risorse esterne in nessun browser; in più ogni nome viene comunque scritto con escape XML, perché serve anche a tenere il file valido. La CSP ammette già `img-src data:`.
- **Niente dipendenze native**: niente rasterizzazione nel container (MapLibre Native, canvas), solo stringhe.
- La pagina cambia pochissimo: un'immagine al posto di una griglia di immagini.

**Alternative scartate**: rasterizzare in PNG con MapLibre Native o `@napi-rs/canvas` (binari nativi, PNG più pesanti a parità di nitidezza, sgranate a 2×); SVG inserito nel DOM come elementi React (più codice nella pagina, nessun vantaggio).

## R5. Cosa si disegna e con che stile

**Decisione**: colori presi dallo stile **Positron** di OpenFreeMap (licenza BSD, derivato da CartoDB), lo stesso aspetto chiaro di oggi con Geoapify:

| Strato OpenMapTiles | Cosa | Colore |
|---|---|---|
| sfondo | terra | `rgb(242,243,240)` |
| `landcover` (wood, grass), `park` | verde | `rgb(220,224,220)` / `rgb(230,233,229)` |
| `water` | mare, laghi, fiumi larghi | `rgb(194,200,202)` |
| `waterway` | fiumi e canali | `hsl(195,17%,78%)` |
| `transportation` | strade per classe: motorway/trunk, primary/secondary, tertiary, minor/service; ferrovie sottili | bordo `rgb(213,213,213)`, interno `#fff`, minori `hsl(0,0%,88%)` |
| `transportation_name` | nomi delle strade principali (motorway…tertiary) lungo la strada | `rgb(117,129,145)` con alone chiaro |
| `place` | quartieri, località, città | `rgb(117,129,145)` |
| `water_name` | nomi di mare, laghi, fiumi | `rgb(157,169,177)` |

Esclusi: edifici, punti di interesse, numeri civici, confini (fuori scopo della spec).

Larghezza delle strade in pixel secondo classe e livello del riquadro. Nomi in `name` (nome locale), massimo 60 caratteri, caratteri di controllo tolti. Etichette posate in ordine di importanza (città → quartieri → strade → acqua) con un controllo di sovrapposizione a rettangoli; i nomi delle strade seguono la linea (`textPath`), girati se andrebbero capovolti, solo se il tratto è più lungo del nome. Carattere: `system-ui, sans-serif` (nessun font incorporato).

## R6. Peso dello sfondo

**Decisione**: tetto **700 KB** di SVG (circa 930 KB in base64), così il documento di 100 attività (oggi circa 0,8 MB) resta sotto 2 MB anche con due mappe, perché lo sfondo è **uno solo** per tutte le mappe del report (come oggi).

Per stare nel tetto: coordinate arrotondate a 0,1 px, linee semplificate (Douglas-Peucker, 0,5 px), poligoni sotto 4 px² scartati, tutto tagliato ai bordi del riquadro con un margine. Se non basta, tre livelli di dettaglio in ordine: (1) tutto; (2) senza strade minori, ferrovie e i loro nomi; (3) solo strade principali, acqua, verde e nomi dei luoghi. Oltre il livello 3: sfondo neutro con motivo `too-heavy` e la nota.

Da misurare nell'implementazione sulle tessere vere di Milano e Manhattan; il tetto può scendere se c'è margine.

## R7. Librerie

**Decisione**: `@mapbox/vector-tile` 3.x (BSD-3, ESM con tipi) e `pbf` 5.x (BSD-3) per leggere le tessere. Nessuna libreria per l'SVG (stringhe) né per la semplificazione (Douglas-Peucker in ~30 righe). Si aggiungono con npm ≥ 11. Codice solo in Node: il pacchetto della pagina non cresce.

## R8. Tempi, errori e cortesia verso il servizio

- Tempi invariati: 10 s per richiesta, **20 s in totale** per TileJSON + tessere (SC-004).
- Tutto o niente: una tessera mancante, lenta, troppo grande o illeggibile porta allo sfondo neutro `provider-error`, mai a buchi.
- Una tessera si scarica una sola volta per run (un solo sfondo per tutte le mappe).
- Nessun nuovo tentativo dopo un errore: un servizio gratuito non va martellato e la riserva c'è già.

## R9. Configurazione

- `REPORT_MAP_TILES`: assente o `on` = accesa (decisione di Marco), `off` = spenta senza nessuna richiesta. Un valore diverso spegne la mappa e scrive un avviso nel log (un errore di battitura non deve accendere niente di inatteso né rompere la run).
- Tolte: `GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN`, `REPORT_MAP_DAILY_CREDITS`, il contatore `src/render/map/usage.ts` e lo store `gmaps-report-usage`. Se le variabili sono ancora sull'actor, un solo avviso "ignorata" nel log, senza valori.
- Motivi dello sfondo neutro: tolti `not-configured`, `daily-cap`, `usage-unavailable`; aggiunto `too-heavy`. La telemetria registra solo il tipo (`tiles`/`neutral`), che non cambia nome: lo schema v1 della 013 resta valido.

## R10. Tessere vere per i test

Servono tessere vere di Milano e New York nei test (FR-013), ma l'ambiente cloud non raggiunge OpenFreeMap (Marco ha rifiutato di aprirlo).

**Decisione**: uno script `scripts/fetch-map-fixtures.ts` che scarica il TileJSON e le tessere delle due fixture (stessa pianificazione del codice) in `test/fixtures/map-tiles/`, eseguito una volta **in una run di un actor temporaneo su Apify** (raggiungibile dal cloud tramite `api.apify.com`), che salva i file nel suo store; poi li scarico e li metto nel repository. Costo stimato sotto 0,01 $; serve l'ok di Marco. Alternativa senza costo: lo esegue Marco sul suo computer con un comando.

Peso atteso nel repository: qualche MB (tessere al livello 14 di centri densi, 100–500 KB l'una).

## R11. Verifica finale

- Anteprime con lo sfondo vero dalle tessere salvate (`scripts/render-preview.ts --map-fixtures`), pubblicate come artifact per il telefono di Marco (SC-005). Gratis.
- Una run reale su Apify con poche domande (`scripts/real-runs.ts --confirm-paid-run <n>`), solo con l'ok di Marco, per vedere lo sfondo scaricato davvero da OpenFreeMap dentro Apify (SC-001). Stima sotto 0,02 $.
