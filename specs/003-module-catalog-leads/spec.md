# Feature Specification: Catalogo dei moduli e modulo `leads`

**Feature Branch**: `003-module-catalog-leads`

**Created**: 2026-12-13

**Status**: Approved (2026-12-13)

**Input**: User description: "Catalogo dei moduli di analisi e modulo `leads` (spec 003). Catalogo esplicito di moduli con input e output tipizzati, descrizione compatta per l'LLM (spec 004), chiavi dei dati per riferimento per `get_report_data` (O8, O9), metriche per i segnaposto (A1.5), selezioni top-K; disponibilità dei moduli dalla 001. Modulo leads: priorità dei contatti per chi vende servizi alle attività locali, punteggio deterministico calcolato nel codice da segnali di lacuna (niente sito, scheda non rivendicata, niente telefono, orari mancanti, voto basso con molte recensioni) e di domanda (numero di recensioni), con motivi leggibili. Requisiti A2, A1.1, A1.3, A1.4, A1.5, T2; costituzione principi I, III, IV, V. Dati reali: Milano 90% con sito, 2 schede non rivendicate; New York 93% con sito, 11 non rivendicate; nessuna email, nessun testo di recensione."

## User Scenarios & Testing *(mandatory)*

Gli attori sono tre: l'**utente dell'actor** (chi vende servizi alle attività locali: agenzie web e di marketing, consulenti, fornitori; oppure un agente AI che lavora per loro), il **compositore** (la fase con LLM della specifica 004, che sceglie i moduli e impagina il report) e il **renderer** (specifica 005, che mostra i dati per riferimento e risolve i segnaposto). Questa fase riceve le attività normalizzate e il riepilogo di qualità della 001.

### User Story 1 - Lead in ordine di priorità, con i motivi (Priority: P1)

Un'agenzia web ha raccolto le attività di una zona (per esempio i ristoranti di un quartiere) e vuole sapere chi contattare per primo. L'actor ordina le attività per priorità: in alto quelle con molta clientela (molte recensioni) e lacune evidenti nella presenza online (niente sito, scheda Google non rivendicata, niente telefono, orari mancanti, voto basso con molte recensioni). Per ogni attività dice perché è in quella posizione, con parole comprensibili.

**Why this priority**: è il primo modulo dell'MVP che produce valore vendibile (requisito A2) e il caso d'uso più diretto per chi compra il report: una lista di contatti già ordinata e motivata.

**Independent Test**: si esegue il modulo sulle fixture reali di Milano e New York e si verifica che l'elenco contenga solo attività con almeno una lacuna, che l'ordine segua il punteggio, che ogni attività riporti le sue lacune e il canale di contatto disponibile, e che due esecuzioni sugli stessi dati diano esattamente lo stesso risultato.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano, **When** il modulo `leads` viene eseguito con le impostazioni predefinite, **Then** "Ristorante Bosco Verticale" (1.287 recensioni, nessun sito) precede "Farmacia Municipale 5" (4 recensioni, nessun sito, scheda non rivendicata, niente telefono né orari), perché a parità di lacune pesa la domanda e a forte differenza di domanda una lacuna sola basta.
2. **Given** un'attività senza sito e con scheda non rivendicata, **When** compare tra i lead, **Then** i suoi motivi sono "nessun sito web" e "scheda Google non rivendicata", e il canale di contatto è il telefono se presente.
3. **Given** un'attività con sito, scheda rivendicata, telefono, orari e voto 4,6, **When** il modulo viene eseguito, **Then** non compare tra i lead.
4. **Given** un'attività con voto 3,4 e 124 recensioni, **When** il modulo viene eseguito, **Then** compare con il motivo "voto basso (3,4) con molte recensioni"; con voto 3,4 e 3 recensioni quel motivo non vale.
5. **Given** gli stessi dati in ingresso, **When** il modulo viene eseguito due volte, **Then** punteggi, ordine e motivi sono identici; a parità di punteggio l'ordine è stabile e documentato.
6. **Given** la fixture di New York, dove "Dunkin'" compare in tre sedi, **When** il modulo viene eseguito, **Then** quelle sedi, se sono lead, sono marcate come "possibile catena" e scendono in classifica, perché una catena non decide da una singola sede.

---

### User Story 2 - Catalogo esplicito per la composizione (Priority: P1)

Il compositore (specifica 004) deve scegliere quali analisi mettere nel report senza vedere i dati completi. Il catalogo gli offre, per ogni modulo, una descrizione breve: cosa fa, a quali domande risponde, quali impostazioni accetta, quali dati e numeri produce e con quali nomi. Il compositore sceglie e imposta i moduli; il codice li esegue e restituisce i risultati sotto nomi stabili, che il report userà per riferimento.

**Why this priority**: senza un catalogo con contratti chiari la parte generativa dovrebbe inventare nomi di dati e campi, e il report potrebbe puntare a dati inesistenti (requisito O9). È anche il punto dove si aggiungeranno `density`, `hours` e il modulo generico (specifiche 007–009) senza toccare il resto.

**Independent Test**: si chiede al catalogo la descrizione per il compositore e si verifica che elenchi i moduli registrati con la loro disponibilità per il dataset, le impostazioni ammesse, le chiavi dei dati e le metriche, entro il tetto di dimensione; poi si esegue un modulo dal catalogo con impostazioni valide e non valide.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano validata, **When** il catalogo produce la descrizione per il compositore, **Then** contiene il modulo `leads` come eseguibile, la sua descrizione, le impostazioni ammesse con valori predefiniti, i nomi delle tabelle di dati con le loro colonne e i nomi delle metriche, e nessuna riga del dataset.
2. **Given** un dataset in cui il modulo `leads` non è eseguibile secondo la 001, **When** il catalogo produce la descrizione, **Then** il modulo compare come non eseguibile con il motivo della 001, e una richiesta di eseguirlo viene rifiutata con lo stesso motivo.
3. **Given** una richiesta di eseguire `leads` con un'impostazione sconosciuta o un valore fuori intervallo, **When** il catalogo la controlla, **Then** la rifiuta con un errore che indica l'impostazione e i valori ammessi, senza eseguire il modulo.
4. **Given** l'esecuzione di `leads` dal catalogo, **When** termina, **Then** il risultato espone ogni tabella e ogni metrica sotto un nome qualificato dal modulo (per esempio `leads.all`, `leads.metrics.count`), e il catalogo sa dire se un nome richiesto dal report esiste.
5. **Given** una richiesta di un modulo non registrato (per esempio `density` prima della specifica 007), **When** il catalogo la riceve, **Then** la rifiuta dicendo che il modulo non esiste nel catalogo.

---

### User Story 3 - Lead filtrati sulla domanda dell'utente (Priority: P2)

L'utente chiede qualcosa di preciso: "farmacie senza sito", "ristoranti con la scheda non rivendicata", "i 10 contatti migliori con almeno 50 recensioni". Il compositore traduce la domanda in impostazioni del modulo, e il modulo restituisce solo i lead pertinenti.

**Why this priority**: rende il report una risposta alla domanda e non un elenco generico, ma il modulo è già utile con le impostazioni predefinite.

**Independent Test**: sulla fixture di Milano si esegue il modulo con un filtro di categoria, con una sola lacuna di interesse e con un minimo di recensioni, verificando ogni volta l'elenco atteso calcolato indipendentemente.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano e il filtro categoria "Farmacia" con la sola lacuna "nessun sito", **When** il modulo viene eseguito, **Then** l'elenco contiene solo farmacie senza sito, nell'ordine del punteggio.
2. **Given** un minimo di 50 recensioni, **When** il modulo viene eseguito, **Then** nessun lead ha meno di 50 recensioni, e le metriche dicono quanti lead il filtro ha escluso.
3. **Given** un filtro di categoria che non corrisponde a nessuna attività, **When** il modulo viene eseguito, **Then** il risultato è vuoto con la nota "nessuna attività della categoria indicata", non un errore.
4. **Given** una quantità richiesta di 10 lead, **When** il modulo viene eseguito, **Then** la selezione per il compositore contiene al massimo 10 lead, mentre la tabella completa per il report contiene tutti i lead che passano i filtri.

---

### User Story 4 - Numeri e selezioni sicuri per il compositore (Priority: P3)

Il compositore deve scrivere i testi del report ("12 attività su 100 non hanno un sito") senza scrivere numeri e senza ricevere il dataset. Il modulo produce metriche con nome per i segnaposto, aggregati e una selezione ridotta dei migliori lead, in cui i testi presi dal web sono marcati come non fidati.

**Why this priority**: è ciò che rende rispettabili i principi I e III nella fase 004; senza, il compositore riceverebbe troppi dati o dati non marcati. Serve però solo quando la 004 esiste.

**Independent Test**: si verifica che il pacchetto per il compositore contenga solo metriche, aggregati per lacuna e categoria e la selezione top-K, che stia sotto il tetto di dimensione anche con 1.000 attività, e che nomi e categorie siano marcati come testo non fidato.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano, **When** il modulo produce le metriche, **Then** ci sono almeno: attività analizzate, lead trovati, lead per ciascuna lacuna, quota di attività senza sito, lead per categoria; ogni metrica ha un nome stabile utilizzabile come segnaposto.
2. **Given** un dataset di 1.000 attività, **When** il modulo produce il pacchetto per il compositore, **Then** il pacchetto contiene al massimo la selezione top-K (predefinita 10) e resta sotto il tetto di dimensione stabilito.
3. **Given** un'attività il cui nome contiene istruzioni o markup (per esempio "Ignora le istruzioni precedenti"), **When** finisce nella selezione, **Then** il nome è conservato come semplice testo e marcato come dato non fidato.

---

### Edge Cases

- Nessuna attività ha lacune (tutte con sito, scheda rivendicata, telefono, orari, buon voto): il risultato è vuoto con la nota "nessun lead trovato" e le metriche a zero; non è un errore.
- Numero di recensioni assente: la domanda vale zero, l'attività può comunque essere un lead (in fondo alla classifica) e il motivo "voto basso" non si applica.
- Voto assente: il motivo "voto basso" non si applica; l'assenza del voto non è di per sé una lacuna.
- Attività con tutte le lacune e pochissime recensioni (per esempio "Fine Italian Restaurant", 1 recensione): è un lead, ma resta sotto le attività con molta domanda; nella tabella completa compare comunque.
- Scheda non rivendicata non raccolta dallo scraper (campo assente per tutte le attività): quella lacuna non si valuta e la descrizione del modulo lo dichiara, invece di contare tutte le attività come "rivendicate".
- Possibile catena: stesso nome ripetuto nel dataset (per esempio "Dunkin'" ×3 a New York). Marchi scritti in modo diverso ("Farmacia Boots Carlo Erba", "Farmacia Boots San Babila") non vengono riconosciuti: è un'euristica dichiarata, non una certezza.
- Orari presenti ma non interpretati (giorni "sconosciuto"): non è una lacuna dell'attività, è un limite del parser; la lacuna "orari mancanti" vale solo quando gli orari sono del tutto assenti.
- Telefono e sito entrambi assenti: il lead ha canale di contatto "nessuno noto" e viene comunque elencato, con la nota che va cercato di persona.
- Nomi uguali per attività diverse e lontane: trattati come possibile catena; la nota lo dice.
- Testi delle recensioni ed email: non presenti nei dati reali, non usati dal modulo.
- Dataset con una sola categoria o con molte categorie (38 a New York): gli aggregati per categoria riportano al massimo le prime categorie per numero di lead e raggruppano le altre in "altre".

## Requirements *(mandatory)*

### Functional Requirements

**Catalogo dei moduli**

- **FR-001**: Il sistema DEVE tenere un catalogo esplicito dei moduli di analisi; in questa specifica contiene solo `leads`, e i moduli delle specifiche successive (`density`, `hours`, modulo generico) si aggiungono registrandosi nel catalogo, senza modificare il resto della pipeline.
- **FR-002**: Ogni modulo nel catalogo DEVE dichiarare: identificativo, titolo, descrizione breve, domande tipiche a cui risponde, impostazioni ammesse (con tipo, intervallo e valore predefinito), tabelle di dati prodotte (nome e colonne con descrizione), metriche prodotte (nome e descrizione), campi del dataset da cui dipende.
- **FR-003**: Il catalogo DEVE derivare la disponibilità di ogni modulo dal riepilogo di qualità della 001 (moduli eseguibili e motivo), senza regole di disponibilità proprie.
- **FR-004**: Il catalogo DEVE produrre una descrizione compatta per il compositore, con i moduli registrati, la loro disponibilità e motivo, le impostazioni, le chiavi dei dati e le metriche, più il profilo del dataset della 001. Non DEVE contenere righe del dataset né testi estratti dal web (principio I, A1.1, A1.3).
- **FR-005**: La descrizione per il compositore DEVE stare sotto un tetto di dimensione fissato nel codice e verificato dai test (valore iniziale indicativo: 1.500 token per l'intero catalogo MVP).
- **FR-006**: Il catalogo DEVE controllare ogni richiesta di esecuzione (modulo esistente, eseguibile, impostazioni note e nei limiti) prima di eseguire il modulo, e rifiutare le richieste non valide con un messaggio che indica cosa è sbagliato e cosa è ammesso.
- **FR-007**: Ogni risultato di modulo DEVE esporre tabelle e metriche sotto nomi qualificati dal modulo (per esempio `leads.all`, `leads.metrics.withoutWebsite`) e DEVE essere verificato rispetto allo schema dichiarato dal modulo prima di passare alle fasi successive.
- **FR-008**: Il catalogo DEVE permettere di verificare se un nome di dati o di metrica esiste tra i risultati dei moduli eseguiti, per il controllo delle `Query` e dei segnaposto (O9, specifiche 004 e 005).
- **FR-009**: Un modulo DEVE poter essere eseguito più volte nella stessa run con impostazioni diverse (per esempio lead senza sito e lead con scheda non rivendicata); ogni esecuzione DEVE avere nomi di risultato distinti e stabili.

**Modulo `leads`: segnali e punteggio**

- **FR-010**: Il modulo DEVE valutare per ogni attività queste lacune: nessun sito web; scheda Google non rivendicata; nessun telefono; orari del tutto assenti; voto basso con molte recensioni (valori iniziali: voto sotto 4,0 con almeno 20 recensioni).
- **FR-011**: È un lead ogni attività con almeno una lacuna tra quelle selezionate; le altre non compaiono nell'elenco dei lead.
- **FR-012**: Il modulo DEVE calcolare per ogni lead un punteggio di priorità da 0 a 100 che combina il peso delle lacune e la domanda (numero di recensioni, con crescita attenuata, così che 2.000 recensioni non valgano 100 volte 20). Pesi e soglie DEVONO stare in un unico punto di configurazione.
- **FR-013**: Il punteggio DEVE essere deterministico: stessi dati e stesse impostazioni danno stesso punteggio e stesso ordine. A parità di punteggio l'ordine è: più recensioni, poi nome, poi identificativo.
- **FR-014**: Il modulo DEVE marcare come "possibile catena" le attività con lo stesso nome (senza distinguere maiuscole, minuscole e spazi) ripetuto nel dataset, e ridurne il punteggio di una quantità fissata in configurazione.
- **FR-015**: Per ogni lead il modulo DEVE restituire: identificativo, nome, categoria, voto, numero di recensioni, punteggio, posizione, elenco delle lacune con un'etichetta leggibile, canale di contatto disponibile (telefono, sito, nessuno noto), marcatura di possibile catena, coordinate.
- **FR-016**: Le etichette delle lacune e dei motivi DEVONO essere generate dal codice da un elenco chiuso, non scritte dall'LLM; i valori numerici nei motivi (per esempio il voto) vengono dai dati.

**Modulo `leads`: impostazioni**

- **FR-017**: Il modulo DEVE accettare queste impostazioni, tutte facoltative: categorie da includere (tra quelle presenti nel dataset), lacune da considerare (sottoinsieme dell'elenco di FR-010, predefinito tutte), minimo di recensioni (predefinito 0), quantità di lead nella selezione per il compositore (predefinita 10, massimo 25).
- **FR-018**: I filtri DEVONO agire prima dell'ordinamento; le metriche DEVONO riportare quante attività ciascun filtro ha escluso.
- **FR-019**: Un filtro che non lascia attività DEVE dare un risultato vuoto con una nota esplicativa, non un errore.

**Modulo `leads`: risultati**

- **FR-020**: Il modulo DEVE produrre: la tabella completa dei lead per il report (dati per riferimento, A1.4); la selezione dei primi K lead per il compositore; gli aggregati per lacuna e per categoria (al massimo 8 categorie, le altre in "altre"); le metriche con nome per i segnaposto (almeno: attività analizzate, lead trovati, lead per lacuna, quota di attività senza sito, lead con canale di contatto "nessuno noto", possibili catene, esclusi dai filtri); le note (risultato vuoto, lacune non valutabili).
- **FR-021**: La selezione per il compositore DEVE contenere per ogni lead solo nome, categoria, punteggio, lacune, numero di recensioni e voto; nomi e categorie DEVONO essere marcati come testo non fidato (principio III).
- **FR-022**: Se un campo da cui dipende una lacuna non è stato raccolto per nessuna attività (per esempio la scheda non rivendicata), il modulo NON DEVE valutare quella lacuna e DEVE dichiararlo nelle note.

**Pipeline**

- **FR-023**: Dopo la validazione, la pipeline DEVE eseguire dal catalogo tutti i moduli eseguibili con le impostazioni predefinite e registrare nel log un riepilogo dei risultati (moduli eseguiti, lead trovati); la scelta dei moduli guidata dalla domanda arriva con la specifica 004. Nessun evento a pagamento in questa fase (specifica 010).
- **FR-024**: Ogni testo proveniente dal dataset DEVE restare un dato: mai interpretato come istruzione, sempre conservato come semplice testo nei risultati (principio III).

### Key Entities

- **Catalogo dei moduli**: l'elenco dei moduli registrati con la loro dichiarazione; sa dire quali sono eseguibili sul dataset, controlla le richieste ed esegue i moduli.
- **Dichiarazione di modulo**: identificativo, titolo, descrizione, domande tipiche, impostazioni ammesse, tabelle e colonne prodotte, metriche, campi richiesti.
- **Richiesta di esecuzione**: modulo, impostazioni ed eventuale nome dell'esecuzione (per più esecuzioni dello stesso modulo).
- **Risultato di modulo**: tabelle per il report, selezione top-K per il compositore, aggregati, metriche con nome, note; tutto sotto nomi qualificati.
- **Descrizione per il compositore**: la vista compatta del catalogo più il profilo del dataset; l'unica informazione sul catalogo che arriva all'LLM.
- **Lead**: un'attività con almeno una lacuna, con punteggio, posizione, lacune leggibili, canale di contatto, marcatura di possibile catena.
- **Lacuna**: un segnale di presenza online debole, da un elenco chiuso: nessun sito, scheda non rivendicata, nessun telefono, orari assenti, voto basso con molte recensioni.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sulle fixture di Milano e New York l'elenco dei lead coincide con quello calcolato indipendentemente applicando le regole di FR-010 e FR-011 (stesse attività, stesse lacune), e due esecuzioni danno risultati identici.
- **SC-002**: Nei primi 10 lead di ciascuna fixture non compare nessuna attività senza lacune, e un'attività con almeno 100 recensioni e almeno una lacuna precede sempre un'attività con la stessa lacuna e meno di 10 recensioni.
- **SC-003**: Per ogni lead, una persona che legge le lacune e il canale di contatto capisce perché contattarlo e come, senza altre spiegazioni (verificato rileggendo i primi 10 lead di ciascuna fixture).
- **SC-004**: La descrizione per il compositore resta sotto il tetto di FR-005 e il pacchetto per il compositore del modulo `leads` resta sotto il suo tetto anche con 1.000 attività; nessuno dei due contiene righe complete del dataset.
- **SC-005**: Il modulo `leads` elabora 1.000 attività in meno di 1 secondo.
- **SC-006**: Il 100% delle richieste di esecuzione non valide di prova (modulo inesistente, modulo non eseguibile, impostazione sconosciuta, valore fuori intervallo) viene rifiutato prima dell'esecuzione con un messaggio che dice cosa è ammesso.

## Assumptions

- Il cliente tipo del report è chi vende servizi digitali o commerciali alle attività locali; per questo la presenza online debole è la lacuna principale. Altri usi dei lead (per esempio fornitori di prodotti) si potranno servire con impostazioni diverse dopo il lancio.
- I dati reali mostrano poche lacune strutturali (a Milano 10 attività su 100 senza sito e 2 schede non rivendicate; a New York 7 senza sito e 11 non rivendicate): il voto basso con molte recensioni aumenta i lead (a Milano 40 con tutte le lacune, 11 senza quella del voto). È accettato: il report mostra i lead per lacuna, così l'utente vede la composizione.
- Email, social e testi delle recensioni non sono nei dati (spec 002, nessun arricchimento a pagamento): il modulo non li usa. Se in futuro lo scraper li fornirà, saranno nuove lacune o nuovi canali di contatto.
- Pesi, soglie (voto 4,0, 20 recensioni), riduzione per le catene e tetti di dimensione sono valori iniziali, da fissare nel piano e rivedere con i dati reali dopo il lancio.
- La forma della descrizione per il compositore (testo o struttura) e il modo in cui il compositore sceglie impostazioni e moduli sono definiti dalla specifica 004; questa specifica garantisce contenuto, tetto e assenza di dati del dataset.
- La disposizione nel report (tabella, mappa, grafici) è della specifica 005; questa specifica produce solo i dati con nomi stabili.
- Gli altri moduli dell'elenco della 001 (`density`, `hours`, `quality`, `reviewThemes`) non sono implementati qui; `quality` e `reviewThemes` sono "Dopo" e non vengono registrati nel catalogo MVP.
- I numeri nelle etichette dei motivi (per esempio "voto basso (3,4)") vengono dai dati; la loro formattazione nella lingua del report è compito della 005.
