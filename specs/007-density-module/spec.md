# Feature Specification: Modulo `density` (zone poco servite)

**Feature Branch**: `claude/project-thread-8k64ob` (cartella `specs/007-density-module`)

**Created**: 2026-12-18

**Status**: Approved (2026-12-18)

**Input**: User description: "Spec 007: modulo di analisi `density` (zone poco servite) nel catalogo dei moduli. Requisiti A2, A1.1, A1.3–A1.5, D9 (popolazione: Dopo); costituzione principi I, II, III, IV, V. Dati reali: Milano 100 attività (ristoranti e farmacie, CAP sempre presente, quartiere assente), New York 100 ristoranti sparsi su quattro distretti (stato scritto 'New York' e 'NY', città = quartiere o distretto)."

## User Scenarios & Testing *(mandatory)*

Gli attori sono quelli della 003: l'**utente dell'actor** (chi apre o espande un'attività locale, chi vende servizi alle attività, chi studia un mercato; oppure un agente AI che lavora per loro), il **compositore** (spec 004, sceglie e imposta i moduli) e il **renderer** (spec 005, mostra tabelle, grafici e mappa per riferimento). Il modulo riceve le attività normalizzate e il riepilogo di qualità della 001.

**Cosa vuol dire "zona poco servita" con questi dati.** I dati dicono dove sono le attività trovate, quante recensioni hanno e di che categoria sono; non dicono quanta gente abita o passa in una zona (la popolazione è il requisito D9, "Dopo"). Il modulo quindi non misura il bisogno assoluto: confronta le zone dell'area raccolta tra loro, con due segnali calcolati dal codice:

- **Domanda per attività**: molte recensioni divise fra poche attività della categoria cercata indicano clienti che si concentrano su un'offerta scarsa.
- **Offerta rispetto al contesto** (solo se il dataset ha anche altre categorie): una zona con molte altre attività ma poche o nessuna della categoria cercata (per esempio molti ristoranti e nessuna farmacia).

Il report lo dice sempre in chiaro: le zone sono "poco servite rispetto al resto dell'area, nei dati raccolti".

### User Story 1 - Zone poco servite in ordine, con i motivi (Priority: P1)

Chi vuole aprire una palestra o una farmacia ha raccolto le attività di una città e chiede "dove conviene aprire?". L'actor divide l'area in zone di uguale grandezza, conta l'offerta in ogni zona e ordina le zone dalla meno servita alla più servita, con un punteggio e i motivi in parole semplici ("3 farmacie per 4.100 recensioni, il triplo della media dell'area"; "11 ristoranti e nessuna farmacia"). Ogni zona ha un nome riconoscibile preso dai dati (codice postale e, dove c'è, quartiere) oltre a un riferimento di griglia stabile.

**Why this priority**: è la domanda di valore del modulo (requisito A2, "zone poco servite") e il caso d'uso più chiaro per chi apre o espande un'attività.

**Independent Test**: si esegue il modulo sulle fixture reali di Milano e New York e si verifica che le zone coprano tutte le attività analizzate, che l'ordine segua il punteggio, che ogni zona in classifica riporti i suoi motivi e i numeri da cui derivano, e che due esecuzioni sugli stessi dati diano lo stesso risultato.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano con la categoria cercata "farmacia", **When** il modulo viene eseguito, **Then** una zona con molti ristoranti e nessuna farmacia è in classifica con il motivo "nessuna farmacia fra N attività" e precede le zone del centro dove le farmacie sono numerose.
2. **Given** due zone con lo stesso numero di attività della categoria cercata, **When** una delle due ha molte più recensioni, **Then** quella con più recensioni ha un punteggio di domanda più alto e sta più in alto.
3. **Given** una zona con meno attività del minimo fissato per giudicarla (per esempio una sola attività), **When** il modulo viene eseguito, **Then** la zona compare nella tabella delle zone ma non entra nella classifica delle poco servite, con il motivo "troppo poche attività per giudicare", così che una singola attività molto recensita non domini il risultato.
4. **Given** gli stessi dati, **When** il modulo viene eseguito due volte, **Then** zone, punteggi, ordine e motivi sono identici; a parità di punteggio l'ordine è stabile e documentato.
5. **Given** un dataset con una sola categoria (per esempio solo ristoranti, come New York), **When** il modulo viene eseguito, **Then** usa il solo segnale di domanda per attività e il report dichiara che il confronto con altre categorie non era possibile.

---

### User Story 2 - Dove si concentra l'offerta (Priority: P1)

Chi studia un mercato o vende alle attività vuole vedere dove sono concentrate: "in quale quartiere ci sono più ristoranti?", "dove c'è più concorrenza?". Il modulo restituisce per ogni zona il numero di attività, la densità per km², le recensioni totali e il voto medio, e il report può mostrare le zone sulla mappa come celle colorate per numero di attività o per punteggio.

**Why this priority**: la densità per zona è la base del punteggio della US1 e risponde da sola a una domanda frequente; la mappa per zone è il modo più immediato di leggerla.

**Independent Test**: sulle due fixture si verifica che la somma delle attività per zona sia uguale alle attività analizzate (meno le isolate escluse, FR-006), che le zone siano ordinabili per numero di attività e densità, e che il report di prova mostri la mappa per zone con la legenda.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano, **When** il modulo viene eseguito, **Then** la zona con più attività è nel centro (CAP 20124) e la tabella per numero di attività la mette prima.
2. **Given** il report di una run con il modulo `density`, **When** l'utente apre la mappa per zone, **Then** vede le celle colorate secondo una scala con legenda, il nome di ogni zona al passaggio o al tocco, e le zone senza attività non colorate.
3. **Given** la mappa di sfondo spenta o non disponibile (spec 005), **When** il report mostra la mappa per zone, **Then** le celle si vedono sullo sfondo neutro, come i punti della mappa delle attività.

---

### User Story 3 - Analisi impostata sulla domanda dell'utente (Priority: P2)

L'utente chiede qualcosa di preciso: "farmacie nelle zone con molti ristoranti", "palestre per zone da 1 km", "le 5 zone meno servite". Il compositore traduce la domanda in impostazioni del modulo: categorie cercate, dimensione delle zone, numero di zone nella selezione.

**Why this priority**: rende il report una risposta alla domanda, ma il modulo è già utile con le impostazioni predefinite.

**Independent Test**: sulla fixture di Milano si esegue il modulo con un filtro di categoria e con una dimensione di zona fissata, verificando ogni volta zone e classifica attese calcolate indipendentemente.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano e le categorie cercate "farmacia", **When** il modulo viene eseguito, **Then** l'offerta conta solo le farmacie (categoria principale o aggiuntiva, senza distinzione di maiuscole) e il contesto conta tutte le altre attività.
2. **Given** nessuna categoria indicata e un dataset con più categorie, **When** il modulo viene eseguito, **Then** l'offerta conta tutte le attività, il segnale di contesto non si usa e il report lo dichiara.
3. **Given** una dimensione di zona di 1 km, **When** il modulo viene eseguito, **Then** tutte le zone sono quadrati di 1 km di lato; con la dimensione automatica, la dimensione scelta è riportata nel report.
4. **Given** categorie che nessuna attività possiede, **When** il modulo viene eseguito, **Then** non produce classifica e il report lo dice con una nota, invece di dichiarare tutte le zone poco servite.
5. **Given** un'impostazione fuori intervallo (per esempio zone di 50 m), **When** il catalogo la controlla, **Then** la rifiuta indicando i valori ammessi (regola della 003).

---

### User Story 4 - Limiti dichiarati, mai conclusioni sbagliate in silenzio (Priority: P2)

Una zona vuota nei dati può essere un parco, un fiume, il mare, o semplicemente una zona che la ricerca non ha raggiunto perché il limite di attività l'ha fermata prima. L'utente deve sapere quanto fidarsi del risultato.

**Why this priority**: un report che indica come "da aprire" una zona senza abitanti o non raccolta fa perdere fiducia nel prodotto (principio II: niente report sbagliati in silenzio).

**Independent Test**: si eseguono casi costruiti (campione troncato, attività isolate lontane, tutte le attività in una zona, poche attività) e si verificano le note e l'assenza di classifiche non giustificate.

**Acceptance Scenarios**:

1. **Given** zone senza nessuna attività, **When** il modulo viene eseguito, **Then** non entrano mai nella classifica delle poco servite; quelle circondate da zone con attività sono segnalate a parte come "possibili vuoti, da verificare" con la nota che possono essere aree senza abitanti.
2. **Given** dati raccolti dallo scraper che ha raggiunto il limite di attività richiesto, **When** il modulo viene eseguito, **Then** il report avverte che la raccolta potrebbe non coprire tutta l'area e che le zone ai margini sono meno affidabili.
3. **Given** il dataset di New York, con attività a Staten Island, Manhattan e Queens lontane fra loro, **When** il modulo viene eseguito, **Then** le zone fra i gruppi (acqua, aree non raccolte) non sono segnalate come possibili vuoti, perché non sono circondate da zone con attività.
4. **Given** un'attività molto lontana da tutte le altre (per esempio in un'altra città), **When** il modulo viene eseguito, **Then** viene esclusa dalle zone con una nota che dice quante attività sono state escluse e perché, così che non allarghi l'area a zone vuote.
5. **Given** tutte le attività nella stessa zona, o meno del minimo di attività per l'analisi, **When** il modulo viene eseguito, **Then** non produce classifica e il report lo spiega con una nota.

---

### User Story 5 - Integrazione nel catalogo e nel report (Priority: P1)

Il modulo si registra nel catalogo della 003 come `leads`: il compositore lo vede con descrizione, domande tipiche, impostazioni, tabelle e metriche; viene eseguito fra i moduli predefiniti quando l'utente non fa domande; i suoi risultati vanno nel riepilogo e nel dettaglio della 006.

**Why this priority**: senza integrazione il modulo non arriva nel report.

**Independent Test**: run completa della pipeline nei test (LLM simulato) con una domanda sulle zone: il compositore simulato sceglie `density`, il report mostra classifica e mappa per zone, il riepilogo contiene le metriche di testata e le prime zone, `places.json` riporta la zona di ogni attività.

**Acceptance Scenarios**:

1. **Given** un dataset in cui le coordinate coprono almeno il 90% delle attività (soglia già fissata dalla 001), **When** il catalogo produce la descrizione per il compositore, **Then** `density` è eseguibile, con impostazioni, tabelle e metriche e nessuna riga di dati.
2. **Given** la domanda "dove conviene aprire una farmacia a Milano?", **When** il compositore (simulato nei test) sceglie i moduli, **Then** sceglie `density` con la categoria "farmacia", e l'impaginazione di riserva costruita dal codice mostra classifica, mappa per zone e motivi.
3. **Given** nessuna domanda, **When** la pipeline esegue i moduli predefiniti, **Then** esegue anche `density` con le impostazioni predefinite.
4. **Given** una run riuscita con `density`, **When** si leggono gli output della 006, **Then** il riepilogo ha le metriche di testata del modulo e le prime zone della classifica, e `places.json` ha per ogni attività il riferimento della sua zona.

### Edge Cases

- **Area molto piccola** (tutte le attività in poche centinaia di metri): la dimensione automatica scende fino al minimo ammesso; se resta una zona sola, nessuna classifica (US4).
- **Area molto grande** (attività sparse su un'intera regione): la dimensione automatica sale fino al massimo ammesso; il numero di zone resta entro un tetto fissato nel piano, oltre il quale la dimensione aumenta.
- **Zone a cavallo di confini** (fiumi, confini comunali): le zone sono geometriche e ignorano i confini; il nome della zona viene dal codice postale più frequente fra le sue attività, eventualmente con l'indicazione che ne contiene più d'uno.
- **Codice postale o quartiere assenti o scritti in modi diversi**: il nome della zona ricade sul riferimento di griglia; nessuna correzione dei valori estratti (lo stato "NY" e "New York" non serve al modulo).
- **Testi estratti nei nomi di zona** (codice postale, quartiere): sono dati non fidati, marcati come tali verso il compositore e sottoposti a escape nel report (principio III).
- **Attività senza coordinate valide** (sotto la soglia della 001): escluse dalle zone e contate in una nota.
- **Attività senza recensioni**: contano nell'offerta, non nella domanda.
- **Coordinate vicine ai poli o oltre l'antimeridiano**: fuori dallo scopo dei dati reali; la griglia resta corretta alle latitudini abitate e il caso non deve far fallire la run.
- **Due esecuzioni del modulo nella stessa run** (per esempio farmacie e parafarmacie): ammesse con nomi di esecuzione diversi (regola della 003).

## Requirements *(mandatory)*

### Functional Requirements

**Zone**

- **FR-001**: Il modulo DEVE dividere l'area delle attività analizzate in zone quadrate di uguale lato, allineate a una griglia deterministica: stessi dati e stesse impostazioni danno sempre le stesse zone.
- **FR-002**: Il lato delle zone DEVE essere impostabile fra 200 m e 10 km; senza impostazione DEVE essere scelto in automatico, fra pochi valori tondi, in base all'estensione dell'area e al numero di attività, con una regola documentata nel piano. Il lato usato DEVE essere riportato fra le metriche.
- **FR-003**: Ogni zona DEVE avere un riferimento di griglia stabile e leggibile (per esempio "B3") e un nome preso dai dati: il codice postale più frequente fra le sue attività e, se presente, il quartiere più frequente. Per questo la normalizzazione della 001 DEVE conservare codice postale e quartiere di ogni attività, così come arrivano.
- **FR-004**: Per ogni zona con attività il modulo DEVE calcolare: attività della categoria cercata (offerta), altre attività (contesto), densità dell'offerta per km², recensioni totali e per attività dell'offerta, voto medio dell'offerta, centro e confini della zona.
- **FR-005**: Il modulo DEVE indicare per ogni attività la zona a cui appartiene; il dato va nel dettaglio `places.json` (spec 006).
- **FR-006**: Le attività isolate, molto lontane dal gruppo principale secondo una regola robusta fissata nel piano, DEVONO essere escluse dalle zone e contate in una nota; non devono allargare l'area.

**Zone poco servite**

- **FR-007**: Il modulo DEVE calcolare per ogni zona giudicabile un punteggio 0–100 di "zona poco servita" che combina, con pesi fissati in un file di configurazione: la domanda per attività dell'offerta rispetto alla mediana delle zone dell'area, e, quando il dataset ha anche altre categorie e l'utente ne ha indicata una, la scarsità dell'offerta rispetto al contesto (quota della categoria cercata nella zona rispetto alla quota nell'intera area).
- **FR-008**: Una zona è giudicabile solo se ha almeno un numero minimo di attività (offerta più contesto), fissato nel piano; le zone non giudicabili restano nella tabella delle zone con il motivo, ma fuori dalla classifica.
- **FR-009**: Una zona con contesto sufficiente e nessuna attività della categoria cercata DEVE essere giudicabile e ricevere il massimo del segnale di scarsità.
- **FR-010**: Le zone senza nessuna attività NON DEVONO mai entrare nella classifica. Quelle circondate da zone con attività su almeno un numero di lati fissato nel piano DEVONO essere elencate a parte come "possibili vuoti, da verificare".
- **FR-011**: Ogni zona in classifica DEVE riportare i motivi del punteggio come codici di una lista chiusa con testi fissi e i numeri da cui derivano (per esempio offerta, contesto, recensioni per attività e mediana dell'area), così che il report e il compositore possano spiegarli senza scrivere numeri (principio I).
- **FR-012**: A parità di punteggio l'ordine DEVE essere stabile e documentato (per esempio più recensioni, poi riferimento di griglia).

**Impostazioni**

- **FR-013**: Le impostazioni del modulo DEVONO avere valori predefiniti, così che un'esecuzione senza impostazioni sia valida (regola della 003): categorie cercate (vuoto = tutte le attività sono offerta), lato delle zone (automatico), numero di zone nella selezione per il compositore.
- **FR-014**: Il filtro di categoria DEVE seguire la regola del modulo `leads`: categoria principale o aggiuntiva, senza distinzione di maiuscole.

**Note e limiti**

- **FR-015**: Il modulo DEVE produrre note con codici di una lista chiusa almeno per: confronto con altre categorie non possibile; nessuna attività della categoria cercata; troppo poche attività o zone per una classifica; attività isolate escluse; raccolta forse incompleta (lo scraper ha raggiunto il limite di attività, o le attività analizzate sono state troncate dal limite); possibili vuoti da verificare; misura relativa all'area raccolta, senza dati sulla popolazione.
- **FR-016**: La nota sulla misura relativa DEVE comparire in ogni report che mostra la classifica delle zone poco servite.

**Catalogo, report e output**

- **FR-017**: Il modulo DEVE registrarsi nel catalogo della 003 con titolo, descrizione, domande tipiche, campi richiesti (coordinate), impostazioni, tabelle (zone, classifica, possibili vuoti, zona di ogni attività), aggregati, metriche con il loro formato e fino a quattro metriche di testata; la disponibilità segue la regola della 001 (coordinate su almeno il 90% delle attività).
- **FR-018**: La selezione per il compositore DEVE contenere solo le prime zone della classifica con riferimento, nome marcato come non fidato, punteggio, motivi e numeri aggregati; nessuna riga di attività (principio I).
- **FR-019**: Il report DEVE poter mostrare le zone sulla mappa come celle colorate per un valore numerico della tabella delle zone (numero di attività, densità o punteggio), con legenda, nome della zona al passaggio o al tocco, sullo sfondo della mappa della 005 o su quello neutro. Il nuovo elemento DEVE entrare nella libreria di componenti ammessi per l'impaginazione (spec 004) e nell'impaginazione di riserva costruita dal codice.
- **FR-020**: Il riepilogo della 006 DEVE includere le metriche di testata del modulo e le prime righe della classifica con i soli campi chiave; il dettaglio DEVE includere la zona di ogni attività.
- **FR-021**: L'esecuzione del modulo DEVE essere pura e deterministica, senza rete, senza LLM e senza addebiti (regola della 003); gli eventi a pagamento della 006 non cambiano.
- **FR-022**: Le domande di prova della composizione (spec 004) DEVONO includere almeno due domande sulle zone, con la scelta attesa `density`, verificate con l'LLM simulato; la prova con l'LLM vero si fa solo con l'ok di Marco.

### Key Entities

- **Zona**: un quadrato della griglia con riferimento, nome dai dati, centro, confini, offerta, contesto, densità, recensioni, voto medio, giudicabilità e, se giudicabile, punteggio e motivi.
- **Classifica delle zone poco servite**: le zone giudicabili in ordine di punteggio, con posizione e motivi.
- **Possibile vuoto**: una zona senza attività circondata da zone con attività, elencata a parte senza punteggio.
- **Impostazioni di `density`**: categorie cercate, lato delle zone, numero di zone nella selezione.
- **Motivo**: codice di una lista chiusa con testo fisso e numeri di riferimento.
- **Zona di un'attività**: il riferimento della zona per ogni attività analizzata, per il dettaglio.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sulle due fixture reali, il 100% delle attività analizzate non isolate appartiene a esattamente una zona e la somma per zona coincide con il totale; due esecuzioni danno risultati identici.
- **SC-002**: Su casi costruiti con risposta nota (zona senza la categoria cercata in mezzo a zone che ce l'hanno, zona con domanda tripla, zona vuota circondata, campione troncato) il modulo dà la classifica, i possibili vuoti e le note attese nel 100% dei casi.
- **SC-003**: Nessuna zona senza attività e nessuna zona sotto il minimo di attività compare mai in classifica, in tutti i test.
- **SC-004**: Il modulo analizza 2.000 attività in meno di un secondo su un computer comune e la sua descrizione per il compositore resta entro i tetti di token della 004 con tutti i moduli registrati.
- **SC-005**: Con l'LLM simulato, le domande di prova sulle zone portano alla scelta di `density` e a un report che mostra classifica e mappa per zone senza impaginazione di riserva; con l'impaginazione di riserva la mappa per zone c'è comunque.
- **SC-006**: Nei report di prova delle due fixture la mappa per zone si vede nel browser senza rete, con legenda leggibile su telefono e computer, e ogni nome di zona estratto dai dati è sottoposto a escape.

## Assumptions

- **Niente popolazione**: la popolazione per zona (D9, ISTAT) resta "Dopo"; il modulo misura solo differenze relative fra zone dell'area raccolta e lo dichiara (FR-016).
- **Zone geometriche, non amministrative**: le zone sono quadrati di griglia e non codici postali o quartieri, perché i confini amministrativi non sono nei dati, le zone postali hanno grandezze molto diverse (la densità per km² non sarebbe confrontabile) e nei dati di New York città e quartiere sono incoerenti. Codice postale e quartiere servono solo a dare un nome alle zone.
- **Recensioni come indizio di domanda**: il numero di recensioni è usato come indizio della clientela, come nel modulo `leads`; non è una misura di traffico o di vendite, e il report non lo presenta come tale.
- **Categorie cercate**: in modalità autonoma i termini di ricerca dell'utente sono un buon valore per le categorie cercate, ma la scelta resta al compositore; nessun legame automatico fra termini di ricerca e impostazioni del modulo.
- **Raccolta incompleta**: in modalità autonoma il modulo sa se lo scraper ha raggiunto il limite di attività; in modalità dataset non lo sa e la nota dipende solo dal troncamento fatto dall'actor.
- **Mappa per zone**: è un nuovo componente del renderer (spec 005), limitato a celle colorate con legenda; niente confini amministrativi, niente mappe di calore continue. La mappa di sfondo resta spenta come oggi (licenza Geoapify ancora da confermare).
- **Valori numerici** (minimo di attività per zona, tetto di zone, lati della dimensione automatica, regola delle isolate, pesi del punteggio): fissati nel piano e in un file di configurazione, verificati sulle due fixture.
- **Nessun costo nuovo**: il modulo non chiama servizi esterni né l'LLM; il prezzo per evento della 006 non cambia. Nessuna run reale a pagamento è necessaria per questa specifica.
