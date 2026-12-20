# Feature Specification: Mappa del report gratuita con OpenFreeMap

**Feature Branch**: `claude/project-thread-2esa6d` (cartella `specs/014-free-map-openfreemap`)

**Created**: 2026-12-20

**Status**: Approved (2026-12-20)

**Input**: User description: "014 Mappa del report gratuita: sostituire Geoapify (tessere raster a crediti, chiave, contatore giornaliero) con le tessere vettoriali di OpenFreeMap (gratuite anche per uso commerciale, senza chiave né limiti), disegnate dall'actor durante la run (strade, acqua, parchi, nomi) e incorporate nel report che resta senza rete; sfondo neutro come riserva; attribuzione OpenFreeMap © OpenMapTiles, dati © OpenStreetMap contributors."

## Contesto

Oggi la mappa del report (spec 005, usata anche dalla mappa delle zone della 007) può avere uno sfondo stradale vero, preso da Geoapify: immagini già disegnate (tessere raster), scaricate durante la run e incorporate nella pagina. È spenta per impostazione e così resterà al lancio, perché servono un account Geoapify, una chiave, un contatore giornaliero dei crediti sull'account di Marco e una conferma scritta di Geoapify sulla licenza per le tessere incorporate, che non è mai stata chiesta. Senza tutto questo il cliente vede i punti su uno sfondo neutro, poco comprensibile.

Marco (2026-12-20) ha chiesto se esiste un modo di avere la mappa completamente gratis e ha scelto **OpenFreeMap**:

- Gratuito anche per uso commerciale, senza registrazione, senza chiave, senza limiti di richieste; si sostiene con donazioni e con la banda offerta da Cloudflare.
- Dati di OpenStreetMap (licenza ODbL), schema OpenMapTiles; attribuzione richiesta: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap".
- Fornisce **solo tessere vettoriali**: geometrie (strade, acqua, parchi, edifici) e nomi, non immagini. Non fa generazione di immagini statiche né tessere raster: il disegno della mappa lo fa l'actor.
- Nessuna garanzia di servizio (SLA): può essere lento o irraggiungibile, quindi lo sfondo neutro resta come riserva.

Scartati: Overpass (il server pubblico sconsiglia l'uso commerciale), tessere dirette di openstreetmap.org (la policy non ammette questo uso), restare su Geoapify (account, chiave, contatore, licenza da confermare, costo oltre la quota).

Con questa spec spariscono la chiave Geoapify, il contatore giornaliero dei crediti con il token del gestore e la richiesta di licenza a Geoapify (`docs/geoapify-richiesta.md`, mai inviata). Il report resta un unico file che si legge senza rete.

Attori: il **lettore del report** (il cliente o chi riceve il file), l'**operatore** (Marco: accende o spegne la mappa sull'actor), il **servizio di tessere** (OpenFreeMap, esterno, senza garanzie).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Il lettore capisce dove sono le attività (Priority: P1)

Il lettore apre il report e nella mappa dei lead vede i punti delle attività sopra una mappa vera della zona: strade (le principali più marcate), fiumi, laghi e mare, parchi, e i nomi dei quartieri, delle località e delle strade principali. Capisce a colpo d'occhio in che parte della città stanno le attività con priorità alta. Lo stesso sfondo c'è sotto la mappa delle zone poco servite (007).

**Why this priority**: è lo scopo della spec. I punti su sfondo neutro non dicono al lettore dove si trova niente; è la differenza più visibile per chi guarda gli esempi nello Store.

**Independent Test**: con il servizio di tessere simulato da tessere vere salvate nei test (Milano e New York), si genera il report della fixture di Milano e si verifica che lo sfondo sia incorporato, che contenga strade, acqua, verde e nomi della zona, che i punti stiano nella posizione giusta rispetto allo sfondo, che l'attribuzione sia visibile e che aprendo la pagina non parta nessuna richiesta di rete.

**Acceptance Scenarios**:

1. **Given** i lead della fixture di Milano e la mappa accesa, **When** il report viene generato, **Then** la mappa mostra i punti su uno sfondo con strade, acqua, parchi e nomi della zona, la mappa inquadra tutti i punti e un punto noto (per esempio una farmacia in una certa via) cade sulla via giusta.
2. **Given** la mappa delle zone della 007 sulla fixture di New York, **When** il report viene generato, **Then** le celle della griglia stanno sopra lo stesso tipo di sfondo, allineate alle strade.
3. **Given** il report generato, **When** il lettore lo apre senza connessione, **Then** la mappa con lo sfondo si vede uguale, e il browser non tenta nessuna richiesta.
4. **Given** il lettore che ingrandisce la mappa ai livelli già previsti (fino a 2×), **When** guarda le strade e i nomi, **Then** restano nitidi e leggibili, senza sgranarsi.
5. **Given** un report in italiano o in inglese, **When** il lettore guarda i nomi sulla mappa, **Then** vede i nomi locali dei luoghi (come su OpenStreetMap), e l'attribuzione è sempre visibile vicino alla mappa.

---

### User Story 2 - La mappa non costa niente e non richiede account (Priority: P1)

Marco vuole che la mappa sia accesa per tutti i clienti dal lancio, senza account presso fornitori di mappe, senza chiavi, senza crediti da contare e senza rischio di costi. L'unico comando che gli resta è un interruttore per spegnerla se il servizio di tessere desse problemi.

**Why this priority**: è la ragione del cambio. Con Geoapify la mappa sarebbe rimasta spenta al lancio.

**Independent Test**: si avvia l'actor con la configurazione predefinita (nessuna variabile della mappa) e con il servizio simulato: la mappa ha lo sfondo vero; con l'interruttore spento non parte nessuna richiesta al servizio e la mappa usa lo sfondo neutro senza nota d'errore. Nel codice e nella documentazione non restano chiave, contatore o variabili di Geoapify.

**Acceptance Scenarios**:

1. **Given** l'actor senza variabili della mappa, **When** un cliente lancia una run con una mappa nel report, **Then** lo sfondo vero viene scaricato e incorporato.
2. **Given** l'interruttore spento dall'operatore, **When** la run genera una mappa, **Then** nessuna richiesta parte verso il servizio di tessere, la mappa usa lo sfondo neutro e il report non lo segnala come errore.
3. **Given** il codice dopo questa spec, **When** si cercano chiave Geoapify, contatore giornaliero dei crediti e token del gestore per la mappa, **Then** non ci sono più, e la documentazione per lo sviluppatore e i passi di lancio non li chiedono.

---

### User Story 3 - Il servizio di tessere non risponde: il report esce lo stesso (Priority: P1)

OpenFreeMap non ha garanzie di servizio. Se durante la run è lento, irraggiungibile, risponde con errori o con dati non validi, il cliente riceve lo stesso report, nello stesso tempo massimo e allo stesso prezzo, con la mappa su sfondo neutro e una nota che lo dice.

**Why this priority**: il cliente paga il report, non la mappa; un servizio gratuito senza SLA non deve mai far fallire o ritardare troppo una run.

**Independent Test**: con il servizio simulato in errore, lento oltre il tempo massimo, con tessere corrotte o con contenuto inatteso, la run produce il report con sfondo neutro e la nota, gli addebiti sono uguali e la run non si allunga oltre il tempo massimo fissato.

**Acceptance Scenarios**:

1. **Given** il servizio irraggiungibile, **When** il renderer prepara la mappa, **Then** la mappa usa lo sfondo neutro con la nota "mappa stradale non disponibile" nella lingua del report, e la run prosegue.
2. **Given** il servizio che risponde lentamente, **When** si supera il tempo massimo complessivo per lo sfondo, **Then** il download si ferma, la mappa usa lo sfondo neutro e la run non attende oltre.
3. **Given** una tessera che non si riesce a leggere, **When** il renderer prepara la mappa, **Then** la mappa usa lo sfondo neutro (mai uno sfondo con buchi), senza errori nel resto del report.

---

### User Story 4 - I nomi presi dalla mappa non sono pericolosi (Priority: P2)

I nomi di strade e luoghi arrivano da OpenStreetMap, che chiunque può modificare: un nome può contenere markup o testo ostile. Il report li mostra sempre come testo, come già succede per i dati estratti da Google Maps.

**Why this priority**: è lo stesso principio dei dati estratti (principio III); il rischio è basso ma la regola non ha eccezioni.

**Independent Test**: con una tessera simulata che contiene nomi come `<script>…</script>`, `<img onerror>` e `</svg>`, il report mostra quei nomi come testo, nessuno script viene eseguito e nessun elemento viene aggiunto alla pagina.

**Acceptance Scenarios**:

1. **Given** una strada chiamata `<img src=x onerror=alert(1)>` nelle tessere, **When** il report la mostra sulla mappa, **Then** il nome si legge identico come testo e non viene eseguito niente.

### Edge Cases

- **Attività sparse su un'area molto grande** (più città): lo sfondo copre l'area con meno dettaglio (solo strade principali, acqua grande e nomi delle località); se l'area supera il limite fissato nel piano, sfondo neutro dichiarato, come oggi.
- **Una sola attività o attività tutte vicine**: lo sfondo mostra comunque un'area minima intorno, così si vedono le vie, come oggi.
- **Zone senza dati** (mare aperto, aree poco mappate): lo sfondo può essere quasi vuoto; non è un errore.
- **Città molto dense** (centro di Milano, Manhattan): il peso dello sfondo resta sotto il limite fissato nel piano riducendo il dettaglio (meno strade minori, niente edifici); se non basta, sfondo neutro dichiarato.
- **Nomi in alfabeti diversi** (cirillico, arabo, cinese): si mostrano come nel nome locale di OpenStreetMap; i caratteri che i caratteri del sistema del lettore non hanno possono apparire come quadratini, senza rompere la mappa.
- **Coordinate mancanti o fuori intervallo**: come oggi, l'attività non compare e la mappa dice quante non sono mostrate.
- **OpenFreeMap cambia versione dei dati durante la run**: tutte le tessere di un report vengono dalla stessa versione, o la mappa usa lo sfondo neutro.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Lo sfondo della mappa DEVE essere costruito dall'actor durante la run a partire dalle tessere vettoriali di OpenFreeMap, solo per l'area dei punti (o delle zone) delle mappe del report, e incorporato nella pagina, così che aprendo il report non parta nessuna richiesta (FR-002 e FR-023a della 005 restano validi).
- **FR-002**: Lo sfondo DEVE mostrare almeno: strade con una gerarchia visibile (principali più marcate delle secondarie e delle minori), acqua (mare, laghi, fiumi), aree verdi (parchi, boschi), e i nomi di quartieri e località e delle strade principali. Lo stile è chiaro e poco saturo, così che i punti e le celle del report restino in primo piano; lo stesso stile vale per tutte le mappe del report.
- **FR-003**: Lo sfondo DEVE restare nitido ai livelli di ingrandimento già offerti dalla mappa (fino a 2×) e allineato ai punti e alle celle con lo stesso errore massimo di oggi.
- **FR-004**: La mappa DEVE mostrare l'attribuzione richiesta: "© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors" (testo esatto fissato nel piano secondo le indicazioni correnti di OpenFreeMap), visibile vicino a ogni mappa con sfondo vero.
- **FR-005**: Al servizio di tessere si inviano solo livello di dettaglio e numeri delle tessere, mai dati delle attività, della domanda o del cliente; le richieste non portano chiavi né identificativi del cliente o della run.
- **FR-006**: L'operatore DEVE poter spegnere lo sfondo con una configurazione dell'actor (non con l'input del cliente), con la variabile già esistente `REPORT_MAP_TILES`. Con lo sfondo spento non parte nessuna richiesta al servizio e la mappa usa lo sfondo neutro senza nota d'errore. Valore predefinito: **accesa** (decisione di Marco, 2026-12-20); la variabile assente vale come accesa, `REPORT_MAP_TILES=off` la spegne.
- **FR-007**: Il codice e la documentazione NON DEVONO più usare chiave Geoapify, contatore giornaliero dei crediti, token del gestore per la mappa e tetto giornaliero (`GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN`, `REPORT_MAP_DAILY_CREDITS`, store `gmaps-report-usage`). Se sull'actor sono ancora impostate, vengono ignorate senza errori.
- **FR-008**: Se il servizio non risponde, risponde con un errore, supera il tempo massimo complessivo fissato nel piano, manda tessere non leggibili o versioni diverse dei dati, o se lo sfondo supererebbe il peso massimo, la mappa DEVE usare lo sfondo neutro con la nota già esistente nella lingua del report, senza far fallire né allungare la run oltre quel tempo massimo, e senza cambiare gli addebiti.
- **FR-009**: Per rispetto di un servizio gratuito, ogni run DEVE scaricare al massimo un numero di tessere fissato nel piano (dello stesso ordine di oggi), ciascuna una sola volta anche se più mappe del report coprono la stessa area, con poche richieste in parallelo.
- **FR-010**: I nomi presi dalle tessere DEVONO essere inseriti nella pagina sempre come testo, mai come markup (principio III; FR-015 della 005).
- **FR-011**: Lo sfondo DEVE avere un peso massimo per report fissato nel piano, tale che il documento resti entro i pesi della 005 (meno di 2 MB con 100 attività, meno di 5 MB con 2.000); per stare nel peso si riduce prima il dettaglio, poi si passa allo sfondo neutro.
- **FR-012**: La telemetria (013) continua a registrare solo il tipo di sfondo (vero o neutro) e il codice del motivo; i codici legati ai crediti (tetto giornaliero, contatore non disponibile) spariscono o non vengono più prodotti, e la sezione Privacy del README resta coerente con quello che viene registrato.
- **FR-013**: Nei test il servizio di tessere DEVE essere sempre simulato, con tessere vere salvate nel progetto (almeno una zona di Milano e una di New York) e tessere ostili o corrotte; nessun test usa la rete.
- **FR-014**: Gli esempi del README e le anteprime (`scripts/render-preview.ts`) DEVONO poter mostrare lo sfondo vero; l'opzione che oggi scarica tessere vere (`--real-tiles`) usa OpenFreeMap e non consuma crediti.

### Key Entities

- **Tessera vettoriale**: un riquadro della mappa a un certo livello di dettaglio, con le geometrie e i nomi della zona in strati (strade, acqua, verde, nomi); viene dal servizio, non dal cliente, e i suoi testi sono non fidati.
- **Sfondo della mappa**: il disegno della zona costruito dall'actor dalle tessere, con area, livello di dettaglio, peso e attribuzione; vero o neutro, con il motivo quando è neutro. Sostituisce le immagini incorporate di oggi.
- **Configurazione della mappa**: il solo interruttore dell'operatore; niente chiave, contatore o tetto.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con la configurazione predefinita prevista e il servizio raggiungibile, il 100% dei report che contengono una mappa ha lo sfondo vero (verifica su una run reale, solo con l'ok di Marco).
- **SC-002**: Il costo della mappa per report e per mese è zero, senza nessun account presso fornitori di mappe.
- **SC-003**: Con lo sfondo vero il documento resta sotto 2 MB con 100 attività (fixture di Milano e di New York) e sotto 5 MB con 2.000.
- **SC-004**: Con il servizio irraggiungibile o lento, la run produce il report con sfondo neutro e la nota, e la preparazione della mappa non aggiunge più del tempo massimo fissato nel piano (obiettivo: non oltre 20 secondi, come oggi).
- **SC-005**: Su un report di Milano e uno di New York, Marco riconosce a colpo d'occhio la zona (strade principali, acqua, parchi, nomi dei quartieri) aprendo l'anteprima dal telefono, e lo conferma.
- **SC-006**: Con le tessere ostili dei test, zero script eseguiti e zero elementi aggiunti alla pagina; ogni nome ostile si legge identico all'originale.
- **SC-007**: Aprendo il report non parte nessuna richiesta di rete (controllo già presente nei test del browser).

## Clarifications

### Session 2026-12-20

- Q: Mappa accesa o spenta per impostazione? → A: accesa, spegnibile dall'operatore con `REPORT_MAP_TILES=off` (Marco, opzione consigliata).

## Assumptions

- Le condizioni di OpenFreeMap sono quelle del README del progetto letto il 2026-12-20 (gratis, nessun limite, nessuna chiave, nessuna generazione di immagini statiche, attribuzione richiesta). Il sito openfreemap.org e il server delle tessere non sono raggiungibili dall'ambiente cloud di oggi: nel piano si rileggono le condizioni correnti e la frase di attribuzione e si chiede a Marco di permettere `tiles.openfreemap.org` per le prove con tessere vere. Disegnare noi le tessere e incorporare il risultato è l'uso normale delle tessere vettoriali (lo fa anche il browser); la licenza ODbL dei dati chiede solo l'attribuzione di OpenStreetMap.
- Se un giorno OpenFreeMap chiedesse ai grandi utenti di ospitare le tessere da sé, il progetto pubblica i file del pianeta ogni settimana: la scelta si farà allora, fuori da questa spec.
- I nomi sono quelli locali di OpenStreetMap; tradurli nella lingua del report è fuori da questa spec (la regola "report nella sua lingua" riguarda i testi del report, non i nomi propri dei luoghi).
- Le mappe del report restano quelle di oggi (lead e zone); cambiano solo lo sfondo, l'attribuzione e la configurazione. Interazioni (ingrandimento, trascinamento, raggruppamento, evidenziazione) restano invariate.
- Le run reali per verificarlo su Apify costano pochi centesimi e si fanno solo con l'ok di Marco.

## Fuori dallo scopo

- Tradurre i nomi dei luoghi.
- Ospitare noi le tessere.
- Edifici, numeri civici, punti di interesse e icone sullo sfondo.
- Mappa interattiva che carica le tessere all'apertura (violerebbe il report senza rete).
