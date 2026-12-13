# Feature Specification: Acquisizione dei dati

**Feature Branch**: `002-data-acquisition`

**Created**: 2026-12-13

**Status**: Approved (2026-12-13)

**Input**: User description: "Acquisizione dei dati, seconda fase della pipeline. Modalità autonoma: l'actor lancia il Google Maps Scraper (compass) in inglese con ricerca, località e limite `maxPlaces`. Modalità da dataset: l'actor legge un dataset esistente indicato per ID. In entrambi i casi le righe passano alla validazione della specifica 001 prima di qualunque addebito. Requisiti D1, D2, D3, D4; costituzione principi II e VI. Dati della run reale di New York: nessun testo delle recensioni, lo stato compare sia come 'New York' sia come 'NY', il campo città contiene il quartiere."

## User Scenarios & Testing *(mandatory)*

Gli attori sono due: l'**utente dell'actor** (una persona dalla console di Apify, oppure un agente AI che lancia l'actor) e la **fase di validazione** (specifica 001), che riceve le righe acquisite.

### User Story 1 - Report partendo da una ricerca (Priority: P1)

Un utente non ha dati: indica cosa cercare (per esempio "gym"), dove (per esempio "Bergamo, Italy") e quante attività al massimo. L'actor raccoglie da Google Maps le attività corrispondenti, in inglese e senza superare il limite, e le passa alla validazione.

**Why this priority**: è il percorso principale del prodotto (requisito D2): chi arriva dallo Store o da un agente non ha un dataset pronto. Senza questa modalità l'actor serve solo a chi usa già lo scraper.

**Independent Test**: si lancia l'actor con un termine di ricerca, una località e un limite di 20 attività; si verifica che lo scraper venga lanciato in inglese con quel limite, che arrivino alla validazione al massimo 20 righe e che l'origine dei dati riporti ricerca, località, lingua e identificativo della raccolta. Nei test automatici lo scraper è simulato con la fixture reale di New York.

**Acceptance Scenarios**:

1. **Given** i termini "restaurant" e "steakhouse", la località "New York, USA" e un limite di 100, **When** l'actor acquisisce i dati, **Then** lancia lo scraper una volta, con lingua inglese, e le righe passate alla validazione sono al massimo 100 in totale (non 100 per termine).
2. **Given** un limite di 20 e un solo termine, **When** lo scraper restituisce 20 attività, **Then** la validazione riceve 20 righe e l'origine dei dati riporta modalità "ricerca", termini, località, lingua inglese, limite e numero di righe ricevute.
3. **Given** una località che lo scraper non trova, o una ricerca senza risultati, **When** l'actor acquisisce i dati, **Then** termina con esito negativo e un messaggio che invita a controllare termini e località, senza alcun evento a pagamento dell'actor.
4. **Given** una raccolta dello scraper che fallisce, va in timeout o viene interrotta, **When** l'actor ne riceve l'esito, **Then** termina con esito negativo, riporta lo stato e l'identificativo della raccolta, e non registra eventi a pagamento.
5. **Given** che l'utente interrompe la run dell'actor mentre lo scraper sta lavorando, **When** l'interruzione arriva, **Then** anche la raccolta dello scraper viene interrotta, così l'utente non paga uno scraping che nessuno userà.

---

### User Story 2 - Report da un dataset già raccolto (Priority: P1)

Un utente ha già lanciato il Google Maps Scraper per conto suo e vuole il report su quei dati, senza pagare un nuovo scraping. Indica l'identificativo del dataset; l'actor lo legge e lo passa alla validazione.

**Why this priority**: costa poco da costruire, evita di pagare due volte lo scraping ed è il modo più rapido per provare l'actor sulle proprie fixture e sui dati degli utenti esperti (requisito D3).

**Independent Test**: si lancia l'actor con l'identificativo di un dataset che contiene la fixture di Milano; si verifica che nessuno scraper venga lanciato, che la validazione riceva le righe del dataset e che l'origine dei dati riporti modalità "dataset" e identificativo.

**Acceptance Scenarios**:

1. **Given** l'identificativo di un dataset con le 100 attività della fixture di Milano, **When** l'actor acquisisce i dati, **Then** non lancia lo scraper, legge le 100 righe e le passa alla validazione.
2. **Given** sia un identificativo di dataset sia termini di ricerca, **When** l'actor acquisisce i dati, **Then** usa il dataset, non lancia lo scraper e lo segnala nel log.
3. **Given** un identificativo che non esiste o a cui l'utente non ha accesso, **When** l'actor prova a leggerlo, **Then** termina con esito negativo e un messaggio che dice che il dataset non è stato trovato o non è accessibile, senza addebiti.
4. **Given** un dataset di 5.000 righe e un limite di 100, **When** l'actor lo legge, **Then** non legge più righe di quante ne servono (vedi FR-010) e la validazione tiene al massimo 100 attività aperte.
5. **Given** un dataset che non proviene dal Google Maps Scraper, **When** viene acquisito, **Then** la validazione della specifica 001 lo respinge senza addebiti (l'acquisizione non fa controlli di formato propri).

---

### User Story 3 - Input sbagliato respinto subito (Priority: P2)

Un utente, o più spesso un agente, lancia l'actor con un input incompleto o incoerente. L'actor se ne accorge prima di spendere qualunque cosa e spiega cosa manca.

**Why this priority**: un errore d'input che arriva dopo lo scraping costa soldi all'utente; un messaggio chiaro permette a un agente di correggersi da solo.

**Independent Test**: si lanciano input senza dataset e senza termini, con termini ma senza località, con un limite fuori intervallo: in tutti i casi l'actor termina subito, nessuno scraper viene lanciato e nessun evento è registrato.

**Acceptance Scenarios**:

1. **Given** un input senza identificativo di dataset e senza termini di ricerca, **When** l'actor lo legge, **Then** termina con un messaggio che chiede un dataset, oppure termini di ricerca e località.
2. **Given** termini di ricerca senza località, **When** l'actor lo legge, **Then** termina chiedendo la località, senza lanciare lo scraper.
3. **Given** un limite di attività superiore al massimo consentito, **When** l'actor lo legge, **Then** termina indicando il massimo, senza lanciare lo scraper.
4. **Given** termini di ricerca ripetuti o vuoti (per esempio "gym", " gym ", ""), **When** l'actor li legge, **Then** tiene un solo "gym" e ignora quelli vuoti.

---

### User Story 4 - Origine dei dati trasparente (Priority: P3)

Chi legge il report, o l'agente che riceve il riepilogo, vuole sapere da dove vengono i dati: quale ricerca, quale località, quando, quante righe, oppure quale dataset.

**Why this priority**: rende il report verificabile e ripetibile, ma lo mostrano le fasi successive.

**Independent Test**: dopo un'acquisizione in ciascuna modalità si verifica che l'origine dei dati contenga tutti i campi previsti in FR-016.

**Acceptance Scenarios**:

1. **Given** un'acquisizione in modalità ricerca, **When** è completata, **Then** l'origine dei dati riporta modalità, termini, località, lingua, limite richiesto, identificativi della raccolta e del dataset prodotto, righe ricevute, data e ora.
2. **Given** un'acquisizione in modalità dataset, **When** è completata, **Then** l'origine dei dati riporta modalità, identificativo del dataset, righe lette e, se presenti nelle righe, la ricerca e la lingua con cui il dataset era stato raccolto.

---

### Edge Cases

- Più termini di ricerca: il limite vale per il totale, non per termine; la stessa attività trovata da due termini conta una volta sola dopo la deduplicazione della 001.
- Lo scraper restituisce più righe del limite (succede quando il limite per termine viene arrotondato): l'actor ne passa alla validazione al massimo quante il limite.
- Lo scraper restituisce meno righe del limite: va bene, si procede con quelle; se sono troppo poche le respinge la validazione (minimo 5 attività).
- Righe pubblicitarie (annunci sponsorizzati nei risultati): vengono passate così come sono; se escluderle o no è una scelta della normalizzazione, non dell'acquisizione.
- Lo scraper restituisce anche attività chiuse: l'actor non usa il filtro dello scraper che le salta, perché è a pagamento su ogni posto e costa più delle poche chiuse che eviterebbe (prova reale del 2026-12-13); le esclude la 001.
- Il tempo rimasto alla run dell'actor è minore del tempo massimo previsto per lo scraper: l'actor dà allo scraper al massimo il tempo rimasto, meno un margine per le fasi successive.
- Dataset in italiano o di un'altra lingua in modalità dataset: viene acquisito così com'è; la lingua la decide la 001.
- Località ambigua (per esempio "Springfield"): lo scraper sceglie la sua interpretazione; l'origine dei dati riporta la località come scritta dall'utente, così il report non finge una precisione che non c'è.
- Termini di ricerca o località che contengono istruzioni o markup: sono testo passato allo scraper e mostrato con escape, mai interpretato (principio III).
- Dati della run reale di New York: niente testi delle recensioni, stato scritto in due modi ("New York" e "NY"), campo città che contiene il quartiere o il distretto. L'acquisizione non li corregge: sono dati da conservare così come arrivano; la loro uniformazione per zona spetta al modulo `density` (specifica 007).

## Requirements *(mandatory)*

### Functional Requirements

**Input e scelta della modalità**

- **FR-001**: Il sistema DEVE accettare due modalità: "dataset", se l'utente indica un identificativo di dataset, e "ricerca", se indica termini di ricerca e località. Se ci sono entrambi vale il dataset, e il log lo segnala.
- **FR-002**: Il sistema DEVE respingere, prima di lanciare qualunque raccolta e senza eventi a pagamento, l'input senza dataset né termini, l'input con termini ma senza località e l'input con un limite di attività fuori dall'intervallo consentito, con un messaggio che dice cosa manca o cosa è sbagliato.
- **FR-003**: Il sistema DEVE eliminare dai termini di ricerca gli spazi iniziali e finali, i termini vuoti e i duplicati (senza distinguere maiuscole e minuscole).
- **FR-004**: Il limite di attività DEVE avere un valore predefinito basso (100) e un massimo rigido (1.000), come già nello schema di input (principio VI).

**Modalità ricerca**

- **FR-005**: Il sistema DEVE lanciare il Google Maps Scraper di compass una sola volta per run, con tutti i termini di ricerca, la località indicata e la lingua inglese.
- **FR-006**: Il sistema DEVE configurare lo scraper in modo che il numero totale di attività raccolte non superi il limite, ripartendo il limite tra i termini, e DEVE comunque passare alla validazione al massimo un numero di righe pari al limite.
- **FR-007**: Il sistema DEVE chiedere allo scraper solo i dati che servono ai moduli dell'MVP: niente testi delle recensioni, niente immagini, niente arricchimenti a pagamento (contatti, social, add-on) e nessun filtro a pagamento, compreso quello che salta le attività chiuse (modificato il 2026-12-13 dopo la prova reale, con l'ok di Marco).
- **FR-008**: Il sistema DEVE attendere la fine della raccolta entro un tempo massimo, non superiore al tempo rimasto alla run meno un margine per le fasi successive; se la raccolta non termina con successo (fallita, scaduta, interrotta) DEVE terminare con esito negativo, riportando stato e identificativo della raccolta, senza eventi a pagamento.
- **FR-009**: Se la run dell'actor viene interrotta mentre lo scraper è in corso, il sistema DEVE interrompere anche la raccolta dello scraper.

**Modalità dataset**

- **FR-010**: Il sistema DEVE leggere il dataset indicato senza lanciare lo scraper, fermandosi a un tetto di righe lette pari al doppio del limite di attività (per lasciare margine alle esclusioni di chiusi, duplicati e righe non valide), e senza mai superare il massimo rigido di 2.000 righe.
- **FR-011**: Se il dataset non esiste o non è accessibile con le credenziali della run, il sistema DEVE terminare con esito negativo e un messaggio che lo dice, senza eventi a pagamento.

**Consegna alla validazione**

- **FR-012**: In entrambe le modalità il sistema DEVE passare le righe acquisite alla validazione della specifica 001, nell'ordine in cui le ha ricevute e senza modificarle, insieme al limite di attività.
- **FR-013**: Se l'acquisizione produce zero righe, il sistema DEVE terminare con un messaggio specifico della modalità ("la ricerca non ha trovato attività: controlla termini e località" oppure "il dataset è vuoto"), senza eventi a pagamento.
- **FR-014**: Nessun evento a pagamento dell'actor DEVE essere registrato durante l'acquisizione: l'addebito arriva solo dopo la validazione (principio II, specifica 010).
- **FR-015**: Il sistema DEVE trattare termini, località e ogni testo restituito dallo scraper come dati, mai come istruzioni (principio III).

**Origine dei dati**

- **FR-016**: Il sistema DEVE produrre un'origine dei dati con: modalità; in modalità ricerca termini, località, lingua, limite, identificativo della raccolta dello scraper e del dataset prodotto; in modalità dataset identificativo del dataset e, se ricavabili dalle righe, termini e lingua con cui era stato raccolto; righe ricevute; data e ora dell'acquisizione.
- **FR-017**: L'origine dei dati DEVE essere disponibile alle fasi successive (report, riepilogo JSON per gli agenti) e DEVE comparire nel log della run.

### Key Entities

- **Richiesta di acquisizione**: l'input già controllato e ripulito. Modalità, termini di ricerca e località (modalità ricerca) oppure identificativo del dataset (modalità dataset), limite di attività.
- **Raccolta dello scraper**: la run del Google Maps Scraper lanciata dall'actor. Identificativo, stato finale, dataset prodotto, righe restituite.
- **Origine dei dati**: da dove vengono le righe e con quali parametri (FR-016). Accompagna i dati fino al report e al riepilogo.
- **Esito dell'acquisizione**: righe acquisite più origine dei dati, oppure errore (input non valido, dataset non trovato, raccolta non riuscita, nessun risultato) con messaggio e, se c'è, identificativo della raccolta.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In nessun caso di prova le righe passate alla validazione superano il limite di attività in modalità ricerca, o il tetto di FR-010 in modalità dataset.
- **SC-002**: Il 100% dei casi di errore di prova (input incompleto, limite fuori intervallo, dataset inesistente, raccolta fallita o scaduta, ricerca senza risultati) termina con esito negativo, un messaggio che dice cosa fare, e zero eventi a pagamento dell'actor.
- **SC-003**: Negli errori d'input lo scraper non viene mai lanciato, quindi l'utente spende zero per lo scraping.
- **SC-004**: Una ricerca reale di 100 attività in una città produce righe accettate dalla validazione della 001 e un'origine dei dati completa, in meno di 10 minuti dall'avvio.
- **SC-005**: Un agente che riceve un messaggio d'errore dell'acquisizione riesce a correggere l'input al tentativo successivo senza altre spiegazioni (verificato rileggendo i messaggi di tutti i casi di prova).

## Assumptions

- Lo scraper è il Google Maps Scraper di compass, con il formato osservato nella run reale di New York del 2026-12-13 (fixture `new-york-restaurants.json`); altri scraper di Google Maps non sono supportati.
- La località è un testo libero (per esempio "Bergamo, Italy") che lo scraper interpreta da sé. Il raggio previsto dal requisito D2 non entra in questa specifica: lo scraper copre già l'area della località indicata, e un raggio attorno a un punto si può aggiungere dopo il lancio se gli utenti lo chiedono.
- In modalità ricerca la lingua è sempre l'inglese (costituzione, vincoli tecnici); non è un'opzione dell'utente.
- I testi delle recensioni non vengono raccolti (costo e requisito A6): nel report il modulo sui temi delle recensioni risulterà sempre non eseguibile in modalità ricerca, come già nella run reale di New York.
- Lo scraping lanciato dall'actor è a carico dell'utente che lancia l'actor, ed è separato dagli eventi a pagamento del report. Se la validazione respinge i dati dopo lo scraping, l'utente ha comunque pagato lo scraping ma non il report; il README lo spiegherà con il costo totale stimato (requisito M4, specifica 010). Il modo esatto in cui Apify addebita la run dello scraper va verificato nel piano.
- In modalità dataset l'actor legge dataset a cui la run ha accesso (quelli dell'utente o pubblici); la lettura costa poco e non viene addebitata a parte.
- Uniformare stato e città (per esempio "NY" e "New York", quartieri nel campo città) non è compito dell'acquisizione: se ne occupa la specifica 007 (`density`), che raggruppa per zona.
- Il tempo massimo della raccolta e il margine per le fasi successive sono valori iniziali da fissare nel piano e rivedere dopo le prime run reali.
- I test automatici non lanciano lo scraper reale: lo simulano con le fixture reali (principio IV). Una run reale serve solo per SC-004 e si fa a mano.
- Con questa specifica la modalità dataset (D3) passa da "Dopo" a MVP, come già previsto nell'elenco delle specifiche in `docs/stato-progetto.md`.
