# Feature Specification: Registrazione anonima delle domande e degli esiti

**Feature Branch**: `claude/project-thread-y55jsc` (cartella `specs/013-query-telemetry`)

**Created**: 2026-12-19

**Status**: Approved (2026-12-19)

**Input**: User description: "Requisito L3, da fare prima della 010: dopo il lancio Marco vuole capire quali domande fanno i clienti, raggrupparle in classi (anche con un LLM), capire cosa funziona e cosa no. Ogni run scrive un record anonimo in un dataset con nome sull'account dello sviluppatore. L'analisi con LLM viene dopo il lancio, fuori da questa spec."

## Contesto

Oggi ogni run lascia già molte informazioni: il log strutturato (moduli scelti, esito dell'impaginazione, chiamate LLM con token e costo, motivi di rifiuto dei dati), il riepilogo JSON con la domanda e `places.json`. Tutto questo però sta nell'**account del cliente**: Marco non lo vede, a meno che il cliente non attivi la condivisione delle run con lo sviluppatore ("Share run data with developers"), e viene cancellato quando scade la retention del piano del cliente. La sezione Insights della console Apify mostra solo numeri aggregati (ricavi, utenti, tasso di successo): niente testo delle domande, niente moduli scelti, niente motivi di fallimento.

Senza una raccolta fatta dall'actor stesso, le domande dei primi clienti, che sono le più utili per decidere cosa costruire dopo il lancio, vanno perse. Questa spec aggiunge un **record di telemetria** per run, anonimo e minimo, scritto in uno storage con nome sull'account di Marco (gli storage con nome non scadono), più un modo semplice per scaricarlo e leggerne i numeri principali. Il raggruppamento delle domande con un LLM sarà una spec successiva, che lavorerà su questi record.

Attori: il **cliente** (lancia l'actor dallo Store, fa la domanda), l'**operatore** (Marco: legge i record, decide cosa migliorare), la **piattaforma Apify** (esegue la run con i permessi del cliente).

Vincoli legali di partenza (dalle condizioni di Apify, verificate il 2026-12-19; non è una consulenza legale):

- Senza condizioni d'uso proprie vale lo **Standard Actor Contract** di Apify. Per i dati personali presenti negli input e negli output, il creatore dell'actor tratta i dati per conto del cliente e non può usarli per altri scopi (punto 5.2.3). Le condizioni proprie sono ammesse se non danno meno tutele, e vanno notificate ad Apify prima di entrare in vigore.
- Le domande di solito non contengono dati personali, ma un testo libero può contenerne (un nome, un'email, un numero di telefono). Per questo il record è **minimo**, **senza identificativi del cliente**, con **oscuramento** di email e numeri di telefono, ha una **durata massima** ed è **dichiarato** al cliente prima della run.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Marco vede le domande dei clienti (Priority: P1)

Un mese dopo il lancio Marco vuole sapere cosa chiedono i clienti. Scarica i record di telemetria e trova, per ogni run, la domanda (oscurata dove serve), la lingua, la ricerca o il fatto che i dati venivano da un dataset già esistente, quante attività sono state analizzate, quali moduli sono stati scelti con quali impostazioni, e quali parti della domanda il sistema ha dichiarato non coperte.

**Why this priority**: è lo scopo del requisito. Senza i record non c'è niente da analizzare, e le domande non raccolte non si recuperano.

**Independent Test**: con lo storage simulato, una run con domanda produce esattamente un record con i campi attesi; una run reale (solo con l'ok di Marco) produce un record leggibile nel dataset con nome sull'account di Marco.

**Acceptance Scenarios**:

1. **Given** una run riuscita con domanda, ricerca e località, **When** la run finisce, **Then** nel dataset di telemetria c'è un record con domanda, lingua, termini di ricerca, località, attività analizzate, moduli e impostazioni, parti non coperte, esito dell'impaginazione e versione dell'actor.
2. **Given** una run in modalità dataset esistente senza domanda, **When** la run finisce, **Then** il record c'è, con domanda vuota e la sola indicazione della modalità (senza l'ID del dataset del cliente).
3. **Given** due run dello stesso cliente, **When** Marco legge i record, **Then** non trova nessun dato che permetta di capire che vengono dallo stesso cliente o chi è il cliente.

---

### User Story 2 - Marco vede cosa funziona e cosa no (Priority: P1)

Marco vuole sapere quante run falliscono e perché: dati respinti dalla validazione, ricerca senza risultati, limite di spesa troppo basso, impaginazione standard invece di quella generata, moduli saltati, errori dell'LLM, errori imprevisti. Ogni record dice com'è finita la run, a che punto si è fermata e con quale codice di motivo, quanto è durata, quante chiamate LLM ha fatto e quanto sono costate, e quali eventi sono stati addebitati.

**Why this priority**: le run fallite sono quelle che non si vedono da nessun'altra parte (non generano ricavi, quindi non compaiono nemmeno nei numeri di Insights come problema specifico) e sono quelle da correggere per prime.

**Independent Test**: con le dipendenze simulate si fa fallire la pipeline in ciascuna fase (input, limite di spesa, acquisizione, validazione, composizione, rendering, salvataggio) e si verifica che ogni volta parta un record con esito e codice di motivo giusti.

**Acceptance Scenarios**:

1. **Given** un dataset respinto dalla validazione, **When** la run finisce senza addebiti, **Then** il record ha esito "rifiutata", fase "validazione" e il codice di motivo della validazione.
2. **Given** una run in cui l'impaginazione generata viene scartata due volte, **When** il report esce con l'impaginazione standard, **Then** il record ha esito "riuscita" ed esito dell'impaginazione "standard", con i codici dei rifiuti.
3. **Given** un errore imprevisto nel codice, **When** la run termina in errore, **Then** il record parte comunque con esito "errore", fase in cui è successo e un codice generico, senza il testo dell'errore se può contenere dati del cliente.
4. **Given** una run riuscita, **When** Marco legge il record, **Then** trova per ogni chiamata LLM passo, modello, token, costo e durata, e il totale degli eventi addebitati.

---

### User Story 3 - Il cliente sa cosa viene registrato e la run non ne risente (Priority: P1)

Un cliente apre la pagina dell'actor nello Store. Nel README e nella descrizione del campo della domanda legge che la domanda e gli esiti tecnici della run vengono registrati in forma anonima per migliorare il servizio, per quanto tempo, e cosa non viene registrato. Se la scrittura del record fallisce (storage non raggiungibile, token mancante o non valido), il cliente riceve lo stesso report, alla stessa ora e allo stesso prezzo.

**Why this priority**: la raccolta deve essere dichiarata prima della run, e non deve mai rompere il servizio che il cliente paga.

**Independent Test**: si fa fallire la scrittura del record con lo storage simulato e si verifica che report, riepilogo, dettaglio e addebiti siano identici a una run senza telemetria; si controlla che README e schema di input contengano l'avviso.

**Acceptance Scenarios**:

1. **Given** la scrittura del record che fallisce, **When** la run finisce, **Then** il report è consegnato, gli eventi sono addebitati come sempre e nel log della run c'è un solo avviso, senza segreti.
2. **Given** l'actor pubblicato, **When** il cliente legge il README e la descrizione del campo della domanda, **Then** trova cosa viene registrato, cosa no, per quanto tempo e perché.
3. **Given** la telemetria non configurata (test, run locali, chiave assente), **When** la run gira, **Then** non parte nessuna scrittura e non c'è nessun errore.

---

### User Story 4 - Marco legge i numeri principali senza strumenti esterni (Priority: P2)

Marco lancia un comando sul suo computer o nel cloud e ottiene due file: tutti i record di un periodo (per l'analisi futura con un LLM o un foglio di calcolo) e un riepilogo leggibile con i numeri principali: run per giorno, esiti e motivi di fallimento più frequenti, moduli più scelti, quota di impaginazioni standard, lingue, costo LLM medio, e l'elenco delle domande con le parti non coperte.

**Why this priority**: utile subito dopo il lancio, ma i record si possono leggere anche dalla console Apify. Il raggruppamento con un LLM resta fuori.

**Independent Test**: lo script gira su record di prova, senza rete, e produce i due file con i conteggi attesi.

**Acceptance Scenarios**:

1. **Given** record di prova di più giorni, **When** Marco lancia lo script con un periodo, **Then** ottiene l'esportazione completa del periodo e un riepilogo con i conteggi giusti.
2. **Given** record scritti dalle run di prova di Marco, **When** lo script prepara il riepilogo, **Then** quelle run sono escluse dai numeri (ma restano nell'esportazione, marcate).

---

### Edge Cases

- **Run interrotta dalla piattaforma** (timeout, abort, memoria esaurita): il record può non partire. Resta visibile solo in Insights come run fallita; la spec lo accetta e il README non promette il contrario.
- **Riavvio della run da parte della piattaforma** (migrazione): al massimo un record per run; se la run riparte, il record riporta l'esito finale e non si duplica.
- **Domanda lunghissima o con caratteri di controllo**: troncata alla stessa lunghezza del riepilogo (500 caratteri) e ripulita prima della scrittura.
- **Domanda con email, numeri di telefono o link con parametri**: email e numeri sostituiti da un segnaposto (`[email]`, `[telefono]`), link ridotti al dominio. Lo stesso vale per termini di ricerca e località.
- **Run di prova di Marco** (actor privato, run reali di `scripts/real-runs.ts`): registrate come le altre ma marcate "run dell'operatore", senza salvare l'ID dell'utente, così il riepilogo le esclude.
- **Telemetria configurata ma storage pieno o permessi revocati**: come un errore di scrittura (User Story 3), un avviso nel log e nient'altro.
- **Record che non rispetta il proprio schema** (bug): non viene scritto e il log lo segnala; il test lo deve impedire prima.
- **Dati scaricati con istruzioni nascoste** (prompt injection nei nomi delle attività): non arrivano mai nel record, che non contiene dati delle attività. La domanda del cliente sì: lo script di analisi futuro la tratterà come testo non fidato.

## Requirements *(mandatory)*

### Functional Requirements

**Raccolta**

- **FR-001**: Ogni run in cui la telemetria è configurata DEVE scrivere al massimo un record di telemetria, a qualunque punto finisca (riuscita, rifiutata, fallita in una fase, errore imprevisto), tranne quando la piattaforma la interrompe dall'esterno.
- **FR-002**: Il record DEVE essere scritto in un dataset con nome sull'account dell'operatore, separato dagli storage della run e dagli storage del cliente, con una credenziale dell'operatore conservata come segreto dell'actor e mai scritta nel log, nel report o negli output.
- **FR-003**: Il record DEVE contenere: versione del formato e dell'actor, data e durata, esito (riuscita, rifiutata, errore) con fase e codice di motivo, domanda oscurata e troncata, lingua del report, modalità dei dati (ricerca o dataset esistente), termini di ricerca e località oscurati, attività richieste e analizzate, conteggi della qualità dei dati (righe lette, non valide, chiuse, duplicate), riduzione per limite di spesa, moduli scelti con le loro impostazioni, parti della domanda non coperte, esito dell'impaginazione con i codici dei rifiuti, codici delle note mostrate nel report, chiamate LLM (passo, modello, token, costo, durata, esito) con il totale, eventi addebitati, presenza della mappa, indicatore di run dell'operatore.
- **FR-004**: Il record NON DEVE contenere: identificativi del cliente o della run (utente, account, run, dataset, store, indirizzi IP), link al report o al dettaglio, dati delle attività (nomi, indirizzi, telefoni, recensioni), testi generati dall'LLM, testo libero dei messaggi di errore, segreti.
- **FR-005**: Domanda, termini di ricerca e località DEVONO essere oscurati prima della scrittura: email e numeri di telefono sostituiti da un segnaposto, link ridotti al dominio, caratteri di controllo rimossi, lunghezza limitata come nel riepilogo.
- **FR-006**: Il record DEVE avere uno schema versionato e controllato prima della scrittura; un record non valido non viene scritto e il log lo segnala.
- **FR-007**: La scrittura del record NON DEVE cambiare report, riepilogo, dettaglio, addebiti, messaggio di stato o esito della run: se fallisce o va oltre un tempo massimo breve (5 secondi), la run prosegue e il log riporta un solo avviso.
- **FR-008**: La telemetria DEVE essere spenta quando la credenziale o il nome del dataset non sono configurati (test, run locali, sviluppo), senza errori; nei test le scritture sono simulate e nessun test usa la rete.
- **FR-009**: Le run dell'operatore DEVONO essere riconoscibili nel record con un solo indicatore sì/no, calcolato confrontando l'utente della run con quello dell'operatore configurato, senza salvare nessuno dei due.
- **FR-010**: Se la piattaforma riavvia la run, DEVE restare un solo record per run, con l'esito finale.

**Durata e trasparenza**

- **FR-011**: I record DEVONO essere conservati al massimo 6 mesi e cancellati **in automatico su Apify**, senza azioni di Marco: una pulizia pianificata sulla piattaforma (almeno una volta al mese) cancella i record più vecchi di 6 mesi. L'organizzazione dello storage DEVE permettere di farlo senza riscrivere i record recenti. Se la pulizia fallisce, Marco DEVE poterlo vedere (run fallita nella console) e lo script dell'operatore (FR-014) DEVE offrire anche la cancellazione a mano.
- **FR-012**: Il README DEVE avere una sezione privacy che dice cosa viene registrato, cosa no, perché (migliorare il servizio), per quanto tempo, e che i dati non sono venduti né condivisi; la descrizione del campo della domanda nello schema di input DEVE rimandare a quella sezione in una frase.
- **FR-013**: `docs/requisiti.md` DEVE riportare L3 come MVP e i suoi vincoli (anonimato, oscuramento, 6 mesi con cancellazione automatica, avviso), e la spec 010 DEVE ricordare di ricontrollare l'avviso privacy prima della pubblicazione.

**Lettura**

- **FR-014**: Uno script dell'operatore DEVE scaricare i record di un periodo e produrre: l'esportazione completa (JSON) e un riepilogo leggibile in italiano con run per giorno, esiti e motivi più frequenti, moduli più scelti, quota di impaginazioni standard e corrette, lingue, attività medie, costo LLM medio e massimo, eventi addebitati, ed elenco delle domande con le parti non coperte. Le run dell'operatore sono escluse dai numeri e marcate nell'esportazione.
- **FR-015**: Lo script DEVE poter girare su un file di record locale senza rete (per i test), e scaricare dall'account dell'operatore solo con la credenziale fornita esplicitamente.

### Key Entities

- **TelemetryRecord (v1)**: un record per run. Attributi principali: versione, data, durata, esito (fase, codice), domanda oscurata, lingua, sorgente (modalità, termini, località), attività (richieste, analizzate, conteggi di qualità), moduli (modulo, impostazioni), parti non coperte, impaginazione (esito, codici dei rifiuti), note (codici), chiamate LLM (passo, modello, token, costo, durata, esito) e totale, eventi addebitati, mappa sì/no, run dell'operatore sì/no. In inglese, come gli altri output letti da macchine.
- **Dataset di telemetria**: dataset con nome sull'account dell'operatore che raccoglie i record; organizzato per periodo così che i record più vecchi di 6 mesi si cancellino in blocco.
- **Riepilogo di telemetria**: file leggibile prodotto dallo script per un periodo, solo numeri e domande, in italiano.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In una prova reale (solo con l'ok di Marco), 100% delle run riuscite e rifiutate lanciate dalla prova produce esattamente un record leggibile nel dataset dell'operatore.
- **SC-002**: Nei test, ogni fase in cui la pipeline può fermarsi (almeno 7) produce un record con esito, fase e codice giusti.
- **SC-003**: Nei test, nessun record contiene identificativi della run o del cliente, link, dati delle attività, testi dell'LLM o segreti; su un insieme di almeno 20 domande di prova con email, telefoni e link, il 100% viene oscurato.
- **SC-004**: Con la scrittura del record che fallisce o resta appesa, report, riepilogo, dettaglio e addebiti sono identici alla stessa run senza telemetria, e la run dura al massimo 5 secondi in più.
- **SC-005**: Il costo della telemetria resta sotto 0,0001 $ per run (una scrittura nel dataset), cioè trascurabile nel prezzo della 010.
- **SC-006**: Dato un mese di record, Marco ottiene esportazione e riepilogo con un solo comando, in meno di un minuto.

## Assumptions

- La credenziale dell'operatore è un token Apify dell'account di Marco, salvato come variabile d'ambiente segreta dell'actor nella console (non nel repository). Se Apify permette token con permessi limitati a un solo storage, si usa quello; il piano lo verifica.
- Le run del cliente girano con permessi limitati: la scrittura sul dataset dell'operatore passa dalla credenziale dell'operatore, non da quella della run, quindi non chiede permessi in più al cliente.
- Il costo delle scritture è trascurabile (0,005 $ ogni 1.000 scritture nei dataset, listino Apify 2026-12-19) e lo storage occupato da un record è di pochi KB.
- Gli storage con nome non scadono con la retention del piano (documentazione Apify), quindi la durata di 6 mesi la gestisce una pulizia pianificata su Apify (il piano sceglie fra una modalità di manutenzione dell'actor e un piccolo actor separato, entrambi avviati da una pianificazione di Apify); il suo costo è trascurabile.
- La lingua dei record è l'inglese, come riepilogo JSON e `places.json` (regola di Marco del 2026-12-19: solo gli output letti da macchine restano in inglese). Il riepilogo dello script è in italiano perché lo legge Marco.
- Il raggruppamento delle domande con un LLM, i grafici e i cruscotti sono fuori da questa spec: verranno dopo il lancio, sui record raccolti.
- Non si aggiunge un campo di input per rifiutare la registrazione (decisione 1).
- Questa spec non tocca i file della spec 012 (in corso in un altro branch) e non cambia moduli, composizione o rendering.

## Decisioni (confermate da Marco, 2026-12-19)

1. **Niente scelta di esclusione per il cliente**: nessun campo "non registrare la mia domanda"; il record è anonimo e oscurato e l'avviso è nel README.
2. **Durata di 6 mesi, cancellazione automatica su Apify** (FR-011), non lanciata a mano.
3. **Script di lettura senza LLM in questa spec**: esportazione e riepilogo numerico qui (User Story 4); raggruppamento con LLM in una spec dopo il lancio, con i primi record veri.
