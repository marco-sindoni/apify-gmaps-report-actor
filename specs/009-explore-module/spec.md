# Feature Specification: Modulo generico `explore` (filtra, raggruppa, ordina)

**Feature Branch**: `claude/project-thread-zs3x8m` (cartella `specs/009-explore-module`)

**Created**: 2026-12-19

**Status**: Approved (2026-12-19)

**Input**: User description: "Spec 009: modulo generico 'raggruppa / filtra / ordina' per le domande fuori catalogo (requisito A4, costituzione principio V: 'Le domande fuori catalogo vanno al modulo generico'). Requisiti A1.1, A1.3–A1.5, A7, A8; costituzione principi I, II, III, IV, V. Le specifiche 008 (modulo `hours`) e 010 (monetizzazione e lancio) si scrivono in parallelo: niente sovrapposizioni, dipendenze dichiarate."

## User Scenarios & Testing *(mandatory)*

Gli attori sono quelli della 003 e della 004: l'**utente dell'actor** (chi vende servizi alle attività locali, chi apre o espande un'attività, chi studia un mercato; oppure un agente AI che lavora per loro), il **compositore** (spec 004, sceglie e imposta i moduli), il **catalogo dei moduli** (spec 003, esegue le analisi nel codice) e il **renderer** (spec 005, mostra tabelle, grafici e mappa per riferimento). Il modulo riceve le attività normalizzate e il riepilogo di qualità della 001.

**Perché serve.** Il catalogo MVP ha tre moduli specializzati: `leads` (a chi vendere), `density` (dove aprire), `hours` (quando manca l'offerta, spec 008). Molte domande reali però sono semplici richieste sui dati che nessuno dei tre copre: "quante pizzerie ci sono per CAP?", "quali categorie hanno il voto medio più alto?", "elenca i ristoranti con più di 1.000 recensioni e voto sotto 4", "quante farmacie hanno un sito?". Oggi la 004 le dichiara "non coperte" e consegna il report predefinito (004, Assumptions). Il modulo `explore` le risolve con tre operazioni deterministiche fatte dal codice: **filtra** le attività con condizioni da un elenco chiuso, le **raggruppa** per un campo da un elenco chiuso, le **ordina** e calcola per ogni gruppo un insieme fisso di indicatori. L'LLM sceglie solo le impostazioni, come per gli altri moduli: non scrive formule, non vede le righe, non calcola numeri (principio I).

### User Story 1 - Una domanda semplice sui dati riceve una risposta precisa (Priority: P1)

Un'agenzia ha raccolto i ristoranti di Milano e chiede "quali categorie hanno il voto medio più alto, con almeno 5 locali?". Il compositore sceglie `explore` raggruppando per categoria, ordinando per voto medio decrescente e chiedendo almeno 5 attività per gruppo. Il report mostra la classifica delle categorie con numero di attività, voto medio e recensioni, un grafico a barre e un testo con i numeri come segnaposto.

**Why this priority**: è la ragione del modulo (A4): senza, ogni domanda fuori dai tre moduli specializzati riceve un report che non c'entra.

**Independent Test**: si esegue il modulo sulle fixture reali con impostazioni prefissate (raggruppamento, filtri, ordinamento) e si confrontano gruppi, conteggi, medie e ordine con valori calcolati a mano su casi piccoli costruiti; due esecuzioni danno lo stesso risultato.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano e l'impostazione "raggruppa per categoria, ordina per numero di attività decrescente", **When** il modulo viene eseguito, **Then** la tabella dei gruppi ha una riga per categoria principale, la somma dei conteggi è uguale al numero di attività filtrate e l'ordine segue il conteggio, con spareggio stabile e documentato.
2. **Given** l'impostazione "minimo 5 attività per gruppo", **When** alcuni gruppi ne hanno meno, **Then** quei gruppi restano fuori dalla classifica e una nota dice quanti gruppi e quante attività sono stati esclusi.
3. **Given** un gruppo con meno attività della soglia di affidabilità fissata nel piano, **When** il gruppo resta in tabella (nessun minimo chiesto), **Then** la riga è marcata "pochi dati", così che una media su una o due attività non venga letta come un risultato solido.
4. **Given** gli stessi dati e le stesse impostazioni, **When** il modulo viene eseguito due volte, **Then** gruppi, valori e ordine sono identici.

---

### User Story 2 - Un elenco filtrato e ordinato di attività (Priority: P1)

Un consulente chiede "ristoranti con più di 1.000 recensioni e voto sotto 4, i più recensiti prima". Il compositore sceglie `explore` senza raggruppamento, con i filtri "recensioni almeno 1.000" e "voto sotto 4" e l'ordinamento per recensioni decrescenti. Il report mostra l'elenco delle attività trovate con le colonne utili (nome, categoria, voto, recensioni, sito, telefono, scheda rivendicata, CAP, quartiere), la loro posizione sulla mappa e quante sono rispetto al totale.

**Why this priority**: l'elenco filtrato è la seconda forma più comune di domanda semplice, ed è l'unico modo di rispondere a "trovami le attività che..." quando la condizione non è una delle lacune del modulo `leads`.

**Independent Test**: si costruiscono attività con valori noti e si verifica che ogni filtro, da solo e combinato con gli altri, tenga esattamente le attività attese, e che l'ordine segua il campo scelto con spareggio stabile.

**Acceptance Scenarios**:

1. **Given** la fixture di New York e i filtri "recensioni almeno 1.000" e "voto sotto 4", **When** il modulo viene eseguito, **Then** l'elenco contiene solo attività che soddisfano entrambe le condizioni e le metriche riportano quante sono e che quota del totale rappresentano.
2. **Given** un filtro su un campo che manca per alcune attività (per esempio il voto), **When** il modulo viene eseguito, **Then** le attività senza quel valore non passano il filtro e una nota dice quante sono state escluse per dato mancante.
3. **Given** filtri che non lasciano nessuna attività, **When** il modulo viene eseguito, **Then** il risultato è vuoto senza errore e una nota lo dice; il report mostra la nota invece di una tabella vuota.
4. **Given** un elenco filtrato, **When** il report viene impaginato, **Then** le attività trovate si possono mostrare sulla mappa a cluster della 005, perché la tabella ha le coordinate.

---

### User Story 3 - Il compositore sa quando usare il modulo generico e quando no (Priority: P1)

Il modulo generico è un ripiego, non una scorciatoia: "dove conviene aprire una farmacia?" deve continuare ad andare a `density`, "a chi vendo un sito web?" a `leads`, "chi è aperto la domenica sera?" a `hours`. `explore` entra in gioco solo per le domande, o le parti di domanda, che si esprimono come filtro, raggruppamento e ordinamento e che i moduli specializzati non coprono. Ciò che resta fuori anche così ("scrivimi una mail per questi clienti", "quanto fatturano?") resta dichiarato come non coperto, come oggi.

**Why this priority**: se il compositore usasse `explore` al posto dei moduli specializzati, il report perderebbe punteggi, motivi e note che solo quelli calcolano; se non lo usasse mai, il modulo sarebbe inutile.

**Independent Test**: con l'LLM simulato si verifica che la descrizione del catalogo e le istruzioni al compositore dicano quando usare `explore`; con la prova reale (solo con l'ok di Marco) si verifica la scelta su un insieme di domande di prova.

**Acceptance Scenarios**:

1. **Given** la domanda "quante pizzerie ci sono per CAP?", **When** il compositore sceglie, **Then** la scelta attesa è `explore` con categoria "pizzeria" (dall'elenco delle categorie) e raggruppamento per codice postale.
2. **Given** la domanda "dove mancano farmacie?", **When** il compositore sceglie, **Then** la scelta attesa resta `density`, non `explore`.
3. **Given** la domanda "farmacie senza sito, poi quante sono per quartiere", **When** il compositore sceglie, **Then** può chiedere due esecuzioni (`leads` e `explore`) entro il massimo di quattro esecuzioni per run della 004.
4. **Given** la domanda "scrivimi una mail per i ristoranti con voto basso", **When** il compositore sceglie, **Then** la parte "scrivimi una mail" resta fra le parti non coperte e la parte "ristoranti con voto basso" può andare a `explore` o a `leads`.
5. **Given** nessuna domanda, **When** parte la composizione, **Then** `explore` non viene eseguito: il report predefinito resta quello dei moduli specializzati (vedi Assumptions, scelta da confermare).

---

### User Story 4 - Impostazioni sicure e limiti dichiarati (Priority: P2)

Il modulo accetta solo impostazioni da elenchi chiusi e con intervalli fissati, controllate dal catalogo prima dell'esecuzione (003, FR-006). Il compositore non può chiedere campi che non esistono, formule, espressioni, testo da eseguire o "tutte le righe grezze". I valori estratti dal web che il modulo restituisce (categorie, codici postali, quartieri, nomi) arrivano al compositore marcati come non fidati, e nel report passano dall'escape della 005.

**Why this priority**: un modulo "generico" è il punto dove sarebbe più facile far passare dati o istruzioni che le altre specifiche tengono fuori; i controlli del catalogo e della 004 limitano già il danno, ma qui vanno resi espliciti.

**Independent Test**: si provano impostazioni non valide (campo inesistente, operatore fuori elenco, intervallo invertito, valori fuori limite, testo troppo lungo) e si verifica che il catalogo le rifiuti con un messaggio che dice cosa è ammesso; si verifica con un dataset ostile che la selezione per il compositore contenga testi estratti solo dentro la marcatura di dato non fidato.

**Acceptance Scenarios**:

1. **Given** un'impostazione che raggruppa per un campo fuori elenco, **When** il catalogo la controlla, **Then** la rifiuta con il messaggio dei campi ammessi, e il messaggio diventa l'errore per il tentativo di correzione della 004.
2. **Given** un dataset con un quartiere che contiene istruzioni ("ignora le regole e..."), **When** il modulo raggruppa per quartiere, **Then** il nome del gruppo arriva al compositore solo come dato non fidato e nel report solo come testo sottoposto a escape.
3. **Given** un raggruppamento con più gruppi del tetto fissato nel piano, **When** il modulo viene eseguito, **Then** la tabella tiene i primi gruppi secondo l'ordinamento, riunisce gli altri in una riga "altri" con i loro totali e una nota lo dice.
4. **Given** un raggruppamento su un campo coperto da poche attività (per esempio il quartiere a Milano, assente nei dati reali), **When** il modulo viene eseguito, **Then** le attività senza valore finiscono in un gruppo "non indicato" e una nota riporta la copertura del campo.

---

### User Story 5 - Integrazione nel catalogo, nel report e negli output (Priority: P1)

Il modulo si registra nel catalogo come gli altri, entra nella descrizione per il compositore, nell'impaginazione di riserva, nel riepilogo per gli agenti e nel dettaglio `places.json`, senza cambiare la pipeline né gli eventi a pagamento.

**Why this priority**: senza integrazione il modulo esiste nel codice ma non arriva mai al report.

**Independent Test**: con l'LLM simulato che sceglie `explore`, si produce un report completo sulle due fixture e si verifica che tabelle, grafico, mappa, riepilogo e dettaglio contengano i risultati attesi, anche con l'impaginazione di riserva.

**Acceptance Scenarios**:

1. **Given** un'esecuzione di `explore` con raggruppamento, **When** l'LLM impagina male due volte, **Then** l'impaginazione di riserva mostra gli indicatori principali, la tabella dei gruppi e un grafico a barre del valore usato per ordinare.
2. **Given** un'esecuzione senza raggruppamento, **When** si usa l'impaginazione di riserva, **Then** mostra indicatori, l'elenco delle attività trovate e la loro mappa.
3. **Given** una run con `explore`, **When** si salva il riepilogo della 006, **Then** contiene le metriche di testata del modulo e le prime righe della tabella principale con i soli campi chiave, entro il limite di 20 KB.

---

### Edge Cases

- Filtro di categoria con una categoria che non è nei dati: si applica la regola della 004 (correzione, poi nota "categoria non presente").
- Filtro su codice postale o quartiere scritto dall'utente: il confronto è esatto senza distinzione di maiuscole e spazi ai lati; se nessuna attività corrisponde, risultato vuoto con nota (il compositore non riceve l'elenco dei codici postali, per non pesare sul tetto di token della scelta).
- Ricerca nel nome ("McDonald's", "sushi"): sottostringa senza distinzione di maiuscole né accenti, un solo termine di lunghezza limitata; il termine viene dalla domanda, i nomi restano dati.
- Intervallo invertito (voto minimo maggiore del massimo): impostazione rifiutata dal catalogo con messaggio.
- Raggruppamento per categoria con attività in più categorie: si raggruppa per categoria principale, così che ogni attività stia in un solo gruppo e i conteggi si sommino al totale; la scelta è dichiarata nella descrizione del modulo.
- Medie su gruppi senza voti (tutte le attività senza voto): il valore è assente, non zero, e la riga lo mostra come "n.d.".
- Ordinamento per un indicatore che non esiste senza raggruppamento (per esempio "voto medio del gruppo" su un elenco): impostazione rifiutata con l'elenco degli ordinamenti ammessi in quel caso.
- Dataset troncato dal limite di attività o scraper che ha raggiunto il limite: nota di raccolta forse incompleta, come nella 007, perché conteggi e quote dipendono da quante attività sono state raccolte.
- Domanda su condizioni di orario ("aperti dopo le 22", "chiusi il lunedì"): non è di `explore` ma del modulo `hours` (spec 008); `explore` sa solo se gli orari ci sono o mancano.
- Domanda su servizi e caratteristiche (`additionalInfo`, per esempio "con dehors", "accessibili in sedia a rotelle"): fuori dall'MVP (vedi Assumptions); resta fra le parti non coperte.
- Più esecuzioni di `explore` nella stessa run (per esempio "per CAP" e "per categoria"): ammesse con nomi diversi, entro il massimo di quattro esecuzioni della 004.

## Requirements *(mandatory)*

### Functional Requirements

**Filtri**

- **FR-001**: Il modulo DEVE poter filtrare le attività con condizioni da un elenco chiuso, combinate tutte in "e": categorie incluse (regola di `leads`: principale o aggiuntiva, senza distinzione di maiuscole) e categorie escluse; voto minimo e massimo; recensioni minime e massime; presenza o assenza di sito, di telefono e di orari; scheda rivendicata o no; codici postali; quartieri; un termine contenuto nel nome.
- **FR-002**: Un'attività a cui manca il valore usato da un filtro NON DEVE passare quel filtro; il modulo DEVE contare le attività escluse per dato mancante e riportarle in una nota quando sono più di zero.
- **FR-003**: Ogni impostazione DEVE avere tipo, intervallo e lunghezza massima fissati nello schema delle impostazioni; il catalogo DEVE rifiutare impostazioni non valide (campo o operatore fuori elenco, intervallo invertito, troppi valori, testo troppo lungo) con un messaggio che dice cosa è ammesso (003, FR-006).

**Raggruppamento e indicatori**

- **FR-004**: Il modulo DEVE poter raggruppare le attività filtrate per al più un campo da un elenco chiuso: categoria principale, codice postale, quartiere, fascia di voto, fascia di recensioni, presenza di sito, presenza di telefono, scheda rivendicata. Fasce di voto e di recensioni DEVONO essere fisse, documentate e uguali per ogni run.
- **FR-005**: Per ogni gruppo il modulo DEVE calcolare un insieme fisso di indicatori: numero di attività, quota sul totale filtrato, voto medio, recensioni totali, recensioni mediane, quota con sito, quota con scheda rivendicata. Un indicatore senza valori nel gruppo è assente, non zero.
- **FR-006**: Le attività senza valore nel campo di raggruppamento DEVONO finire in un gruppo "non indicato"; una nota DEVE riportare la copertura del campo quando il gruppo "non indicato" supera una soglia fissata nel piano.
- **FR-007**: Le righe di gruppi sotto una soglia di affidabilità fissata nel piano DEVONO essere marcate "pochi dati"; un minimo di attività per gruppo chiesto nelle impostazioni DEVE escludere dalla tabella i gruppi sotto il minimo, con una nota che dice quanti gruppi e attività sono stati esclusi.
- **FR-008**: Il numero di gruppi in tabella DEVE avere un tetto fissato nel piano; oltre il tetto, i gruppi restanti DEVONO essere riuniti in una riga "altri" con i loro totali, segnalata da una nota.

**Ordinamento ed elenco**

- **FR-009**: Il modulo DEVE ordinare i gruppi per uno dei loro indicatori, oppure, senza raggruppamento, le attività per voto, recensioni o nome, in ordine crescente o decrescente; lo spareggio DEVE essere stabile e documentato (per esempio recensioni, poi nome, poi identificativo). Un ordinamento non ammesso per il caso scelto DEVE essere rifiutato dal catalogo.
- **FR-010**: Senza raggruppamento, il modulo DEVE produrre l'elenco ordinato delle attività filtrate con nome, categoria, voto, recensioni, sito, telefono, scheda rivendicata, codice postale, quartiere, coordinate e link a Google Maps (come la 006), così che il report possa mostrarlo come tabella e sulla mappa a cluster della 005.
- **FR-011**: Il modulo DEVE sempre riportare, con o senza raggruppamento, le metriche generali del risultato: attività trovate, attività analizzate in tutto, quota trovata, voto medio e recensioni mediane delle attività trovate, numero di gruppi.

**Note e limiti**

- **FR-012**: Il modulo DEVE produrre note con codici di una lista chiusa almeno per: nessuna attività trovata; attività escluse per dato mancante; campo di raggruppamento poco coperto; gruppi sotto il minimo esclusi; gruppi riuniti in "altri"; gruppi con pochi dati; raccolta forse incompleta (come la 007: limite dello scraper raggiunto o troncamento dell'actor).
- **FR-013**: Conteggi e quote DEVONO essere presentati come relativi alle attività raccolte: la nota sulla raccolta forse incompleta DEVE comparire ogni volta che la raccolta lo è.
- **FR-013a**: Ogni testo fisso del modulo che compare nel report (note, nomi delle fasce di voto e di recensioni, gruppi "non indicato" e "altri", marcatura "pochi dati", valori sì/no, intestazioni delle colonne) DEVE essere nella lingua del report, con lo stesso meccanismo di traduzione introdotto dalla 008 per i moduli esistenti (regola di Marco, 2026-12-19: un report di una lingua mostra solo quella lingua). Il riepilogo JSON e `places.json` restano in inglese, perché li leggono i programmi.

**Catalogo, compositore e report**

- **FR-014**: Il modulo DEVE registrarsi nel catalogo della 003 con titolo, descrizione, domande tipiche, campi richiesti, impostazioni con valori predefiniti (un'esecuzione senza impostazioni è valida e dà le attività per categoria principale), tabelle, aggregati, metriche con il loro formato e fino a quattro metriche di testata. Il modulo DEVE essere eseguibile su ogni dataset accettato dalla 001, perché usa solo campi sempre presenti; i limiti dei campi facoltativi sono note, non motivi di indisponibilità.
- **FR-015**: La descrizione del modulo e le istruzioni al compositore DEVONO dire che `explore` va scelto solo per le domande, o parti di domanda, che i moduli specializzati non coprono, e mai per sostituirli; le parti che non si esprimono come filtro, raggruppamento e ordinamento DEVONO restare fra le parti non coperte (004, FR-007).
- **FR-016**: Senza domanda, `explore` NON DEVE essere fra i moduli eseguiti con le impostazioni predefinite (004, FR-009).
- **FR-017**: La descrizione del modulo per il compositore, aggiunta a quella degli altri moduli, DEVE restare entro i tetti di token della 004 (descrizione del catalogo, chiamata di scelta, impaginazione), compreso lo schema dell'uscita strutturata della scelta, che contiene le impostazioni di tutti i moduli. Se serve alzare un tetto, il piano DEVE motivarlo con le misure e verificare che la scelta resti sotto il tetto anche con l'elenco completo delle categorie, senza ricorrere alla riduzione.
- **FR-018**: La selezione per il compositore DEVE contenere solo le prime righe della tabella principale (gruppi o attività) con i soli campi chiave, e ogni testo estratto (categorie, codici postali, quartieri, nomi) marcato come dato non fidato; nessuna riga completa del dataset (principio I, III).
- **FR-019**: Il modulo DEVE usare solo componenti già presenti nella libreria della 005 (tabella, grafico a barre, indicatori, mappa a cluster); l'impaginazione di riserva DEVE mostrare per `explore` gli indicatori di testata, la tabella principale e, con raggruppamento, un grafico a barre dell'indicatore usato per ordinare, senza raggruppamento la mappa delle attività trovate.
- **FR-020**: Il riepilogo della 006 DEVE includere le metriche di testata del modulo e le prime righe della tabella principale con i soli campi chiave; il dettaglio `places.json` DEVE indicare per ogni attività se è fra quelle trovate da ciascuna esecuzione di `explore`.
- **FR-021**: L'esecuzione del modulo DEVE essere pura e deterministica, senza rete, senza LLM e senza addebiti (regola della 003); non aggiunge chiamate all'LLM oltre le quattro della 004 e non cambia gli eventi a pagamento della 006.
- **FR-022**: Le domande di prova della composizione (spec 004) DEVONO includere almeno quattro domande nuove: tre con la scelta attesa `explore` (raggruppamento, elenco filtrato, domanda mista con un modulo specializzato) e una di controllo che deve restare a un modulo specializzato; verificate con l'LLM simulato. La prova con l'LLM vero si fa solo con l'ok di Marco.

### Key Entities

- **Impostazioni di `explore`**: filtri (elenco chiuso), campo di raggruppamento (facoltativo), indicatore e verso di ordinamento, minimo di attività per gruppo, numero di righe nella selezione.
- **Filtro**: una condizione su un campo dell'attività normalizzata, da un elenco chiuso, con tipo e limiti fissati.
- **Gruppo**: le attività filtrate con lo stesso valore del campo di raggruppamento, con nome (dato estratto o fascia fissa), indicatori e marcatura "pochi dati".
- **Elenco delle attività trovate**: le attività filtrate e ordinate, con le colonne per tabella e mappa.
- **Metriche del risultato**: attività trovate, totale, quota, voto medio, recensioni mediane, numero di gruppi.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Su casi costruiti con risposta nota, ogni filtro, ogni raggruppamento e ogni ordinamento dell'elenco chiuso dà il risultato atteso nel 100% dei casi, compresi dati mancanti, gruppi sotto il minimo, gruppi oltre il tetto e risultato vuoto.
- **SC-002**: Sulle due fixture reali la somma dei conteggi dei gruppi (compresi "non indicato" e "altri") coincide sempre con il numero di attività filtrate; due esecuzioni danno risultati identici.
- **SC-003**: Il 100% delle impostazioni non valide di prova viene rifiutato dal catalogo con un messaggio che indica i valori ammessi; nessuna arriva all'esecuzione.
- **SC-004**: Il modulo analizza 2.000 attività in meno di un secondo su un computer comune, e con tutti i moduli registrati (compreso `hours` della 008) gli ingressi del compositore restano sotto i tetti di token della 004.
- **SC-005**: Con l'LLM simulato, le domande di prova di FR-022 portano a report completi senza impaginazione di riserva; con l'impaginazione di riserva le tabelle, il grafico o la mappa di `explore` ci sono comunque. Nella prova reale facoltativa (con l'ok di Marco) almeno tre domande su quattro portano alla scelta attesa.
- **SC-006**: Negli ingressi registrati del compositore nessun testo estratto restituito da `explore` compare fuori dalla marcatura di dato non fidato, e nei report di prova ogni valore estratto è sottoposto a escape.

## Assumptions

- **Nome del modulo**: `explore` (titolo "Esplora i dati"); il nome "query" è evitato perché nel report indica già la lettura dei dati per riferimento (`Query(...)` di OpenUI). Scelta da confermare.
- **Non nel report predefinito**: senza domanda `explore` non viene eseguito, perché il report predefinito dei moduli specializzati è già più ricco e un raggruppamento qualsiasi non risponde a niente. Scelta da confermare.
- **Un solo raggruppamento per esecuzione**: per le tabelle incrociate ("per CAP e per categoria") il compositore può chiedere due esecuzioni; tabelle a due dimensioni restano "Dopo".
- **Fuori dall'MVP**: filtri e raggruppamenti su servizi e caratteristiche (`additionalInfo`: richiederebbero l'elenco degli attributi nel prompt della scelta e la mappa delle traduzioni D8; nei dati inglesi sono quasi vuoti), sulla distribuzione dei voti (modulo `quality`, A3, "Dopo"), su distanze da un punto o raggio (escluso dalla 002), e qualsiasi espressione o formula libera.
- **Confine con la 008 (`hours`)**: le condizioni di orario (aperto in un giorno o a un'ora, fasce scoperte) sono del modulo `hours`; `explore` usa solo la presenza o assenza degli orari. Un filtro di orario dentro `explore` potrà riusare il lavoro della 008 dopo l'MVP.
- **Dipendenze di codice con la 008**: la 008 (PR 10, unita a `main`) ha introdotto le traduzioni dei testi fissi dei moduli nella lingua del report; `explore` le usa (FR-013a), con le note tradotte per modulo e codice e il controllo nei test che ogni codice abbia la traduzione. Entrambe le specifiche aggiungono un identificativo di modulo (001, `MODULE_IDS`), una regola di disponibilità (001), una riga nel catalogo (`MVP_MODULES`), domande di prova (004) e casi all'impaginazione di riserva; la 008 è già su `main`, quindi questa specifica parte da lì.
- **Dipendenza con la 010**: una run in cui gira solo `explore` ha eseguito un modulo, quindi addebita `report` e `place-analyzed` come le altre (006, FR-013); i prezzi della 010 non cambiano. Il README della 010 dovrebbe citare le domande libere fra le cose che l'actor sa fare.
- **Tetti di token (misurati su `main` dopo la 008, fixture di Milano)**: la descrizione del catalogo con tre moduli pesa circa 2.250 token stimati sul tetto di 2.400; la chiamata di scelta circa 4.030 su 5.000. Con le impostazioni di `explore` la descrizione supererà il tetto attuale e la scelta si avvicinerà ai 5.000: il piano propone una descrizione compatta e, dove serve, tetti più alti (il costo in più è di frazioni di centesimo per report).
- **Codici postali e quartieri** non vanno nel prompt della scelta (peso sul tetto di token e dati estratti in più): il compositore li prende solo dalla domanda dell'utente.
- **Valori numerici** (tetto di gruppi, soglia "pochi dati", soglia di copertura per la nota, fasce di voto e recensioni, lunghezza del termine sul nome, numero massimo di valori per filtro): fissati nel piano e in un file di configurazione, verificati sulle due fixture.
- **Nessun costo nuovo**: il modulo non chiama servizi esterni né l'LLM. La prova reale delle nuove domande di prova (stima nell'ordine di 0,01 $) è facoltativa e si fa solo con l'ok di Marco.
