# Feature Specification: Rendering del report

**Feature Branch**: `005-report-rendering`

**Created**: 2026-12-15

**Status**: Approved (2026-12-15)

**Input**: User description: "005 Rendering del report: dal programma OpenUI Lang validato (spec 004) e dai risultati dei moduli, generare un report HTML autosufficiente (bundle esbuild inline, React + renderer OpenUI + libreria ridotta + componenti nostri come mappa a cluster), dati incorporati serviti da get_report_data(key), segnaposto numerici risolti dal renderer, numeri formattati nella lingua del report, tema grafico, altezza dei grafici con molte categorie, riduzione del peso del bundle, escape di tutto (XSS), CSP senza rete; include i due punti aperti della 004 (controllo dei campi letti dalle Query, istruzioni non raggiungibili). Il salvataggio nel key-value store, il riepilogo JSON e l'addebito sono della 006."

## User Scenarios & Testing *(mandatory)*

Gli attori sono tre: il **lettore del report** (l'utente dell'actor, chi vende servizi alle attività locali, oppure il suo cliente a cui gira il link), che apre la pagina nel browser o nella scheda Output della console Apify; il **renderer** (questa specifica), che trasforma la composizione della 004 in una pagina HTML; la **spec 006**, che salverà la pagina e la collegherà all'output. Questa fase riceve la composizione validata (impaginazione, risultati dei moduli, lingua, note, origine) e restituisce un documento HTML in memoria; non salva nulla e non addebita nulla.

### User Story 1 - Un report che si apre ovunque, da solo (Priority: P1)

Un'agenzia lancia l'actor su "ristoranti a Brooklyn" e riceve un file HTML. Lo apre con un doppio clic, lo manda per email al cliente, lo apre in treno senza rete: la pagina mostra intestazione, indicatori, grafici e tabella dei lead, senza scaricare nulla da internet.

**Why this priority**: è il prodotto che l'utente compra (requisiti O1, O5, O8). Senza questa storia l'actor produce solo dati intermedi.

**Independent Test**: dalla composizione prodotta con l'LLM simulato sulla fixture di New York si genera la pagina, la si apre in un browser senza rete e si verifica che ogni sezione dell'impaginazione sia visibile, che non parta nessuna richiesta di rete e che non ci siano errori nella console del browser.

**Acceptance Scenarios**:

1. **Given** una composizione valida con il modulo `leads` sulla fixture di New York, **When** il renderer genera la pagina, **Then** ottiene un unico documento HTML che contiene interfaccia, stile, codice e dati, e che aperto in un browser mostra tutte le sezioni dell'impaginazione.
2. **Given** la pagina generata, **When** viene aperta con la rete disattivata, **Then** si vede per intero e il browser non tenta nessuna richiesta verso l'esterno.
3. **Given** la pagina generata, **When** viene aperta dentro un riquadro incorporato (come la scheda Output della console Apify), **Then** si vede per intero e si adatta alla larghezza del riquadro.
4. **Given** l'impaginazione di riserva della 004, **When** il renderer genera la pagina, **Then** il risultato è un report completo come con l'impaginazione dell'LLM.

---

### User Story 2 - Numeri giusti, scritti come li legge il lettore (Priority: P1)

Il testo generato dice "{{leads.metrics.leadCount}} attività hanno almeno una lacuna; voto medio {{leads.metrics.avgRating}}". Il lettore italiano legge "37 attività hanno almeno una lacuna; voto medio 4,3"; quello americano "1,250 businesses… average rating 4.3". Ogni numero della pagina viene dai risultati calcolati dal codice, mai dal testo dell'LLM.

**Why this priority**: è il principio I visto dal lettore. Un numero sbagliato o scritto in modo strano toglie fiducia all'intero report (A1.5, O10).

**Independent Test**: si genera la pagina da composizioni con testi in italiano e in inglese e si verifica che ogni segnaposto sia sostituito dal valore del risultato, formattato secondo la lingua del report e il tipo di numero (conteggio, voto, punteggio, percentuale), anche nelle tabelle e nei grafici.

**Acceptance Scenarios**:

1. **Given** un testo con il segnaposto di una metrica intera pari a 1250 e la lingua inglese, **When** il renderer lo risolve, **Then** la pagina mostra "1,250"; con la lingua italiana mostra "1.250".
2. **Given** una metrica di voto pari a 4.25, **When** il renderer la mostra in italiano, **Then** si legge "4,3" (una cifra decimale per i voti).
3. **Given** una tabella con la colonna dei voti e una con il numero di recensioni, **When** la pagina viene mostrata, **Then** i valori seguono la stessa formattazione dei testi, e l'ordinamento per colonna avviene sul valore numerico, non sul testo formattato.
4. **Given** un segnaposto che all'atto del rendering non ha un valore numerico (caso già escluso dalla validazione della 004), **When** il renderer lo incontra, **Then** mostra un trattino al posto del numero e registra un avviso, senza far fallire la run.

---

### User Story 3 - I dati estratti non possono attaccare il lettore (Priority: P1)

Un'attività su Google Maps si chiama `<img src=x onerror=alert(1)>`, un'altra ha come sito `javascript:...`, una categoria contiene `</script>`. Il report li mostra come testo innocuo; nessun codice estratto viene eseguito nel browser del lettore, e la pagina non può contattare nessun server.

**Why this priority**: il report viene aperto da clienti finali e dentro la console Apify; un'iniezione sarebbe un danno reale per terzi (principio III, O6).

**Independent Test**: si costruisce un dataset di prova con nomi, categorie, indirizzi e siti ostili, si genera la pagina, la si apre in un browser e si verifica che nessuno script estratto venga eseguito, che nessun elemento venga iniettato, che i collegamenti non sicuri non siano cliccabili e che i testi compaiano esattamente come erano.

**Acceptance Scenarios**:

1. **Given** un nome di attività che contiene markup HTML, **When** la pagina lo mostra in una tabella, **Then** si legge il markup come testo e nessun elemento in più compare nella pagina.
2. **Given** un valore estratto che contiene la sequenza che chiude un blocco di script, **When** viene incorporato nella pagina, **Then** il documento resta integro e i dati vengono letti per intero.
3. **Given** un sito web con uno schema diverso da http o https, **When** la tabella lo mostra, **Then** compare come testo non cliccabile; i collegamenti http/https si aprono in una nuova scheda senza dare alla pagina di destinazione accesso al report.
4. **Given** la pagina generata, **When** il browser la apre, **Then** una politica di sicurezza dichiarata nel documento vieta ogni caricamento esterno (script, stili, immagini, font, connessioni, form).

---

### User Story 4 - Grafici e tabelle leggibili anche con molti dati (Priority: P2)

Su New York ci sono 38 categorie principali; su un dataset grande, 1.000 lead. Il grafico per categoria resta leggibile, la tabella si sfoglia e si ordina, le card si distinguono dallo sfondo, e la pagina si legge anche da telefono.

**Why this priority**: lo spike 001 ha mostrato grafici che scorrono in un riquadro fisso, card poco visibili e numeri in formato inglese (problemi 3, 4, 5); non bloccano il report ma lo rendono poco presentabile a un cliente.

**Independent Test**: si genera la pagina da risultati con molte categorie e molte righe e si verifica, con schermate a larghezza desktop e telefono, che il grafico mostri al massimo il numero di barre previsto con le restanti raggruppate, che la tabella sia paginata e ordinabile, e che nessun contenuto esca dalla pagina.

**Acceptance Scenarios**:

1. **Given** un aggregato con 38 categorie, **When** il grafico a barre lo mostra, **Then** compaiono le categorie più numerose fino al limite fissato e una barra "Altre" con la somma delle restanti, e l'altezza del grafico si adatta al numero di barre senza scorrimento interno.
2. **Given** una tabella di 1.000 righe, **When** il lettore la apre, **Then** la vede a pagine, può ordinarla per colonna e la pagina resta reattiva.
3. **Given** una larghezza da telefono, **When** il lettore apre il report, **Then** card e grafici si dispongono in colonna e le tabelle scorrono in orizzontale dentro la loro card, senza allargare la pagina.
4. **Given** una tabella o un aggregato senza righe, **When** la pagina lo mostra, **Then** compare un messaggio "nessun dato" al posto di una tabella o di un grafico vuoti.

---

### User Story 5 - Dove sono i lead: la mappa (Priority: P2)

Il lettore vuole vedere dove si trovano le attività con priorità alta. Una mappa con strade e quartieri mostra i punti delle attività, evidenziando quelle con punteggio alto, con il nome al passaggio del mouse o al tocco. Lo sfondo della mappa viene scaricato dall'actor durante la run e incorporato nella pagina, che resta senza rete.

**Why this priority**: la posizione è il dato che un elenco non dà, ed è il componente nostro previsto dallo spike (O5); la mappa di calore della densità resta alla 007.

**Independent Test**: con il servizio di mappe simulato si genera la pagina con un'impaginazione che usa la mappa sui lead della fixture di Milano e si verifica che lo sfondo sia incorporato, che ogni attività con coordinate compaia come punto nella posizione corretta sullo sfondo, che l'attribuzione richiesta dal servizio sia visibile e che aprendo la pagina non parta nessuna richiesta di rete.

**Acceptance Scenarios**:

1. **Given** i lead della fixture di Milano, **When** la mappa li mostra, **Then** lo sfondo mostra strade e nomi dei quartieri della zona, ogni attività con coordinate è un punto nella sua posizione, la mappa inquadra tutti i punti e i punti evidenziati si distinguono dagli altri.
2. **Given** molti punti vicini, **When** la mappa li mostra, **Then** quelli sovrapposti sono raggruppati in un indicatore con il loro numero, che si espande avvicinando la vista entro i livelli di dettaglio incorporati.
4. **Given** il servizio di mappe non raggiungibile, in errore o oltre la quota durante la run, **When** il renderer prepara la mappa, **Then** la mappa mostra i punti su sfondo neutro con una nota che lo dichiara, e la run prosegue senza errori.
3. **Given** il compositore della 004, **When** riceve l'elenco dei componenti ammessi, **Then** la mappa ne fa parte con la descrizione dei dati che accetta, e l'impaginazione di riserva la usa per le tabelle che hanno coordinate.

---

### User Story 6 - Il report dice da dove viene e cosa non copre (Priority: P3)

In testa alla pagina il lettore trova titolo, ricerca o dataset di origine, numero di attività analizzate e data; in fondo le note della composizione (parti della domanda non coperte, categorie assenti, impaginazione di riserva usata, LLM non disponibile) e la provenienza dei dati.

**Why this priority**: rende il report presentabile e onesto sui suoi limiti, ma non cambia i numeri.

**Independent Test**: si genera la pagina da una composizione con note e si verifica che intestazione e note compaiano con i testi dell'elenco chiuso nella lingua del report e che il testo generato dall'LLM nelle note sia distinto da quello fisso.

**Acceptance Scenarios**:

1. **Given** una composizione con la nota "parte della domanda non coperta" e la spiegazione del compositore, **When** la pagina la mostra, **Then** la nota compare nel riquadro delle note e la spiegazione generata è riconoscibile come tale.
2. **Given** una composizione con impaginazione di riserva, **When** la pagina viene generata, **Then** il riquadro delle note lo dichiara.
3. **Given** la lingua del report italiana, **When** la pagina viene generata, **Then** i testi fissi della pagina (intestazione, note, "nessun dato", paginazione) sono in italiano; in inglese per l'inglese e per ogni altra lingua.

---

### Edge Cases

- **Campo inesistente letto da una `Query`** (primo punto aperto della 004): un'impaginazione che legge `leads.reviews` invece di `leads.reviewsCount` mostrerebbe una colonna vuota. La validazione della 004 viene estesa: i campi letti dai risultati delle `Query` devono esistere tra le colonne dichiarate della tabella o tra i campi dell'aggregato; altrimenti è un errore di validazione con i campi disponibili, usato per il tentativo di correzione, poi riserva.
- **Istruzioni non raggiungibili dalla radice** (secondo punto aperto della 004): vengono tolte dal programma prima del rendering, così nella pagina finisce solo ciò che è stato validato e mostrato.
- **Errore di un componente nel browser** (dati inattesi, bug): la sezione mostra un messaggio "sezione non disponibile" e il resto del report resta visibile.
- **Errore del renderer nel codice con l'impaginazione dell'LLM**: si rigenera la pagina con l'impaginazione di riserva e lo si dichiara nelle note; se fallisce anche la riserva, la run termina con un errore chiaro (nessun addebito, che è della 006 e 010).
- **Composizione senza impaginazione** (nessun modulo eseguibile): la pagina mostra intestazione e note con i motivi, senza sezioni di analisi.
- **Dataset grande** (2.000 righe, massimo della 002): la pagina contiene solo i dati effettivamente usati dall'impaginazione; il peso resta entro il limite fissato.
- **Attività sparse su un'area molto grande** (dataset di più città): lo sfondo copre l'area con un livello di dettaglio minore, entro il limite di peso; se nemmeno così ci sta, la mappa usa lo sfondo neutro e lo dichiara.
- **Coordinate mancanti o fuori intervallo**: l'attività non compare sulla mappa; la mappa dichiara quante attività non sono mostrate.
- **Lingua del report diversa da italiano e inglese**: numeri formattati secondo quella lingua se il browser la conosce; testi fissi in inglese.
- **Testi molto lunghi** (nomi, indirizzi): vengono troncati con i puntini nelle celle e mostrati per intero al passaggio del mouse.
- **Valori nulli nelle tabelle** (telefono o sito mancanti): cella con un trattino, ordinati in fondo.
- **Testo marcato come non fidato nei risultati** (etichette degli aggregati): mostrato come testo semplice, senza la marcatura.

## Requirements *(mandatory)*

### Functional Requirements

**Documento autosufficiente**

- **FR-001**: Il renderer DEVE produrre, dalla composizione della 004 e dai metadati della run (ricerca o dataset di origine, numero di attività, data), un unico documento HTML che contiene interfaccia, stile, codice e dati, senza riferimenti a risorse esterne (O1, O5).
- **FR-002**: Il documento DEVE dichiarare una politica di sicurezza dei contenuti che vieta ogni caricamento e connessione esterni; nessuna funzione del report richiede la rete.
- **FR-003**: Il documento DEVE incorporare i risultati dei moduli usati dall'impaginazione e servirli alla pagina tramite l'unico strumento `get_report_data(key)` (O8); i dati incorporati DEVONO essere solo quelli richiesti dall'impaginazione, dai segnaposto e dalle parti fisse della pagina.
- **FR-004**: Il codice dell'interfaccia DEVE essere costruito dal progetto e incluso nel documento, con un peso massimo fissato nel piano (obiettivo iniziale: documento sotto 2 MB con 100 attività, rispetto ai 3,7 MB dello spike; limite rigido: 5 MB con 2.000 attività), includendo solo i componenti ammessi.
- **FR-005**: Il renderer DEVE essere deterministico: la stessa composizione con gli stessi metadati produce lo stesso documento, byte per byte.

**Impaginazione e validazione**

- **FR-006**: Il renderer DEVE mostrare il programma validato dalla 004 così com'è, dopo aver tolto le istruzioni non raggiungibili dalla radice.
- **FR-007**: La validazione dell'impaginazione della 004 DEVE controllare anche che ogni campo letto dal risultato di una `Query` esista tra le colonne dichiarate della tabella o i campi dell'aggregato; l'errore indica il campo sbagliato e quelli disponibili ed entra nel tentativo di correzione già previsto.
- **FR-008**: L'elenco dei componenti ammessi per il compositore DEVE includere la mappa (US5), con la sua descrizione nel prompt dei componenti; l'impaginazione di riserva DEVE usarla per le tabelle con latitudine e longitudine.
- **FR-009**: Un errore del renderer con l'impaginazione dell'LLM DEVE portare alla rigenerazione con l'impaginazione di riserva e a una nota per l'utente; un errore anche con la riserva DEVE far terminare la run con un messaggio chiaro.
- **FR-010**: Nel browser, un errore in una sezione NON DEVE impedire la visualizzazione delle altre: la sezione mostra un messaggio fisso.

**Numeri e lingua**

- **FR-011**: Il renderer DEVE sostituire ogni segnaposto dei testi con il valore del risultato corrispondente; nessun numero nei testi della pagina proviene dal testo dell'LLM (A1.5).
- **FR-012**: Ogni metrica e ogni colonna numerica DEVE avere un tipo di formato dichiarato dal modulo (conteggio, voto, punteggio, percentuale, coordinata, decimale), aggiunta compatibile alle dichiarazioni della 003; il renderer formatta ogni numero secondo quel tipo e la lingua del report (separatore delle migliaia e dei decimali, numero di decimali).
- **FR-013**: La lingua del report è quella della composizione (la lingua della domanda, o inglese senza domanda); i testi fissi della pagina DEVONO esistere in italiano e in inglese, con l'inglese per ogni altra lingua.
- **FR-014**: Un segnaposto senza valore numerico al momento del rendering DEVE essere mostrato come trattino e registrato come avviso, senza far fallire la run.

**Sicurezza**

- **FR-015**: Ogni valore mostrato DEVE essere inserito come testo, mai come markup; nessun dato estratto viene interpretato come HTML, stile o codice (principio III, O6).
- **FR-016**: I dati e il programma incorporati DEVONO essere codificati in modo che nessun valore possa chiudere il blocco che li contiene o alterare il documento.
- **FR-017**: I collegamenti a siti estratti DEVONO essere cliccabili solo con schema http o https, aprirsi in una nuova scheda e non dare alla pagina di destinazione accesso al report; gli altri valori compaiono come testo.
- **FR-018**: I testi marcati come non fidati nei risultati DEVONO essere mostrati come testo semplice; i testi generati dall'LLM nelle note DEVONO essere distinguibili dai testi fissi.

**Presentazione**

- **FR-019**: I grafici a barre DEVONO mostrare al massimo un numero fissato di barre (valore iniziale: 15), raggruppando le restanti in una barra "Altre" con la somma, e adattare l'altezza al numero di barre.
- **FR-020**: Le tabelle DEVONO essere paginate e ordinabili per colonna, ordinando sul valore e non sul testo formattato, con i valori nulli in fondo.
- **FR-021**: La pagina DEVE avere un tema grafico proprio (card distinte dallo sfondo, colori dei grafici coerenti e accessibili) e adattarsi alle larghezze da telefono a desktop; deve anche stamparsi in modo leggibile.
- **FR-022**: Tabelle e aggregati vuoti DEVONO mostrare un messaggio "nessun dato" invece di un componente vuoto.
- **FR-023**: La mappa DEVE mostrare i punti per latitudine e longitudine su uno sfondo cartografico con strade e nomi dei luoghi, inquadrare tutti i punti, raggruppare quelli sovrapposti, evidenziare quelli indicati, mostrare l'attribuzione richiesta dal fornitore dello sfondo e dichiarare quante righe non hanno coordinate valide.
- **FR-023a**: Lo sfondo della mappa DEVE essere scaricato dall'actor durante la run, solo per l'area dei punti, e incorporato nella pagina, così che aprendo il report non parta nessuna richiesta (FR-002). Il fornitore DEVE consentire per licenza questo uso commerciale con incorporamento; scelta, costo per report e credenziali si fissano nel piano. Al fornitore si inviano solo l'area e il livello di dettaglio, mai dati delle attività.
- **FR-023c**: Lo sfondo della mappa DEVE essere attivabile e disattivabile dal gestore dell'actor con una configurazione dell'actor (non con l'input dell'utente), spenta per impostazione predefinita. Con lo sfondo spento, o senza credenziali del fornitore, la mappa usa lo sfondo neutro senza nessuna chiamata al fornitore, e il report non lo segnala come errore.
- **FR-023d**: Il codice DEVE tenere il conto dei crediti del fornitore usati nella giornata (secondo il calendario del fornitore) su tutte le run dell'actor e NON DEVE chiamare il fornitore se la richiesta porterebbe il conto oltre un tetto giornaliero configurabile dal gestore (valore iniziale: sotto la quota gratuita del fornitore, con un margine). Oltre il tetto i report successivi della giornata usano lo sfondo neutro. Se il conto non è leggibile o aggiornabile, il codice non chiama il fornitore. Obiettivo: nessun costo per le mappe finché il gestore non decide altrimenti.
- **FR-023b**: Lo sfondo DEVE avere un peso massimo per report fissato nel piano dentro il limite di FR-004; se il servizio non risponde, va in errore, supera la quota o il peso, la mappa usa uno sfondo neutro e lo dichiara, senza far fallire la run.
- **FR-024**: La pagina DEVE avere un'intestazione fissa (titolo, origine dei dati, numero di attività, data) e un riquadro finale con le note della composizione e la provenienza dei dati (Google Maps tramite Apify).

**Pipeline e verifica**

- **FR-025**: La pipeline DEVE eseguire il rendering dopo la composizione e scrivere nel log il peso del documento e l'impaginazione usata; il salvataggio e il collegamento nell'output restano alla 006, e l'avviso "non ancora implementato" resta solo per quella fase.
- **FR-026**: Il progetto DEVE offrire un comando locale che genera la pagina dalle fixture con l'LLM simulato e la scrive su file, per la revisione a occhio, senza rete e senza costi.
- **FR-027**: Nei test l'LLM è simulato e la pagina viene verificata anche in un browser senza rete: rendering di ogni componente, assenza di richieste ed errori, resistenza ai testi ostili (principio IV).

### Key Entities

- **Documento del report**: la pagina HTML autosufficiente, con peso, lingua e impaginazione usata (dell'LLM o di riserva).
- **Dati incorporati**: i risultati dei moduli richiesti dall'impaginazione, per chiave, codificati in modo sicuro.
- **Formato di un numero**: il tipo dichiarato per metrica o colonna (conteggio, voto, punteggio, percentuale, coordinata, decimale), che con la lingua determina come il numero appare.
- **Testi fissi della pagina**: elenco chiuso in italiano e inglese (intestazione, note, messaggi di vuoto e di errore).
- **Metadati della run**: origine dei dati, numero di attività, data, forniti dalla pipeline.
- **Mappa**: componente nostro con sfondo incorporato, punti, evidenziazione, raggruppamento e attribuzione.
- **Sfondo della mappa**: immagine o dati cartografici dell'area dei punti, scaricati durante la run dal fornitore scelto, con area, livelli di dettaglio, peso e attribuzione.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Per ogni composizione di prova (fixture di Milano e di New York, con impaginazione dell'LLM simulato e di riserva, in italiano e in inglese) la pagina aperta in un browser senza rete mostra tutte le sezioni, con zero richieste di rete e zero errori nella console.
- **SC-002**: Con il dataset di prova ostile, zero script eseguiti, zero elementi iniettati e zero collegamenti cliccabili con schema diverso da http/https; ogni testo ostile si legge identico all'originale.
- **SC-003**: Il 100% dei numeri visibili nei testi della pagina corrisponde a un valore dei risultati, formattato secondo lingua e tipo; nessuna cifra scritta dall'LLM compare nella pagina.
- **SC-004**: Il documento pesa meno di 2 MB con 100 attività e meno di 5 MB con 2.000.
- **SC-005**: La generazione del documento richiede meno di 2 secondi con 2.000 attività, e la pagina diventa leggibile in meno di 3 secondi su un computer portatile comune.
- **SC-006**: A larghezza da telefono (360 px) e da desktop (1.280 px) nessun contenuto esce dalla pagina e ogni grafico è leggibile senza scorrimento interno.
- **SC-007**: Il 100% delle impaginazioni di prova che leggono campi inesistenti viene intercettato dalla validazione.
- **SC-008**: Con lo sfondo della mappa, il documento resta entro i pesi di SC-004, e con il servizio di mappe in errore la run produce comunque il report con la mappa su sfondo neutro.
- **SC-009**: Con lo sfondo spento, nessuna chiamata al fornitore; con lo sfondo acceso e il conto giornaliero al tetto, nessuna chiamata in più: i crediti usati in una giornata non superano mai il tetto configurato (verificato con il fornitore simulato e run consecutive).

## Assumptions

- **Confine con la 006**: questa specifica produce il documento in memoria e il comando di anteprima locale; il salvataggio nel key-value store, il link pubblico, il riepilogo JSON, `places.json`, l'output schema, la verifica nella console Apify (T5) e la prova reale sono della 006. La prova reale con l'LLM (SC-005 della 004) si propone a Marco nella 006, quando il report si può salvare e aprire.
- La tecnologia di interfaccia è quella dello spike 001 (OpenUI con React, codice costruito dal progetto); l'interfaccia viene costruita in fase di build dell'actor, non a ogni run.
- Mappa (decisione di Marco, 2026-12-15): sfondo vero con strade, scaricato durante la run e incorporato, invece di punti su sfondo neutro, poco comprensibili, o di una mappa che carica le tessere all'apertura, che violerebbe il report senza risorse esterne. Il fornitore (licenza che consenta l'incorporamento commerciale, prezzo, quota gratuita, attribuzione) si sceglie nel piano dopo una verifica delle condizioni correnti; l'eventuale costo entra nel calcolo del prezzo (M3). Fornitore scelto: Geoapify (dati OpenStreetMap; il piano gratuito ammette l'uso commerciale e la conservazione delle immagini con l'attribuzione di OSM e "Powered by Geoapify"; 3.000 crediti al giorno). Marco (2026-12-15) vuole poterlo accendere e spegnere prima di avviare il servizio e non rischiare costi finché il servizio non ha entrate stabili: da qui l'interruttore (FR-023c) e il tetto giornaliero (FR-023d); l'account Geoapify resta sul piano gratuito senza metodo di pagamento. Il conto giornaliero sta in uno storage del gestore, letto e aggiornato con le credenziali del gestore anche quando l'actor gira sull'account di un cliente (stesso meccanismo previsto per L3); la soluzione si fissa nel piano. Nei test il servizio è sempre simulato. La mappa di calore della densità è della 007.
- I testi fissi in italiano e inglese bastano per l'MVP; le altre lingue sono della 014. I testi fissi dell'impaginazione di riserva restano quelli della 004 (inglese).
- Il tipo di formato dei numeri viene aggiunto alle dichiarazioni dei moduli esistenti (`leads`) in modo compatibile; i moduli futuri lo dichiarano fin dall'inizio.
- La data della pagina è quella della run, fornita dalla pipeline, così il documento resta deterministico nei test.
- Lo sfondo neutro, i colori e la tipografia usano solo font di sistema, per non incorporare file di caratteri.
