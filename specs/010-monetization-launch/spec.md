# Feature Specification: Monetizzazione e lancio

**Feature Branch**: `claude/project-thread-xzoc83` (cartella `specs/010-monetization-launch`)

**Created**: 2026-12-19

**Status**: Approved (Marco, 2026-12-19)

**Aggiornata**: 2026-12-19, dopo l'unione di 008 (PR 10) e 009 (PR 11) su `main`: quattro moduli MVP e report interamente nella lingua della domanda. Riallineata dopo l'approvazione con 011 (scelta dei moduli in due passi, PR 13), 012 (report solo in italiano o inglese, PR 15) e 013 (registrazione anonima delle domande, PR 16): costi misurati aggiornati, lingue, avviso privacy e variabili della telemetria al lancio.

**Input**: User description: "Spec 010: monetizzazione e lancio. Prezzi pay-per-event calcolati dai costi misurati (scraper circa 0,38 $/100 luoghi, LLM + calcolo circa 0,002 $ per report da 100 luoghi; `docs/run-reali.md`, `docs/run-reali-007.md`), verifica dell'addebito al cliente finale dopo la pubblicazione, licenza Geoapify per la mappa (oggi spenta), README con costo totale, pubblicazione nello Store. Requisiti M1–M4, T4, L1, L2, O11; costituzione principi II e VI."

## Contesto: chi paga cosa (stato al 2026-12-19)

Gli attori sono il **gestore** (Marco, che pubblica l'actor e incassa), il **cliente** (chi lancia l'actor dallo Store o da un agente AI, con il proprio account Apify) e la **piattaforma** (Apify, che addebita, trattiene la commissione e paga il gestore).

Con il modello pay per event (documentazione Apify letta il 2026-12-19, sorgenti in `apify/apify-docs`):

- Il cliente paga gli eventi dell'actor (`report`, `place-analyzed`, spec 006). Il gestore riceve l'80% e Apify trattiene il 20%.
- L'uso della piattaforma della run (calcolo, storage) è **a carico del gestore**, sottratto dal suo incasso. Contano solo i clienti con piano a pagamento: per i clienti con piano gratuito il gestore non incassa nulla e Apify copre l'uso della piattaforma.
- Lo scraper (compass) è un actor a pagamento a sé: in modalità autonoma la nostra run lo lancia con il token del cliente, quindi **si assume** che i suoi eventi vadano sul conto del cliente. Lo stesso per il proxy LLM di Apify (anch'esso un actor a eventi, `apify/openrouter`). Questa ipotesi non si può osservare con le run del gestore sul proprio actor: va verificata dopo la pubblicazione (US3).
- Aumentare i prezzi o aggiungere un evento a pagamento dopo che l'actor ha clienti paganti richiede 14 giorni di preavviso ed è possibile una volta al mese; ridurli è immediato. Prima del primo cliente pagante ogni cambio è immediato.

Costi misurati (2026-12-18/19, run reali dalla 006 alla 013: `docs/run-reali*.md`):

| Voce | Chi la paga | Costo per un report da 100 attività |
|---|---|---|
| Calcolo e storage della nostra run | gestore (solo clienti paganti) | 0,0004–0,0008 $ da dataset; 0,0014 $ in modalità autonoma (la run attende lo scraper) |
| LLM (proxy OpenRouter di Apify) | cliente (da verificare) | 0,0017–0,0033 $ (scelta dei moduli in due passi dalla 011) |
| Registrazione anonima della run (013) | gestore | meno di 0,0001 $ |
| Scraper compass, solo modalità autonoma | cliente (da verificare) | 0,40 $ al livello FREE, 0,30 BRONZE, 0,20 SILVER, 0,15 GOLD (0,004–0,0015 $ per attività, listino del 2026-12-19) |

Il costo vivo del gestore è quindi trascurabile (meno di un millesimo di dollaro per report): il prezzo si fissa sul valore per il cliente e sul confronto con lo Store, non sul recupero dei costi.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Prezzi chiari e calcolati (Priority: P1)

Il gestore vuole sapere a quanto vendere il servizio e quanto guadagna per report. La specifica produce un documento dei prezzi con il calcolo: costi misurati per voce, prezzo proposto per evento e per livello di sconto dello Store, costo totale per il cliente in modalità autonoma e da dataset, margine del gestore, confronto con actor simili dello Store. Il gestore approva i prezzi e li inserisce nella console di Apify.

**Why this priority**: è la richiesta aperta di Marco dal 2026-12-13 (requisito M3) e senza prezzi l'actor non si pubblica.

**Independent Test**: si verifica che il documento contenga, per 10, 100 e 1.000 attività e per ogni livello di sconto, il costo totale per il cliente e il margine del gestore, ricalcolabili dai prezzi e dai costi misurati citati.

**Acceptance Scenarios**:

1. **Given** i costi misurati delle run reali, **When** il gestore legge il documento dei prezzi, **Then** trova per un report da 100 attività il costo per il cliente in modalità autonoma (scraper + LLM + eventi) e da dataset (LLM + eventi), e il margine netto del gestore (80% degli eventi meno l'uso della piattaforma e la registrazione anonima).
2. **Given** i prezzi proposti, **When** il margine del gestore viene calcolato con il costo di calcolo più alto misurato (0,0014 $) moltiplicato per tre, **Then** il margine resta positivo per ogni dimensione da 10 a 1.000 attività e per ogni livello di sconto.
3. **Given** il listino di actor simili nello Store (scraper di Google Maps, analisi della concorrenza di compass, altri report a pagamento), **When** il gestore confronta i prezzi, **Then** il documento indica per ciascuno il prezzo per 100 attività e cosa offre in più o in meno il nostro report.

---

### User Story 2 - Il cliente conosce il costo totale prima di lanciare (Priority: P1)

Chi trova l'actor nello Store vuole sapere quanto spende in tutto, scraper compreso, prima di premere "Start". Il README e le descrizioni dell'input riportano il costo stimato per 10, 100 e 1.000 attività nelle due modalità, spiegano che lo scraper è addebitato a parte da compass, e il limite di spesa impostato dal cliente vale per tutta la run, scraper compreso.

**Why this priority**: lo chiede la costituzione (principio VI, "il README dichiara il costo totale stimato") ed è il motivo principale per cui un cliente si fida a lanciare un actor che ne lancia un altro a pagamento.

**Independent Test**: si legge il README e si verifica che i costi dichiarati coincidano con il documento dei prezzi; si lancia l'actor in modalità autonoma con un limite di spesa basso (in simulazione e poi su una run reale con l'ok di Marco) e si verifica che la spesa totale della run e della run figlia dello scraper non superi il limite.

**Acceptance Scenarios**:

1. **Given** il README pubblicato, **When** il cliente cerca il costo, **Then** trova una tabella con il costo totale stimato per 10, 100 e 1.000 attività, in modalità autonoma e da dataset, con la voce dello scraper separata e l'indicazione che il prezzo dello scraper dipende dal suo piano Apify.
2. **Given** un limite di spesa di 0,50 $ in modalità autonoma con 100 attività richieste, **When** la run parte, **Then** il numero di attività cercate viene ridotto in modo che scraper ed eventi del report stiano insieme sotto il limite, e il report dice quante attività sono state cercate e perché.
3. **Given** un limite di spesa che non copre nemmeno il minimo (scraper e report per 10 attività), **When** la run parte, **Then** si ferma prima di lanciare lo scraper, senza alcun addebito, con un messaggio che indica il limite minimo da impostare.
4. **Given** la modalità da dataset, **When** il limite di spesa è impostato, **Then** vale la regola già in uso (spec 006): niente scraper, il limite copre solo gli eventi del report.

---

### User Story 3 - Verifica di chi paga cosa dopo la pubblicazione (Priority: P1)

Il gestore vuole essere sicuro, prima di promuovere l'actor, che lo scraper e l'LLM siano addebitati al cliente e non a lui, e che gli eventi `report` e `place-analyzed` arrivino al cliente con i prezzi giusti. Dopo la pubblicazione, Marco lancia l'actor da un secondo account Apify (cliente di prova) in modalità autonoma e da dataset; poi si confrontano le voci di spesa dei due account con il risultato atteso, scritto prima della prova.

**Why this priority**: se lo scraper finisse sul conto del gestore, ogni report da 100 attività gli costerebbe 0,40 $ invece di meno di un millesimo; i prezzi andrebbero rifatti. È il requisito T4, rimandato fino alla pubblicazione perché le run del gestore sul proprio actor non vengono addebitate.

**Independent Test**: una run autonoma da 20 attività e una run da dataset dal conto di prova; si verifica nel conto di prova che compaiano gli eventi dell'actor, la run dello scraper con i suoi eventi e l'uso del proxy LLM; nel conto del gestore che compaia solo l'uso della piattaforma della nostra run (e, se il conto di prova è a pagamento, l'incasso).

**Acceptance Scenarios**:

1. **Given** l'actor pubblicato e il conto di prova, **When** Marco lancia una run autonoma da 20 attività, **Then** sul conto di prova risultano 1 evento `report`, 20 eventi `place-analyzed` (o il numero di attività analizzate), la run figlia dello scraper con i suoi eventi `place-scraped` e l'uso del proxy LLM; nessuna di queste voci compare sul conto del gestore.
2. **Given** la stessa prova, **When** le voci osservate non coincidono con quelle attese (per esempio lo scraper addebitato al gestore), **Then** l'actor resta senza promozione, il documento dei prezzi viene aggiornato con il costo reale e Marco decide i nuovi prezzi prima di procedere.
3. **Given** un dataset incompatibile lanciato dal conto di prova, **When** la run termina, **Then** sul conto di prova non risulta alcun evento a pagamento dell'actor (principio II).
4. **Given** l'esito della prova, **When** è completa, **Then** un documento (`docs/verifica-addebito.md`) riporta per ogni run le voci attese e osservate, con gli identificativi delle run, e i requisiti M3 e T4 di `docs/requisiti.md` vengono aggiornati.

---

### User Story 4 - Pubblicazione nello Store (Priority: P2)

Il gestore pubblica l'actor nello Store con un nome e una descrizione trovabili, un README in inglese per i clienti, le descrizioni degli eventi a pagamento, le categorie e un esempio di report. Le operazioni nella console (configurazione della monetizzazione, dati di fatturazione, pubblicazione) le fa Marco seguendo una lista di passi preparata dalla specifica; il codice e i testi arrivano con la pull request.

**Why this priority**: è il lancio vero e proprio, ma dipende dalle US1 e US2 (prezzi e costi dichiarati). I quattro moduli MVP (`leads`, `density`, `hours`, `explore`) sono su `main` dal 2026-12-19.

**Independent Test**: si verifica la lista dei passi nella console su una copia privata dell'actor, poi la pagina dello Store dopo la pubblicazione: titolo, descrizione, README, prezzi degli eventi, esempio di report, scheda Output.

**Acceptance Scenarios**:

1. **Given** la pull request unita, **When** Marco segue la lista dei passi, **Then** l'actor risulta pubblico con slug `google-maps-market-report`, evento principale `place-analyzed`, eventi `report` e `place-analyzed` con i prezzi approvati per ogni livello di sconto, eventi automatici `apify-actor-start` e `apify-default-dataset-item` rimossi (requisito M1) e importo minimo del limite di spesa impostato.
2. **Given** la pagina dello Store, **When** un cliente la apre, **Then** vede in cima cosa produce l'actor (report interattivo con zone poco servite, lead da contattare, fasce orarie scoperte, e filtri, raggruppamenti e classifiche per le altre domande), le lingue supportate, un'immagine o un link a un report di esempio, il costo totale stimato, la nota sulla privacy e i limiti dichiarati (dati relativi all'area raccolta, nessun dato di popolazione).
3. **Given** il README, **When** viene confrontato con il comportamento dell'actor, **Then** ogni impostazione dell'input, ogni output (report, dettaglio, riepilogo) e ogni evento a pagamento descritto esiste davvero, con gli stessi nomi.

---

### User Story 5 - Mappa di sfondo solo con licenza confermata (Priority: P2)

Il gestore vuole accendere la mappa con lo sfondo stradale (spec 005) solo se le condizioni di Geoapify permettono di incorporare le tessere in file consegnati ai clienti, e senza pagare nulla finché il servizio non ha entrate stabili. La specifica prepara la richiesta a Geoapify, registra la risposta e, se positiva, guida l'accensione.

**Why this priority**: la mappa migliora il report ma non serve al lancio: senza conferma si pubblica con lo sfondo neutro, come oggi.

**Independent Test**: si verifica che la richiesta a Geoapify sia stata inviata da Marco e la risposta registrata; se la risposta è positiva, che con la mappa accesa un report di prova mostri lo sfondo e l'attribuzione richiesta, e che il contatore dei crediti resti sotto il tetto.

**Acceptance Scenarios**:

1. **Given** la bozza della richiesta preparata dalla specifica, **When** Marco la invia dal proprio indirizzo, **Then** la risposta di Geoapify viene registrata in `docs/requisiti.md` (O11) con la data e il testo rilevante.
2. **Given** una risposta che permette l'uso, **When** Marco accende la mappa con il suo ok, **Then** i report mostrano lo sfondo con l'attribuzione richiesta da Geoapify, e oltre il tetto giornaliero di crediti lo sfondo torna neutro senza errori (comportamento già della 005).
3. **Given** nessuna risposta o una risposta negativa, **When** l'actor viene pubblicato, **Then** la mappa resta spenta e il README non promette lo sfondo stradale.

---

### User Story 6 - Differenze rispetto all'analisi della concorrenza di compass (Priority: P3)

Il gestore vuole dire nel README perché il nostro report vale la spesa rispetto all'add-on "competitor analysis" dello scraper di compass (0,016–0,025 $ per concorrente analizzato). Con l'ok di Marco si prova l'add-on su una piccola ricerca e si annotano le differenze (requisito L2).

**Why this priority**: aiuta la presentazione nello Store ma non blocca il lancio.

**Independent Test**: una prova con al massimo 10 concorrenti (sotto 0,30 $), con un confronto scritto fra output dell'add-on e nostro report sugli stessi dati.

**Acceptance Scenarios**:

1. **Given** l'ok di Marco alla spesa, **When** l'add-on viene provato, **Then** un documento elenca cosa produce, a che prezzo, e cosa il nostro report aggiunge o non copre, e il README ne riporta la sintesi senza nominare il prodotto in modo denigratorio.

---

### Edge Cases

- **Cliente con piano gratuito di Apify**: paga gli eventi con il credito gratuito mensile, ma il gestore non incassa e Apify copre l'uso della piattaforma. Il prezzo per il livello FREE non deve essere così alto da impedire di provare l'actor su almeno 100 attività con il credito gratuito di 5 $ (scraper compreso).
- **Prezzo dello scraper cambiato da compass**: il costo totale nel README diventa sbagliato. Il documento dei prezzi indica la data del listino; il limite di spesa (US2) usa il prezzo letto al momento della run, non un valore scritto nel codice.
- **Prezzo dello scraper non leggibile al momento della run**: la run usa il prezzo più alto noto (livello FREE) per riservare il budget, così il limite non viene mai superato.
- **Lo scraper restituisce meno attività di quelle cercate**: gli eventi `place-analyzed` contano solo le attività analizzate (regola della 006); lo scraper addebita solo quelle trovate.
- **Run interrotta dalla piattaforma o riavviata**: nessun doppio addebito (requisito M2, già fatto nella 006).
- **Agente AI che paga senza account Apify** (pagamenti per agenti di Apify): l'actor gira con permessi limitati, quindi è già idoneo; la verifica di questo canale è fuori da questa specifica.
- **Prima pubblicazione e prezzi da correggere**: finché l'actor non ha clienti paganti un aumento è immediato; dopo vale il preavviso di 14 giorni. Il documento dei prezzi lo ricorda e la lista dei passi raccomanda di correggere i prezzi subito dopo la verifica (US3), prima di promuovere l'actor.
- **Risposta di Geoapify ambigua o parziale**: si tratta come negativa; la mappa resta spenta.

## Requirements *(mandatory)*

### Functional Requirements

**Prezzi (US1)**

- **FR-001**: La specifica DEVE produrre un documento dei prezzi in italiano (`docs/prezzi.md`) con: costi misurati per voce e chi li paga, con la fonte (run reali e listini con data); prezzi proposti per `report` e `place-analyzed` per i livelli FREE, BRONZE, SILVER e GOLD; costo totale per il cliente e margine netto del gestore per 10, 100 e 1.000 attività, in modalità autonoma e da dataset; confronto con almeno quattro actor simili dello Store.
- **FR-002**: Prezzi (livello "medio", scelto da Marco il 2026-12-19):

  | Evento | FREE | BRONZE | SILVER | GOLD |
  |---|---|---|---|---|
  | `report` (uno per run) | 0,05 $ | 0,05 $ | 0,04 $ | 0,03 $ |
  | `place-analyzed` (per attività) | 0,001 $ | 0,001 $ | 0,0008 $ | 0,0006 $ |

  Per un report da 100 attività il cliente FREE paga 0,15 $ di eventi; con lo scraper (0,40 $) e l'LLM (0,002 $) circa 0,55 $ in modalità autonoma. Il gestore incassa 0,12 $ (80%) meno al massimo 0,0015 $ di piattaforma. Alternative scartate: più basso (0,02 $ + 0,0005 $/attività, 0,07 $ per 100) per stare vicino al prezzo dello scraper; più alto (0,10 $ + 0,002 $/attività, 0,30 $ per 100) in linea con gli add-on di analisi dello Store.
- **FR-003**: I prezzi approvati DEVONO coprire il costo misurato di calcolo e storage della run moltiplicato per tre, a ogni livello di sconto e per ogni dimensione da 10 a 1.000 attività (principio VI).
- **FR-004**: Gli eventi automatici `apify-actor-start` e `apify-default-dataset-item` NON DEVONO essere attivi (requisito M1: scatterebbero prima della validazione o per il riepilogo, contro il principio II). Il documento dei prezzi DEVE indicare il costo di questa scelta (i primi 5 secondi di calcolo gratuiti a cui si rinuncia, stimati dalle run reali).
- **FR-005**: L'importo minimo del limite di spesa per run DEVE essere fissato al costo di un report da 10 attività (evento `report` + 10 `place-analyzed`), arrotondato per eccesso al centesimo.

**Costo totale e limite di spesa (US2)**

- **FR-006**: In modalità autonoma il limite di spesa del cliente DEVE coprire insieme la run dello scraper e gli eventi del report: prima di lanciare lo scraper, il numero di attività cercate viene ridotto in modo che il costo massimo dello scraper (prezzo per attività del livello del cliente, o il più alto noto se non leggibile) più gli eventi del report per quelle attività stia nel limite; la run dello scraper viene lanciata con un proprio limite di spesa pari alla sua parte.
- **FR-007**: Se il limite non copre scraper ed eventi per almeno 10 attività, la run DEVE fermarsi prima di lanciare lo scraper, senza addebiti, con un messaggio in inglese che indica il limite minimo da impostare (stessa forma del messaggio della 006).
- **FR-008**: Quando le attività cercate vengono ridotte per il limite, il report e il riepilogo DEVONO dirlo con il numero richiesto e quello applicato (comportamento della 006 esteso allo scraper).
- **FR-009**: Il README pubblico DEVE contenere la tabella del costo totale stimato (FR-001) per 10, 100 e 1.000 attività nelle due modalità, con la voce dello scraper separata, la data del listino e la nota che il prezzo dello scraper dipende dal piano Apify del cliente; le descrizioni di `maxPlaces` e `datasetId` nell'input DEVONO riportare il costo per 100 attività.

**Verifica dell'addebito (US3)**

- **FR-010**: Prima della prova la specifica DEVE scrivere le voci attese per ciascuna run di verifica (eventi dell'actor, eventi dello scraper, uso del proxy LLM, uso della piattaforma) e su quale conto devono comparire.
- **FR-011**: La verifica DEVE comprendere almeno: una run autonoma da 20 attività, una run da dataset con una fixture del progetto, una run con dataset incompatibile, tutte lanciate da un conto Apify diverso da quello del gestore. Le run si lanciano solo con l'ok di Marco; costo stimato per il conto di prova sotto 0,50 $.
- **FR-011a**: Per ogni run di verifica DEVE esserci il record anonimo della 013 con `operatorRun: false` e gli eventi addebitati uguali a quelli visti sul conto di prova.
- **FR-012**: L'esito DEVE essere registrato in `docs/verifica-addebito.md` (voci attese e osservate, identificativi delle run, data) e i requisiti M3 e T4 DEVONO essere aggiornati in `docs/requisiti.md`.
- **FR-013**: Se le voci osservate non coincidono con quelle attese, l'actor NON DEVE essere promosso e il documento dei prezzi DEVE essere ricalcolato con i costi reali prima di una nuova decisione di Marco.

**Pubblicazione (US4)**

- **FR-014**: La pull request DEVE contenere un README pubblico in inglese per lo Store (cosa fa, per chi, esempio di report, input, output, costo totale, limiti dichiarati, privacy) e spostare le istruzioni per lo sviluppo in un documento per gli sviluppatori in italiano.
- **FR-014a**: Il README DEVE dichiarare le lingue: il report è interamente in italiano o in inglese, nella lingua della domanda, e in inglese per domande in altre lingue (spec 012); testi fissi, note dei moduli e numeri seguono la stessa lingua, mentre il riepilogo nel dataset e `places.json` restano in inglese perché li leggono i programmi. Gli esempi di report collegati dal README DEVONO essere almeno uno in inglese e uno in italiano, e coprire i quattro moduli.
- **FR-015**: La sezione privacy del README (già scritta nella 013 per la registrazione anonima) DEVE dire anche: quali dati vanno all'LLM (profilo dei campi, aggregati e selezioni, mai le righe complete), che i testi estratti sono trattati come dati non fidati, che a Geoapify (se accesa) vanno solo zoom e numeri delle tessere, che fuori dagli storage della run del cliente resta solo il record anonimo della 013. Prima della pubblicazione la sezione DEVE essere confrontata campo per campo con quello che il record registra davvero (spec 013, FR-013) e la descrizione del campo della domanda DEVE rimandare a quella sezione.
- **FR-015a**: Sull'actor pubblico DEVONO essere impostate le variabili della registrazione anonima: `REPORT_TELEMETRY=on`, `REPORT_TELEMETRY_TOKEN` (segreta, token limitato del gestore) e `REPORT_TELEMETRY_OPERATOR_USER_ID`; la pianificazione mensile della pulizia DEVE risultare attiva. La variabile `REPORT_LAYOUT_DIAGNOSTICS` NON DEVE essere impostata (spec 012: salverebbe le risposte scartate nello store del cliente). La lista dei passi (FR-018) contiene questi controlli.
- **FR-016**: Titolo, descrizione breve, categorie dello Store e descrizioni in inglese dei due eventi a pagamento DEVONO essere fissati nella specifica dei passi (titolo attuale: "Google Maps Market Report: Gaps, Leads & Opening Hours"; slug `google-maps-market-report`, requisito L1).
- **FR-017**: La memoria massima della run DEVE essere limitata (la documentazione di Apify lo raccomanda per i prezzi a evento): massimo 1.024 MB, minimo 512 MB, sulla base della memoria massima misurata (189 MB).
- **FR-018**: La specifica DEVE fornire una lista ordinata dei passi nella console per Marco (dati di fatturazione, configurazione della monetizzazione con i prezzi approvati, eventi automatici da rimuovere, importo minimo del limite, variabili d'ambiente dell'actor pubblico (FR-015a), pubblicazione, controllo della pagina dello Store) e i passi DEVONO essere provati su una copia privata prima della pubblicazione.
- **FR-019**: La pubblicazione DEVE avvenire solo con l'ok esplicito di Marco (i moduli MVP sono completi: 008 e 009 unite su `main` il 2026-12-19): la pubblicazione rende l'actor visibile a chiunque e non si annulla senza lasciare traccia.

**Mappa (US5)**

- **FR-020**: La specifica DEVE preparare una bozza in inglese della richiesta a Geoapify che chiede: se il piano gratuito permette di incorporare tessere raster in un file HTML consegnato ai clienti e conservato nei loro storage; se lo permette in un servizio a pagamento (il nostro actor); quale attribuzione serve; cosa succede oltre la quota giornaliera. La richiesta la invia Marco.
- **FR-021**: La mappa DEVE restare spenta al lancio salvo risposta scritta positiva di Geoapify registrata (FR-022) e ok di Marco all'accensione; il README DEVE descrivere lo sfondo stradale solo se è acceso.
- **FR-022**: La risposta di Geoapify DEVE essere registrata nel requisito O11 di `docs/requisiti.md` con data e testo rilevante.

**Confronto con compass (US6)**

- **FR-023**: Con l'ok di Marco alla spesa (al massimo 0,30 $), l'add-on di analisi della concorrenza di compass viene provato su una piccola ricerca e il confronto viene scritto in un documento; la sintesi entra nel README.

### Key Entities

- **Listino**: per ogni evento dell'actor, il prezzo per livello di sconto; più, per riferimento, il prezzo per attività dello scraper per livello con la data di lettura.
- **Stima del costo totale**: per numero di attività, modalità e livello: eventi dell'actor, scraper, LLM, totale per il cliente, margine del gestore.
- **Budget della run**: limite di spesa del cliente, parte riservata allo scraper, parte riservata agli eventi del report, attività richieste e applicate.
- **Verifica dell'addebito**: per ogni run di prova, voci attese e osservate per conto (cliente di prova, gestore), identificativo della run, esito.
- **Licenza della mappa**: domanda inviata, risposta di Geoapify, data, decisione di accensione.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Il documento dei prezzi permette di ricalcolare a mano, dai prezzi e dai costi citati, ogni costo totale e ogni margine riportati, con differenze sotto 0,01 $.
- **SC-002**: Con i prezzi approvati il margine netto del gestore è positivo in tutte le 24 combinazioni (3 dimensioni × 2 modalità × 4 livelli), anche con il costo di calcolo misurato triplicato.
- **SC-003**: Un cliente FREE può provare l'actor su 100 attività in modalità autonoma restando sotto 1 $ di spesa totale (scraper compreso), cioè con il credito gratuito mensile di Apify.
- **SC-004**: In 10 run simulate con limiti di spesa diversi in modalità autonoma, la spesa totale prevista (scraper + eventi) non supera mai il limite, e sotto il minimo nessuna run lancia lo scraper.
- **SC-005**: La verifica dopo la pubblicazione conferma, per ogni voce attesa delle run di prova, il conto su cui compare; ogni scostamento è registrato e risolto prima della promozione.
- **SC-006**: Tutti i costi dichiarati nel README coincidono con il documento dei prezzi e tutte le impostazioni, gli output e gli eventi descritti nel README esistono nell'actor con lo stesso nome.
- **SC-007**: L'actor risulta pubblico nello Store con i prezzi approvati entro una settimana dall'ok di Marco alla pubblicazione, salvo attese di Apify fuori dal nostro controllo.

## Assumptions

- **Fonti dei costi**: costi di calcolo e LLM dalle run reali della 006 e della 007 (`docs/run-reali.md`, `docs/run-reali-007.md`); prezzi dello scraper compass e del proxy OpenRouter letti dall'API pubblica dello Store di Apify il 2026-12-19; regole del pay per event dalla documentazione di Apify (`apify/apify-docs`, cartella `sources/platform/actors/monetizing`) letta lo stesso giorno. I prezzi dello scraper possono cambiare: il documento riporta la data.
- **Chi paga scraper e LLM**: si assume il cliente (la run figlia e le chiamate al proxy usano il token del cliente; la descrizione di un altro actor dello Store che usa il proxy lo conferma per l'LLM). Resta da verificare (US3); se è sbagliato si rifanno i prezzi (FR-013).
- **Conto di prova**: Marco crea o usa un secondo conto Apify (anche con piano gratuito: le voci di spesa sono visibili lo stesso). Con un conto gratuito non si osserva l'incasso del gestore, che si verifica col primo cliente pagante.
- **Configurazione della monetizzazione**: prezzi, eventi automatici, importo minimo del limite e pubblicazione si impostano nella console di Apify da Marco; il codice legge i prezzi dalla piattaforma al momento della run e non li contiene (già così nella 006).
- **Lingua**: README dello Store, descrizioni degli eventi e dell'input in inglese (pubblico internazionale e agenti AI); documenti di progetto in italiano.
- **Spec arrivate dopo la bozza**: 011 (scelta in due passi, più chiamate LLM ma sempre sotto 0,004 $), 012 (report in italiano o inglese, meno impaginazioni standard) e 013 (registrazione anonima, costo trascurabile per il gestore). Nessuna cambia i prezzi scelti.
- **Moduli e lingue**: i quattro moduli MVP (`leads`, `density`, `hours` della 008, `explore` della 009) sono su `main`; ogni report mostra una sola lingua (regola di Marco del 2026-12-19, introdotta nella 008). Le domande sugli orari (008) a volte richiedono una correzione dell'impaginazione: costo LLM fino a 0,0030 $, già compreso nella tabella dei costi.
- **Licenza Geoapify**: dal cloud il sito di Geoapify non è raggiungibile e le condizioni lette nella 005 non parlano delle tessere incorporate; la risposta scritta di Geoapify è l'unica fonte accettata.
- **Fuori da questa specifica**: esportazione CSV, traduzioni in altre lingue e dati ISTAT, pagamenti di agenti senza account Apify, promozione dell'actor fuori dallo Store, prezzo per clienti enterprise (livelli PLATINUM e DIAMOND).
- **Spese**: ogni run reale (verifica dell'addebito, prova dell'add-on di compass, mappa) e la pubblicazione richiedono l'ok esplicito di Marco, con la stima del costo prima.
