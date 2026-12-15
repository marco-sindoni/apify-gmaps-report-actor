# Research: Rendering del report

Data: 2026-12-15. Misure fatte sul branch con esbuild 0.25 e le versioni installate (`@openuidev/react-lang` 1.3.0, `@openuidev/react-ui` 0.20.3, React 19).

## R1. Libreria dei componenti: nostra, non `@openuidev/react-ui`

- **Decision**: componenti React nostri, registrati con `createLibrary`/`defineComponent` di `@openuidev/react-lang`, con **gli stessi nomi, argomenti posizionali e proprietà** della libreria ridotta della 004 (Stack, Card, CardHeader, TextContent, Callout, Separator, Table, Col, BarChart, HorizontalBarChart, Series, PieChart, Tabs, TabItem) più `PlaceMap`. `scripts/build-openui-spec.ts` genera `library.json` (schema, radice, prompt) da questa libreria; un test confronta lo schema dei 14 componenti con quello attuale, così il compositore non cambia comportamento.
- **Rationale**: misurato un bundle minimizzato:
  - `react-ui/genui-lib` ridotta con `extend({ components: { remove } })` a 14 componenti: **3.434.886 byte** (949 KB con gzip). La rimozione avviene a runtime, quindi esbuild non può eliminare nulla.
  - `react-lang` + `react-dom` senza componenti: **779.066 byte** (197 KB con gzip).
  - I componenti nostri (SVG per i grafici, tabella, markdown ridotto) aggiungono una stima di 40–80 KB. Il codice totale sta sotto 1 MB e il documento con 100 attività sotto 2 MB (SC-004).
  - Con i componenti nostri controlliamo direttamente il formato per colonna (R3), l'ordinamento sul valore, i collegamenti sicuri (R5), il tetto delle barre (R4) e il tema.
- **Alternatives considered**: importare i singoli componenti di `react-ui`, scartato perché i grafici dipendono comunque dalle librerie pesanti e la formattazione delle celle non è configurabile; Preact al posto di React, scartato per ora perché il guadagno (≈ 150 KB) non serve a rispettare il limite e aggiunge un rischio di compatibilità con `react-lang`; resta un'opzione se il peso cresce.

## R2. Dove si risolvono i segnaposto: in Node

- **Decision**: `renderReport` sostituisce ogni `{{chiave}}` nelle stringhe del programma con il valore formattato (R3) prima di incorporarlo. La sostituzione lavora sull'AST di `lang-core` (solo nei letterali stringa delle proprietà di testo, le stesse controllate dalla 004) e riscrive il letterale con `JSON.stringify`. Un valore mancante o non numerico diventa "—" e produce un avviso nel log (FR-014).
- **Rationale**: il risultato è deterministico e verificabile nei test in Node (SC-003); il browser non deve conoscere i segnaposto; la pagina non contiene la tabella delle metriche se l'impaginazione non la usa.
- **Alternatives considered**: risolverli nel browser con una funzione della libreria (`defineFunction`), scartato perché sposta la verifica in un test nel browser e richiede di incorporare tutte le metriche.

## R3. Formato dei numeri

- **Decision**: nuovo campo `format` in `MetricDeclaration` e `ColumnDeclaration`, con valori `count` (intero, separatore delle migliaia), `rating` (una cifra decimale), `score` (intero), `percent` (valore 0–1 mostrato con `%` e nessun decimale), `decimal` (fino a due decimali), `coordinate` (cinque decimali). Si formatta con `Intl.NumberFormat` sulla lingua del report (`it` → `it-IT`, `en` → `en-US`, altre lingue così come sono, con ripiego su `en-US`), in Node per i segnaposto e nel browser per celle e assi. Per le colonne, `renderReport` annota ogni `Col` il cui dato è `<query>.<campo>` con la proprietà facoltativa `format` del renderer (R6), presa dalla dichiarazione della tabella.
- **Rationale**: lo stesso numero (4,25) va mostrato in modo diverso se è un voto o un punteggio; il tipo è noto solo al modulo. Node 22 ha ICU completo, quindi l'output è stabile nei test.
- **Alternatives considered**: dedurre il formato dal valore (intero o no), scartato perché confonde voti e decimali; valori già formattati nelle righe, scartato perché rompe ordinamento e grafici.

## R4. Grafici con molte categorie

- **Decision**: i componenti a barre ordinano le categorie per valore decrescente quando la serie è una sola, mostrano le prime 15 e sommano le restanti in "Altre (n)" / "Other (n)"; l'altezza è `righe × 28 px + margini`, senza scorrimento interno. La torta mostra al massimo 7 fette più "Altre". La somma si fa nel componente sui valori ricevuti, che sono numeri calcolati dal codice.
- **Rationale**: risolve il problema 4 dello spike; con 38 categorie a New York il grafico resta sotto 500 px.
- **Alternatives considered**: tagliare i dati in `get_report_data`, scartato perché la stessa chiave può servire anche a una tabella che deve restare completa.

## R5. Sicurezza della pagina

- **Decision**:
  - **CSP** nel `<meta http-equiv>`: `default-src 'none'; script-src 'sha256-…'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'`. Lo script inline è autorizzato con il suo hash, calcolato all'assemblaggio. `frame-ancestors` non si può dare in un `<meta>`; non serve, perché la pagina deve potersi incorporare nella console.
  - **Dati e programma** in `<script type="application/json">`, codificati con `JSON.stringify` e poi con `<` → `<`, `>` → `>`, `&` → `&`, U+2028/2029 escapati: nessun valore può chiudere il blocco (FR-016).
  - **Testo**: solo nodi di testo React; nessun `dangerouslySetInnerHTML` nel codice della pagina (controllo con una regola di lint su `src/render/browser/`).
  - **Markdown ridotto** in `TextContent` e `Callout`: grassetto, corsivo, elenchi, paragrafi e collegamenti; niente HTML grezzo, immagini o codice. I collegamenti sono cliccabili solo con `http:`/`https:` e hanno `target="_blank" rel="noopener noreferrer nofollow"`; gli altri restano testo (FR-017).
  - **Celle**: i valori stringa che sono URL http/https nelle colonne `website` diventano collegamenti con le stesse regole; ogni altro valore è testo.
- **Rationale**: principio III e SC-002; l'hash evita `'unsafe-inline'` per gli script.
- **Alternatives considered**: sanitizzare HTML generato con una libreria (DOMPurify), scartato perché non generiamo HTML: React produce solo nodi di testo.

## R6. Contratto con il compositore

- **Decision**: `library.json` contiene lo schema per il compositore (14 componenti + `PlaceMap`, senza la proprietà `format` di `Col`); il renderer usa la stessa libreria con `Col.format` facoltativo, aggiunto solo dall'annotazione di R3. La validazione della 004 si estende con:
  - **`unknown-field`**: per ogni accesso `<query>.<campo>` e per ogni `PlaceMap(<query>)`, il campo deve esistere tra le colonne dichiarate della tabella, tra `key`, `label`, `count` per un aggregato, tra i nomi delle metriche per `<run>.metrics`, tra `code`, `message` per le note. Il messaggio elenca i campi disponibili (al massimo 30, come `MAX_KEYS_IN_MESSAGE`).
  - **`PlaceMap`**: accetta solo una `Query` di una tabella con colonne `lat` e `lng`.
  - **Potatura**: le istruzioni non raggiungibili da `root` restano controllate come oggi per le `Query` e vengono **tolte** dal programma consegnato al renderer (FR-006).
- **Rationale**: chiude i due punti aperti della 004; l'esempio del contratto della 004 con `leads.reviews` diventa un errore intercettato.
- **Alternatives considered**: mostrare comunque le colonne vuote, scartato perché il lettore vedrebbe una tabella rotta.

## R7. Fornitore dello sfondo della mappa: Geoapify, tessere raster

- **Decision**: tessere raster `https://maps.geoapify.com/v1/tile/positron/{z}/{x}/{y}.png?apiKey=…` (256 px, stile chiaro `positron`), scaricate durante la run e incorporate come `data:image/png;base64`. Zoom scelto in modo che l'area dei punti stia in 1.024 × 640 px; al massimo **24 tessere** (6 crediti: 0,25 crediti per tessera); se servono più tessere si scende di zoom fino a 9, sotto si usa lo sfondo neutro. Download in parallelo (al massimo 6 alla volta), timeout di 10 s per tessera e 20 s in tutto, **tutto o niente**: se una tessera manca si usa lo sfondo neutro. Attribuzione sempre visibile sulla mappa: "© OpenStreetMap contributors · © OpenMapTiles · Powered by Geoapify". Nel browser la mappa si può ingrandire fino a 2× sulle stesse tessere; i raggruppamenti si ricalcolano con lo zoom.
- **Rationale**: le tessere hanno una proiezione nota (Web Mercator), quindi i punti si posizionano esattamente; lo stile chiaro pesa poco (stima 10–20 KB per tessera, 250–500 KB in tutto). Il piano gratuito ammette l'uso commerciale con attribuzione; il sito dice che i risultati si possono conservare e ridistribuire.
- **Da confermare con Geoapify prima di accendere la mappa in produzione**: le condizioni d'uso non parlano esplicitamente di conservare le tessere in un file consegnato ai clienti, e per il piano gratuito in produzione citano "alcune limitazioni" non elencate. Lo sfondo resta spento finché Marco non lo accende (R8), quindi la verifica non blocca questa specifica.
- **Alternatives considered**: API delle mappe statiche di Geoapify (un'immagine con centro e zoom), scartata perché l'immagine è unica e la proiezione va ricostruita; tessere di `tile.openstreetmap.org`, vietate per uso offline e ridistribuzione; Stadia Maps e MapTiler, senza uso commerciale nel piano gratuito.

## R8. Interruttore e configurazione

- **Decision**: variabili d'ambiente dell'actor (impostate dal gestore nella console Apify, segrete dove serve), lette una volta per run:
  - `REPORT_MAP_TILES` = `on` | `off` (predefinito `off`).
  - `GEOAPIFY_API_KEY` (segreta).
  - `REPORT_MAP_DAILY_CREDITS` (predefinito 2.500, sotto la quota gratuita di 3.000).
  - `REPORT_MAP_USAGE_TOKEN` (segreta): token del gestore per lo store del contatore.
  Lo sfondo si scarica solo se tutte e quattro ci sono e sono valide; altrimenti sfondo neutro senza chiamate e una riga nel log (non una nota per l'utente: lo sfondo neutro non è un errore, FR-023c).
- **Rationale**: Marco decide prima di avviare il servizio, senza toccare il codice né l'input dell'utente.

## R9. Contatore giornaliero dei crediti

- **Decision**: store con nome `gmaps-report-usage` sull'account del gestore, aperto con `ApifyClient({ token: REPORT_MAP_USAGE_TOKEN })`; chiave `map-credits-AAAA-MM-GG` (giorno UTC, come stima del giorno del fornitore) con `{ credits, runs }`. Prima del download: lettura, controllo che `credits + necessari ≤ tetto`, **scrittura della prenotazione**, poi download. I crediti prenotati restano contati anche se il download fallisce, perché il fornitore potrebbe averli addebitati. Se lettura o scrittura falliscono, nessuna chiamata al fornitore (FR-023d).
- **Rationale**: il tetto vale per tutte le run e tutti gli account dei clienti (l'actor pubblicato gira sull'account di chi lo lancia, ma le variabili d'ambiente segrete dell'actor sono del gestore). Lo store non ha scritture atomiche: due run contemporanee possono superare il tetto al massimo di 6 crediti ciascuna; il margine di 500 crediti fra tetto e quota copre oltre 80 run simultanee.
- **Alternatives considered**: contare con le statistiche d'uso dell'API di Geoapify, scartato perché richiede un'altra credenziale e non è documentata; affidarsi al blocco della quota gratuita, scartato perché non è documentato cosa succede oltre la quota.

## R10. Bundle e build

- **Decision**: `scripts/build-report-app.ts` costruisce con esbuild (`iife`, `minify`, `NODE_ENV=production`, target `es2020`) `dist/report-app.js` e `dist/report-app.css`; `npm run build` lo esegue prima di `tsc`. A runtime `renderReport` legge i due file una volta e li mette in cache. I test generano il bundle nel `globalSetup` di Vitest. `DO_NOT_TRACK=1` e `OPENUI_TELEMETRY_DISABLED=1` restano impostati in build, CI e Dockerfile.
- **Rationale**: il bundle non dipende dalla run, quindi si costruisce una volta; il Dockerfile copia già `dist/`.
- Il bundle di `react-lang` contiene riferimenti a `fetch` (strumenti MCP, osservabilità): la pagina non li usa e la CSP li bloccherebbe comunque; il test nel browser verifica zero richieste.

## R11. Test nel browser

- **Decision**: `playwright` 1.63 come dipendenza di sviluppo, alla versione già installata nell'ambiente cloud; in CI `npx playwright install --with-deps chromium`. I test nel browser stanno in `test/render/browser/*.test.ts`, girano con Vitest in un progetto separato (`npm run test:browser`, incluso in `npm run check`), aprono i file generati con `file://`, bloccano ogni richiesta con `page.route('**/*')` e la contano, raccolgono gli errori della console e gli eventi `dialog`.
- **Rationale**: solo un browser vero applica la CSP e misura il layout (SC-001, SC-002, SC-006).

## R12. Ripieghi e determinismo

- **Decision**: se `renderReport` fallisce con l'impaginazione dell'LLM, riprova con `buildFallbackLayout` e aggiunge la nota `render-fallback`; se fallisce anche la riserva, lancia un errore che la pipeline trasforma in fallimento della run. Nel browser un error boundary per ogni figlio della radice mostra "Sezione non disponibile". Determinismo: la data arriva dai metadati, le chiavi dei dati sono ordinate, le tessere sono incorporate in ordine di (z, x, y); un test confronta due rendering della stessa composizione byte per byte.
