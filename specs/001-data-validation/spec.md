# Feature Specification: Validazione e normalizzazione dei dati

**Feature Branch**: `001-data-validation`

**Created**: 2026-12-13

**Status**: Approved (2026-12-13)

**Input**: User description: "Validazione e normalizzazione dei dati del Google Maps Scraper (compass). Prima fase della pipeline dopo l'acquisizione: controllo del formato su un campione con rifiuto senza addebito, copertura dei campi e moduli eseguibili, parser degli orari, normalizzazione in un modello Place con esclusione delle attività chiuse, riepilogo di qualità dei dati. Requisiti D5, D6, D7, T2, T6."

## User Scenarios & Testing *(mandatory)*

Gli attori sono due: l'**utente dell'actor** (una persona dalla console di Apify, oppure un agente AI che lancia l'actor) e le **fasi successive della pipeline** (moduli di analisi, report, riepilogo), che ricevono i dati prodotti da questa fase.

### User Story 1 - Dataset incompatibile respinto senza costi (Priority: P1)

Un utente passa all'actor un dataset che non proviene dal Google Maps Scraper, oppure un dataset vuoto o con troppe righe malformate. L'actor se ne accorge subito, termina con un messaggio che spiega cosa non va e cosa si aspettava, e non addebita nulla.

**Why this priority**: è la protezione principale per l'utente e per la reputazione dell'actor (principio II della costituzione): nessuno deve pagare per un report su dati sbagliati, e un report costruito su dati sbagliati non deve mai uscire.

**Independent Test**: si fornisce un dataset di un altro tipo (per esempio post di un social), un dataset vuoto e uno con metà righe malformate: in tutti e tre i casi l'esecuzione termina con esito negativo, un messaggio comprensibile e zero eventi a pagamento.

**Acceptance Scenarios**:

1. **Given** un dataset di post di Instagram, **When** l'actor lo valida, **Then** termina con esito negativo e un messaggio che dice che il dataset non sembra prodotto dal Google Maps Scraper, e nessun evento a pagamento è registrato.
2. **Given** un dataset vuoto, **When** l'actor lo valida, **Then** termina con esito negativo e il messaggio "il dataset è vuoto", senza addebiti.
3. **Given** un dataset in cui il 60% delle righe del campione è valido, **When** l'actor lo valida, **Then** lo respinge indicando la percentuale di righe valide trovata e la soglia richiesta.
4. **Given** un dataset valido che dopo l'esclusione delle attività chiuse contiene meno di 5 attività, **When** l'actor lo valida, **Then** lo respinge spiegando che le attività sono troppo poche per un report.

---

### User Story 2 - Dati normalizzati e moduli eseguibili (Priority: P1)

Un utente passa un dataset valido del Google Maps Scraper. L'actor trasforma ogni attività in una scheda uniforme, esclude quelle chiuse, e stabilisce quali analisi si possono fare in base ai campi effettivamente presenti, così le fasi successive lavorano solo su dati affidabili.

**Why this priority**: tutte le analisi dipendono da questa fase; senza dati uniformi e senza sapere quali campi sono affidabili, nessun modulo può funzionare correttamente.

**Independent Test**: con la fixture reale di Milano (100 attività) si verifica che escano 100 schede normalizzate, che gli esclusi siano 0, e che l'elenco dei moduli eseguibili e non eseguibili corrisponda alla copertura dei campi.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano, **When** l'actor la valida e la normalizza, **Then** produce 100 schede, ciascuna con identificativo, nome, categoria, coordinate, voto, numero di recensioni, distribuzione delle recensioni, sito (o la sua assenza), telefono (o la sua assenza), indicazione di scheda non rivendicata e orari strutturati.
2. **Given** un dataset in cui 3 attività sono chiuse definitivamente e 2 temporaneamente, **When** l'actor lo normalizza, **Then** le 5 attività non compaiono tra le schede e il riepilogo riporta 3 chiuse definitivamente e 2 temporaneamente escluse.
3. **Given** un dataset senza testi delle recensioni, **When** l'actor decide i moduli eseguibili, **Then** il modulo sui temi delle recensioni risulta non eseguibile, con il motivo.
4. **Given** un dataset in cui gli orari sono presenti per meno della metà delle attività, **When** l'actor decide i moduli eseguibili, **Then** il modulo orari risulta non eseguibile, con la copertura trovata e la soglia.
5. **Given** un dataset in cui una riga oltre il campione è malformata, **When** l'actor normalizza il dataset completo, **Then** quella riga viene scartata e conteggiata tra le righe non valide, senza interrompere l'esecuzione.

---

### User Story 3 - Orari di apertura interpretati (Priority: P2)

Gli orari arrivano come testo libero, in italiano o in inglese e in molti formati. L'actor li trasforma in una griglia settimanale strutturata (per ogni giorno, le fasce di apertura), così le analisi sulle fasce orarie scoperte diventano possibili.

**Why this priority**: è indispensabile per il modulo sulle fasce orarie, ma non blocca i moduli lead e densità, che possono funzionare anche senza.

**Independent Test**: si interpretano tutti i 106 formati di orario presenti nella fixture di Milano e un insieme di casi in inglese, verificando per ciascuno la griglia attesa.

**Acceptance Scenarios**:

1. **Given** il testo "08:30 to 19:30" per lunedì, **When** viene interpretato, **Then** il lunedì ha una fascia dalle 08:30 alle 19:30.
2. **Given** il testo "12 to 15, 19 to 23", **When** viene interpretato, **Then** il giorno ha due fasce: 12:00–15:00 e 19:00–23:00.
3. **Given** il testo "18 to 00", **When** viene interpretato, **Then** la fascia termina a mezzanotte, alla fine del giorno stesso.
4. **Given** il testo "18 to 02" per venerdì, **When** viene interpretato, **Then** venerdì ha la fascia 18:00–24:00 e sabato la fascia 00:00–02:00.
5. **Given** i testi "Chiuso", "Closed", "Aperto 24 ore su 24", "Open 24 hours", **When** vengono interpretati, **Then** il giorno risulta rispettivamente chiuso, chiuso, aperto tutto il giorno, aperto tutto il giorno.
6. **Given** un intervallo scritto con il trattino tipografico "12–14", **When** viene interpretato, **Then** dà la fascia 12:00–14:00.
7. **Given** giorni scritti come "lunedì" o "Monday", **When** vengono interpretati, **Then** corrispondono allo stesso giorno della settimana.
8. **Given** un testo che non corrisponde a nessun formato noto, **When** viene interpretato, **Then** quel giorno risulta "sconosciuto", il testo originale viene conservato e il caso viene conteggiato negli avvisi.
9. **Given** un dataset in una lingua non supportata, **When** l'actor decide i moduli eseguibili, **Then** il modulo orari risulta non eseguibile con il motivo "lingua non supportata".

---

### User Story 4 - Riepilogo di qualità dei dati (Priority: P3)

L'utente, o l'agente che ha lanciato l'actor, vuole sapere quanto sono affidabili i dati su cui si basa il report: quante attività sono state analizzate, quante escluse e perché, quali campi mancano e quali analisi sono state saltate.

**Why this priority**: rende il report onesto e verificabile, ma è un dato che le fasi successive mostrano; non serve a far funzionare le analisi.

**Independent Test**: con la fixture di Milano si verifica che il riepilogo riporti righe lette, righe valide, attività escluse per motivo, copertura di ogni campo rilevante, moduli eseguibili e non eseguibili con motivo, e avvisi sugli orari.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano, **When** viene prodotto il riepilogo di qualità, **Then** riporta 100 righe lette, 100 valide, 0 escluse, sito presente nel 90% dei casi e orari presenti nel 98%.
2. **Given** un dataset con orari non interpretabili per alcune attività, **When** viene prodotto il riepilogo, **Then** riporta quante attività hanno almeno un giorno con orario sconosciuto.

---

### Edge Cases

- Dataset con meno righe della dimensione del campione: il campione coincide con l'intero dataset.
- Campi con tipi diversi da quelli attesi ma compatibili (voto scritto come intero, per esempio 5 invece di 5.0): accettati.
- Campo sito o telefono del tutto assente dalla riga: equivale a "non presente".
- Coordinate mancanti o fuori dall'intervallo valido: la riga non è valida.
- Attività duplicate (stesso identificativo di Google ripetuto): ne resta una sola e i duplicati vengono conteggiati.
- Giorno ripetuto o mancante negli orari: i giorni mancanti risultano "sconosciuto"; in caso di ripetizione vale l'ultima occorrenza e viene registrato un avviso.
- Orario con apertura uguale alla chiusura (per esempio "00 to 00"): interpretato come aperto tutto il giorno.
- Testo di un campo che contiene markup o istruzioni: conservato come semplice testo, mai interpretato (principio III).
- Dataset molto grande: la validazione iniziale legge solo il campione, la normalizzazione lavora sull'intero dataset entro il limite di attività scelto dall'utente.

## Requirements *(mandatory)*

### Functional Requirements

**Controllo del formato**

- **FR-001**: Il sistema DEVE leggere un campione delle prime righe del dataset (fino a 50) prima di qualunque altra elaborazione.
- **FR-002**: Il sistema DEVE considerare valida una riga solo se contiene almeno: identificativo del luogo, nome, categoria, coordinate numeriche valide (latitudine tra -90 e 90, longitudine tra -180 e 180) e gli indicatori di chiusura.
- **FR-003**: Il sistema DEVE respingere il dataset se meno dell'80% delle righe del campione è valido, se il dataset è vuoto, o se dopo normalizzazione ed esclusioni restano meno di 5 attività.
- **FR-004**: Quando respinge un dataset, il sistema DEVE terminare con esito negativo, un messaggio che indica il motivo e i valori trovati rispetto alle soglie, e senza registrare alcun evento a pagamento.

**Copertura e moduli eseguibili**

- **FR-005**: Il sistema DEVE calcolare, per ciascun campo rilevante (coordinate, voto, numero di recensioni, distribuzione delle recensioni, sito, telefono, scheda non rivendicata, orari, informazioni aggiuntive, testi delle recensioni), la percentuale di attività in cui il campo è presente e non vuoto.
- **FR-006**: Il sistema DEVE stabilire per ciascun modulo di analisi se è eseguibile, applicando queste regole:
  - **densità**: coordinate presenti in almeno il 90% delle attività;
  - **lead**: numero di recensioni presente in almeno il 60% delle attività e il dato sul sito raccolto dallo scraper (almeno un'attività ha un sito);
  - **orari**: orari interpretabili per almeno il 50% delle attività e lingua supportata;
  - **qualità**: distribuzione delle recensioni presente in almeno il 60% delle attività;
  - **temi delle recensioni**: testi delle recensioni presenti per almeno un'attività.
- **FR-007**: Per ogni modulo non eseguibile il sistema DEVE fornire un motivo leggibile, con la copertura trovata e la soglia.
- **FR-008**: Il sistema DEVE riconoscere la lingua del dataset dal campo lingua e, se assente, dai nomi dei giorni negli orari; le lingue supportate sono italiano e inglese.

**Orari di apertura**

- **FR-009**: Il sistema DEVE trasformare gli orari di ogni attività in una griglia settimanale da lunedì a domenica, dove ogni giorno è "chiuso", "aperto tutto il giorno", un elenco di fasce (inizio e fine in ore e minuti) oppure "sconosciuto".
- **FR-010**: Il sistema DEVE riconoscere almeno questi formati: ora con o senza minuti ("08", "08:30"), separatore "to" o trattino (anche tipografico), più fasce separate da virgola, "Chiuso"/"Closed", "Aperto 24 ore su 24"/"Open 24 hours", nomi dei giorni in italiano (con o senza accento) e in inglese.
- **FR-011**: Il sistema DEVE trattare la chiusura a mezzanotte ("00") come fine del giorno stesso, e una fascia che supera la mezzanotte ("18 to 02") come fascia divisa tra il giorno e il giorno successivo.
- **FR-012**: Per ogni testo di orario non interpretabile il sistema DEVE marcare il giorno come "sconosciuto", conservare il testo originale e conteggiarlo negli avvisi, senza interrompere l'elaborazione.
- **FR-013**: Il sistema DEVE interpretare allo stesso modo gli orari alternativi per servizio (per esempio pranzo e cena), conservandoli separati per servizio.

**Normalizzazione**

- **FR-014**: Il sistema DEVE produrre per ogni attività valida una scheda uniforme con: identificativo, nome, categoria principale ed eventuali categorie aggiuntive, coordinate, voto, numero di recensioni, distribuzione delle recensioni, sito (o assenza), telefono (o assenza), indicazione di scheda non rivendicata, griglia degli orari, informazioni aggiuntive.
- **FR-015**: Il sistema DEVE escludere le attività chiuse definitivamente o temporaneamente, conteggiandole separatamente per motivo.
- **FR-016**: Il sistema DEVE eliminare i duplicati con lo stesso identificativo, mantenendone uno e conteggiando gli scartati.
- **FR-017**: Il sistema DEVE scartare le righe non valide oltre il campione, conteggiandole, senza interrompere l'esecuzione.
- **FR-018**: Il sistema DEVE elaborare al massimo il numero di attività indicato dall'utente come limite.
- **FR-019**: Il sistema DEVE trattare ogni testo proveniente dal dataset come dato e non eseguirlo né interpretarlo come istruzione.

**Riepilogo di qualità**

- **FR-020**: Il sistema DEVE produrre un riepilogo di qualità dei dati con: righe lette, righe valide, righe scartate, attività escluse per motivo (chiuse definitivamente, chiuse temporaneamente, duplicati), copertura di ogni campo rilevante, lingua rilevata, moduli eseguibili e non eseguibili con motivo, numero di attività con orari parzialmente o del tutto non interpretati.
- **FR-021**: Il riepilogo di qualità DEVE essere disponibile alle fasi successive della pipeline (moduli, report, riepilogo JSON per gli agenti).

### Key Entities

- **Attività (Place)**: un luogo di Google Maps normalizzato. Identificativo, nome, categorie, posizione, voto, recensioni e loro distribuzione, contatti (sito, telefono), scheda non rivendicata, orari strutturati, informazioni aggiuntive. Una per luogo, senza duplicati, solo se aperta.
- **Griglia degli orari**: per ciascuno dei 7 giorni, uno stato (chiuso, aperto tutto il giorno, fasce, sconosciuto) e le fasce di apertura; eventualmente una griglia per ciascun servizio alternativo. Conserva il testo originale dei giorni non interpretati.
- **Profilo del dataset**: copertura di ogni campo rilevante e lingua rilevata. È l'unica informazione sul dataset che le fasi successive possono passare all'LLM per scegliere i moduli (principio I).
- **Moduli eseguibili**: per ciascun modulo di analisi, eseguibile sì/no e motivo.
- **Riepilogo di qualità**: conteggi di righe lette, valide, scartate ed escluse per motivo, profilo del dataset, moduli eseguibili, avvisi sugli orari.
- **Esito della validazione**: accettato (con schede, profilo, moduli e riepilogo) oppure respinto (con motivo e valori rispetto alle soglie).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Il 100% dei dataset incompatibili di prova (altro tipo di dati, vuoto, meno dell'80% di righe valide, meno di 5 attività) viene respinto con un messaggio che indica motivo e soglia, e nessuno genera addebiti.
- **SC-002**: Il 100% dei 106 formati di orario presenti nella fixture reale di Milano viene interpretato senza casi "sconosciuto".
- **SC-003**: Sulla fixture di Milano, la normalizzazione produce 100 schede con tutti i campi obbligatori valorizzati e il riepilogo di qualità coincide con i conteggi calcolati indipendentemente sul file.
- **SC-004**: Un dataset di 1.000 attività viene validato e normalizzato in meno di 5 secondi.
- **SC-005**: L'utente, leggendo il messaggio di rifiuto o il riepilogo di qualità, capisce senza altre spiegazioni perché il dataset è stato respinto o perché un'analisi è stata saltata (verificato rileggendo i messaggi di tutti i casi di prova).

## Assumptions

- Il dataset proviene dal Google Maps Scraper di compass, nella versione osservata nella run di prova del 2026-12-13; gli altri scraper di Google Maps non sono supportati in questa specifica.
- La dimensione del campione (50 righe), la soglia di righe valide (80%), il minimo di attività (5) e le soglie di copertura dei moduli sono valori iniziali, da rivedere con i dati reali dopo il lancio.
- Lingue supportate: italiano e inglese. In modalità autonoma l'actor lancerà lo scraper in inglese (specifica 002), quindi l'italiano serve per i dataset forniti dall'utente.
- Il fuso orario degli orari è quello locale dell'attività; nessuna conversione.
- Le informazioni aggiuntive vengono conservate così come sono, senza traduzione (la mappa delle traduzioni è il requisito D8, successivo all'MVP).
- La raccolta dei dati (lancio dello scraper o lettura di un dataset esistente) è nella specifica 002; questa specifica riceve le righe già acquisite.
- Il conteggio degli eventi a pagamento è nella specifica 010; questa specifica garantisce solo che, in caso di rifiuto, nessun evento venga registrato.
- Per i test servono, oltre alla fixture di Milano: una fixture in inglese, una di un altro tipo di dati e casi sintetici per chiusure, duplicati e righe malformate (requisito T6).
