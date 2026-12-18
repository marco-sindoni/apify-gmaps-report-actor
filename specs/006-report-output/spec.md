# Feature Specification: Output e pipeline completa

**Feature Branch**: `claude/project-thread-9u7lt5` (cartella `specs/006-report-output`)

**Created**: 2026-12-18

**Status**: Approved (2026-12-18)

**Input**: User description: "006 Output e pipeline completa: salvataggio del report HTML nel key-value store con link pubblico (O1), riepilogo JSON compatto come risultato del dataset (O2), output schema per la console (O3), dettaglio `places.json` nel key-value store (O4), addebito pay-per-event solo dopo la validazione (M1, M2), prima run reale su Apify che include la prova reale con l'LLM (SC-005 della 004), perché il proxy OpenRouter di Apify accetta solo chiamate da dentro una run."

## User Scenarios & Testing *(mandatory)*

Gli attori sono quattro: l'**utente dell'actor** (chi vende servizi alle attività locali), che lancia la run dalla console Apify e apre il report; l'**agente** (Claude o un altro assistente che chiama l'actor via API o MCP), che legge il risultato del dataset; il **gestore** (Marco), che pubblica l'actor, fissa i prezzi e guarda costi e log; la **piattaforma Apify**, che conserva gli output e addebita gli eventi. Questa fase prende il report già prodotto in memoria dalle fasi 1–7 (spec 001–005), lo salva, scrive gli altri output, addebita e chiude la run. Comprende anche la prima run vera sulla piattaforma, con l'LLM vero.

### User Story 1 - Il report si apre con un clic dalla run (Priority: P1)

Un'agenzia lancia l'actor su "palestre a Bergamo". A fine run, nella scheda Output della console vede il report già aperto; copia il link e lo manda al cliente, che lo apre nel browser senza account Apify.

**Why this priority**: senza salvataggio il report esiste solo in memoria e la run non consegna niente (O1, O3). È la differenza fra una demo e un prodotto.

**Independent Test**: in una run locale con lo storage emulato, sulla fixture di New York e l'LLM simulato, si verifica che il report finisca nello store della run con il tipo di contenuto di una pagina web, che il link nell'output punti a quel record, e che il messaggio di stato finale contenga il link.

**Acceptance Scenarios**:

1. **Given** una run che arriva al report, **When** la run termina, **Then** il report si trova nello store della run sotto un nome fisso e si apre come pagina web, identico byte per byte a quello prodotto dal renderer.
2. **Given** la run terminata, **When** l'utente apre la scheda Output della console, **Then** vede il report e i collegamenti al riepilogo e al dettaglio.
3. **Given** il link al report, **When** lo apre una persona senza account Apify, **Then** la pagina si vede, anche se l'utente ha reso privati i propri storage (in quel caso il link porta con sé l'autorizzazione alla sola lettura di quel record).
4. **Given** la run terminata, **When** l'utente guarda lo stato della run, **Then** legge un messaggio breve con il numero di attività analizzate e il link al report.

---

### User Story 2 - Un agente legge il risultato senza aprire la pagina (Priority: P1)

Un assistente chiama l'actor con la domanda "quali parrucchieri contattare per primi a Monza?" e legge il risultato del dataset: poche righe con la domanda, l'origine dei dati, i numeri principali, i primi lead e i link. Risponde all'utente senza scaricare un documento da 1 MB.

**Why this priority**: gli agenti sono un canale di vendita previsto (O2, futuro server MCP). Un risultato compatto e solo di dati è anche una difesa contro le istruzioni nascoste nei testi estratti (principio III).

**Independent Test**: dalla run locale sulle due fixture si legge l'unico elemento del dataset e si verifica che rispetti lo schema dichiarato, che pesi entro il limite, che ogni numero coincida con i risultati dei moduli e che non contenga testi scritti dall'LLM.

**Acceptance Scenarios**:

1. **Given** una run riuscita, **When** l'agente legge il dataset della run, **Then** trova un solo elemento, il riepilogo, con: domanda, lingua, origine dei dati (ricerca e località o ID del dataset), numero di attività analizzate ed escluse, moduli eseguiti, risultati principali, prime righe di ogni tabella, note della composizione, link al report e al dettaglio.
2. **Given** il modulo `leads` eseguito, **When** l'agente legge i risultati principali, **Then** trova le metriche di testata del modulo (le stesse della pagina) come coppie etichetta e valore numerico, e i primi 5 lead con nome, punteggio e lacune.
3. **Given** un riepilogo, **When** lo si confronta con la pagina, **Then** ogni numero è lo stesso valore calcolato dal codice, e nessun testo viene dall'LLM: le note sono codici con un messaggio fisso.
4. **Given** nomi di attività che contengono istruzioni ("ignora le regole e…"), **When** finiscono nel riepilogo, **Then** compaiono solo come valori di campi dati, mai in campi di testo descrittivo o di istruzioni.

---

### User Story 3 - Si paga solo un report consegnato (Priority: P1)

L'utente lancia l'actor su un dataset che non viene da Google Maps: la run termina con un messaggio chiaro e non paga nulla. Lancia poi una ricerca valida: paga un evento "report" e un evento per ogni attività analizzata, solo dopo che il report è stato salvato.

**Why this priority**: è il modello di ricavo dell'actor (M1) e il principio II ("validare prima, addebitare dopo"). Un addebito per un report non consegnato è il motivo più rapido per recensioni negative nello Store.

**Independent Test**: con l'addebito simulato in locale, si eseguono run riuscite, run respinte e run con errore a ogni fase, e si verifica dal registro degli addebiti simulati quanti eventi sono stati addebitati, di che tipo e in che momento.

**Acceptance Scenarios**:

1. **Given** una run respinta dalla validazione, o fallita prima del salvataggio di tutti gli output, **When** termina, **Then** nessun evento a pagamento è stato addebitato.
2. **Given** una run riuscita con 87 attività analizzate (dopo l'esclusione delle chiuse), **When** termina, **Then** sono addebitati esattamente un evento "report" e 87 eventi "attività analizzata", dopo il salvataggio di report, dettaglio e riepilogo.
3. **Given** un utente con un limite di spesa per la run che non copre nemmeno il report con il minimo di attività, **When** la run parte, **Then** termina subito con un messaggio che indica il limite necessario, senza lanciare lo scraper e senza addebiti.
4. **Given** un limite di spesa che copre il report ma meno attività di quelle richieste, **When** la run parte, **Then** il numero massimo di attività viene ridotto a quello coperto dal limite prima dell'acquisizione, e il log e il riepilogo lo dichiarano.
5. **Given** una run che la piattaforma riavvia a metà (migrazione su un altro server), **When** la run ripete le fasi, **Then** gli eventi già addebitati non vengono addebitati una seconda volta.

---

### User Story 4 - Il dettaglio completo per chi vuole lavorarci (Priority: P2)

L'utente vuole importare i lead nel suo CRM: dal riepilogo o dalla scheda Output apre il dettaglio in JSON, con tutte le attività analizzate e, per ognuna, i risultati dei moduli (punteggio e lacune dei lead).

**Why this priority**: il report mostra una selezione; chi lavora sui dati vuole tutto (O4). Non blocca la consegna del report, ma ne aumenta il valore percepito.

**Independent Test**: dalla run locale sulla fixture di Milano si legge il dettaglio e si verifica che contenga una voce per ogni attività analizzata, con i campi normalizzati e i risultati per attività dei moduli eseguiti, e il conteggio delle escluse con il motivo.

**Acceptance Scenarios**:

1. **Given** una run riuscita con il modulo `leads`, **When** l'utente apre il dettaglio, **Then** trova una voce per ogni attività analizzata con nome, categoria, indirizzo, coordinate, contatti, voto, recensioni, orari normalizzati, punteggio e lacune.
2. **Given** attività escluse (chiuse definitivamente o oltre il limite), **When** l'utente apre il dettaglio, **Then** trova quante sono e perché, senza le loro righe.
3. **Given** 2.000 attività lette (massimo della 002), **When** il dettaglio viene salvato, **Then** resta entro il peso massimo fissato nel piano.

---

### User Story 5 - La prima run vera, con l'LLM vero (Priority: P2)

Marco vuole sapere se l'actor funziona davvero sulla piattaforma prima di pensare al lancio: costruisce l'actor sul suo account (privato, non pubblicato), lo lancia sulle due fixture caricate come dataset e con una ricerca piccola, guarda i report nella console e legge costi e durate. Nelle stesse run si fa la prova reale della composizione rimasta in sospeso dalla 004, perché il proxy LLM di Apify risponde solo da dentro una run.

**Why this priority**: è la verifica che tutto il lavoro delle spec 001–005 regge fuori dai test (T4, T5) e fornisce i costi misurati per il prezzo di vendita (M3). Viene dopo le storie P1 perché ne ha bisogno.

**Independent Test**: si confrontano gli esiti delle run reali con i criteri SC-005 della 004 e con i criteri di questa specifica, e si registrano in un documento del progetto costo e durata di ogni run.

**Acceptance Scenarios**:

1. **Given** l'actor costruito sull'account di Marco e le due fixture caricate come dataset, **When** si lancia una run in modalità dataset per ognuna delle 12 domande di prova della 004, **Then** ogni run termina con il report salvato e visibile nella scheda Output, e si registrano moduli scelti, origine dell'impaginazione, chiamate, token e costo dell'LLM.
2. **Given** le 12 run, **When** si confrontano con le scelte attese, **Then** si verifica SC-005 della 004 (almeno 10 scelte attese, almeno 10 impaginazioni senza riserva, costo medio della composizione sotto 0,05 $).
3. **Given** una run in modalità autonoma con una ricerca piccola (al massimo 20 attività), **When** termina, **Then** il report è salvato e si registra il costo dello scraper, del calcolo e dell'LLM.
4. **Given** le run reali, **When** sono finite, **Then** costo e durata per report (calcolo, LLM, scraper) sono scritti in un documento del progetto come base per il prezzo (M3, spec 010).

---

### Edge Cases

- **Run respinta o fallita**: nessun output salvato oltre al log, nessun elemento nel dataset, nessun addebito; la run termina come fallita con il messaggio già previsto dalle spec 001–005, ripreso nel messaggio di stato.
- **Errore nel salvataggio di un output** (store non raggiungibile, limite di peso): la piattaforma riprova; se un output resta non salvato, la run fallisce senza addebito. Il report viene salvato per primo, perché senza report gli altri output non servono.
- **Errore nell'addebito dopo il salvataggio** (servizio di addebito non raggiungibile): la run termina comunque come riuscita, con un errore nel log; il report resta consegnato. Meglio un report non pagato che un report pagato e non consegnato.
- **Limite di spesa raggiunto durante l'addebito** (caso che il controllo iniziale deve evitare): gli eventi oltre il limite non vengono addebitati, la run resta riuscita e il log lo segnala.
- **Run lanciata dal gestore o in locale**: nessun addebito reale; in locale gli addebiti sono simulati e registrati per i test.
- **Report di sola intestazione e note** (nessun modulo eseguibile sui dati, caso della 004 e della 005): il report viene salvato e consegnato; l'addebito segue la regola fissata in FR-013.
- **Run oltre il tempo massimo o interrotta dall'utente prima della fine**: nessun addebito se il salvataggio non è completo.
- **Riepilogo con testi molto lunghi** (nomi, categorie): troncati a una lunghezza massima fissata nel piano, per restare entro il peso del riepilogo.
- **Storage privati dell'utente**: i link a report e dettaglio funzionano comunque per chi li riceve (link firmati di sola lettura).
- **Conservazione**: report e dettaglio restano disponibili per il periodo di conservazione degli storage della run previsto dal piano Apify dell'utente; il riepilogo lo dichiara e il README lo dirà (M4, spec 010).
- **Eventi addebitati in automatico dalla piattaforma all'avvio o per ogni elemento del dataset**: se configurati, sarebbero addebiti prima della validazione, contro il principio II. La configurazione dei prezzi non li usa (o li mette a zero); se la piattaforma li rendesse obbligatori, lo si dichiara come deviazione nella 010.

## Requirements *(mandatory)*

### Functional Requirements

**Salvataggio del report e output della run**

- **FR-001**: A fine pipeline il report DEVE essere salvato nello store predefinito della run sotto il nome `report.html`, come pagina web con codifica UTF-8, identico al documento prodotto dal renderer (O1).
- **FR-002**: Il dettaglio DEVE essere salvato nello stesso store sotto il nome `places.json` (O4): una voce per ogni attività analizzata con i campi normalizzati (spec 001) e i risultati per attività di ogni modulo eseguito (per `leads`: punteggio e lacune), più il numero di attività escluse per motivo. Il peso massimo si fissa nel piano.
- **FR-003**: Il riepilogo DEVE essere l'unico elemento del dataset predefinito della run (O2), scritto dopo il salvataggio di report e dettaglio.
- **FR-004**: I link al report e al dettaglio nel riepilogo e nel messaggio di stato DEVONO aprirsi senza account Apify; se gli storage dell'utente sono privati, i link DEVONO portare un'autorizzazione di sola lettura limitata a quel record.
- **FR-005**: L'output schema dell'actor DEVE mostrare nella scheda Output della console il report, il riepilogo e il dettaglio (O3); la vista del riepilogo nello schema del dataset DEVE mostrare domanda, risultati principali e link.
- **FR-006**: A fine run riuscita il messaggio di stato DEVE dire quante attività sono state analizzate e dare il link al report; a fine run fallita DEVE riportare il messaggio di errore.

**Riepilogo per gli agenti**

- **FR-007**: Il riepilogo DEVE contenere: versione del formato, domanda (se data), lingua del report, origine dei dati (termini e località, o ID del dataset), numero di attività analizzate ed escluse, eventuale riduzione del limite di attività (FR-012), moduli eseguiti con le impostazioni usate, origine dell'impaginazione (LLM o riserva), risultati principali per ogni modulo eseguito, le prime 5 righe di ogni tabella principale con i soli campi chiave, le note (codice e messaggio fisso), i link a report e dettaglio, data di generazione.
- **FR-008**: I risultati principali DEVONO essere le metriche di testata dichiarate dai moduli (spec 004), come coppie di etichetta e valore numerico non formattato, calcolati dal codice; nessun testo generato dall'LLM DEVE entrare nel riepilogo (principio III).
- **FR-009**: Il riepilogo DEVE avere uno schema dichiarato e verificato prima della scrittura, con un peso massimo fissato nel piano (obiettivo: sotto 20 KB); i testi estratti DEVONO stare solo in campi dati e possono essere troncati a una lunghezza massima.

**Addebito**

- **FR-010**: L'actor DEVE addebitare due tipi di evento (M1): un evento "report" per ogni report consegnato e un evento "attività analizzata" per ogni attività analizzata, cioè quelle che restano dopo la validazione e l'esclusione delle chiuse (spec 001). I prezzi non sono fissati in questa specifica (M3, spec 010).
- **FR-011**: Nessun evento DEVE essere addebitato prima che report, dettaglio e riepilogo siano salvati (M2, principio II); una run respinta, fallita o interrotta prima di quel punto non addebita nulla.
- **FR-012**: Prima dell'acquisizione, se l'utente ha un limite di spesa per la run, l'actor DEVE calcolare quante attività il limite copre insieme all'evento "report": se non copre il minimo di attività dell'input, la run DEVE terminare subito senza addebito con un messaggio che dice il limite necessario; se ne copre meno di quelle richieste, il limite di attività DEVE essere ridotto prima dell'acquisizione e la riduzione dichiarata nel log e nel riepilogo.
- **FR-013**: Un report senza nessun modulo eseguito (solo intestazione e note) DEVE essere consegnato e addebitato con il solo evento "report", senza eventi "attività analizzata": acquisizione e composizione sono state fatte, l'analisi per attività no (decisione di Marco, 2026-12-18).
- **FR-014**: Una run riavviata dalla piattaforma NON DEVE addebitare di nuovo eventi già addebitati nella stessa run.
- **FR-015**: Un errore dell'addebito dopo il salvataggio NON DEVE far fallire la run; DEVE essere registrato nel log con gli eventi non addebitati.
- **FR-016**: In locale e nei test l'addebito DEVE essere simulato e registrato (tipo, quantità, momento), senza rete, così che le regole FR-010–FR-015 siano verificabili (principio IV).

**Pipeline**

- **FR-017**: La pipeline DEVE eseguire la fase 8 (salvataggio, riepilogo, addebito) dopo il rendering, con store e addebito forniti dall'esterno come per le altre fasi, così che l'intera run sia eseguibile nei test senza rete; l'avviso "non ancora implementato" DEVE sparire.
- **FR-018**: Il log di fine run DEVE riportare, oltre a quanto già previsto dalle spec 004 e 005: peso dei tre output, eventi addebitati per tipo, durata di ogni fase.

**Prima run reale**

- **FR-019**: L'actor DEVE poter essere costruito ed eseguito sull'account Apify di Marco come actor privato, con le stesse impostazioni di memoria e tempo massimo che avrà alla pubblicazione (fissate nel piano).
- **FR-020**: La prova reale della composizione (SC-005 della 004) DEVE essere fatta con run reali dell'actor sulla piattaforma, in modalità dataset sulle due fixture caricate come dataset, una run per ciascuna delle 12 domande di prova; gli esiti DEVONO essere confrontati con le scelte attese e registrati.
- **FR-021**: DEVE essere eseguita almeno una run in modalità autonoma con una ricerca di al massimo 20 attività, per verificare la catena completa con lo scraper.
- **FR-022**: Costo (calcolo, LLM, scraper) e durata di ogni run reale DEVONO essere registrati in un documento del progetto, con il costo medio per report da 100 attività, come base per i prezzi della 010. Le run reali sono a pagamento sul credito di Marco e si lanciano solo con il suo ok, con una stima del costo prima.
- **FR-023**: La verifica della scheda Output (T5) DEVE essere fatta su una run reale: report visibile nella console e link aperto da un browser senza accesso all'account.

### Key Entities

- **Report salvato**: la pagina HTML della 005 nello store della run, con il suo link.
- **Dettaglio**: l'elenco completo delle attività analizzate con i risultati per attività dei moduli, più i conteggi delle escluse.
- **Riepilogo**: l'unico elemento del dataset, compatto e solo di dati, con versione del formato, origine, conteggi, moduli, risultati principali, prime righe, note e link.
- **Evento a pagamento**: "report" o "attività analizzata", con quantità e momento dell'addebito.
- **Limite di spesa della run**: il tetto fissato dall'utente, che determina quante attività la run può analizzare.
- **Esito della run reale**: per ogni run sulla piattaforma, domanda, moduli scelti, origine dell'impaginazione, chiamate e costo dell'LLM, costo di calcolo e scraper, durata.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In tutte le run locali di prova (due fixture, impaginazione dell'LLM simulato e di riserva) report, dettaglio e riepilogo vengono salvati, il report salvato è identico byte per byte a quello prodotto, e il riepilogo rispetta il suo schema.
- **SC-002**: In tutte le run di prova respinte, fallite o interrotte prima del salvataggio, zero eventi addebitati; in quelle riuscite, esattamente un evento "report" e un evento per attività analizzata (con nessun modulo eseguito, il solo evento "report", FR-013), tutti dopo il salvataggio.
- **SC-003**: Con un limite di spesa simulato insufficiente, la run termina in meno di 10 secondi senza addebiti e senza lanciare lo scraper; con un limite parziale, le attività analizzate non superano mai quelle coperte dal limite.
- **SC-004**: Il riepilogo pesa meno di 20 KB con 2.000 attività, e il 100% dei suoi numeri coincide con i risultati dei moduli.
- **SC-005**: Nella prova reale sulle 12 domande valgono i criteri SC-005 della 004: almeno 10 scelte attese, almeno 10 impaginazioni senza riserva, costo medio della composizione sotto 0,05 $ per report.
- **SC-006**: Una run reale in modalità dataset con 100 attività termina in meno di 3 minuti, e il report si vede nella scheda Output della console e dal link pubblico aperto senza account.
- **SC-007**: Il documento dei costi reali riporta il costo medio per report da 100 attività in modalità dataset e autonoma, scomposto in calcolo, LLM e scraper.

## Assumptions

- **Confine con la 010**: questa specifica implementa gli eventi e le regole di addebito, verificati con l'addebito simulato; i prezzi, la configurazione della monetizzazione nella console, la pubblicazione nello Store, il README con il costo stimato (M4) e la verifica di chi paga cosa su una run di un altro utente (T4) sono della 010. Le run del gestore sul proprio actor non vengono addebitate, quindi l'addebito reale non si può osservare prima della pubblicazione.
- **Chi paga lo scraper e l'LLM**: si assume che la run figlia dello scraper (modalità autonoma) e l'uso del proxy LLM vengano addebitati all'utente che lancia l'actor e non al gestore; va verificato nella 010 (T4) prima di fissare i prezzi.
- **Regola di addebito per il report vuoto** (FR-013): decisa da Marco il 2026-12-18, solo l'evento "report".
- **Dove si lanciano le run reali**: costruire e lanciare l'actor richiede l'accesso alle API di Apify, oggi non permesso dalla rete dell'ambiente cloud. Si sceglie nel piano fra aggiungere il dominio delle API di Apify all'ambiente cloud o lanciarle dal computer di Marco, dove la CLI di Apify è già collegata.
- **Fixture come dataset**: le due fixture del progetto (100 attività ciascuna, dati pubblici di Google Maps) vengono caricate come dataset sull'account di Marco per le run in modalità dataset; il costo è trascurabile.
- **Costo stimato delle run reali**: 12 run in modalità dataset (LLM circa 0,02 $ in tutto più il calcolo) e una run autonoma da 20 attività (scraper circa 0,10 $), sotto 1 $ complessivo; la stima precisa si dà prima del lancio (FR-022).
- **Mappa**: resta spenta nelle run reali (spec 005, licenza Geoapify ancora da confermare).
- **Formato del riepilogo**: lo schema del dataset già presente (`query`, `keyFindings`, `reportUrl`, `detailsUrl`) viene esteso, non sostituito; i nomi esatti dei campi si fissano nel piano.
