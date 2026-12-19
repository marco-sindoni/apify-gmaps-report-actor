# Feature Specification: Scelta dei moduli con Haiku, in due passi

**Feature Branch**: `claude/project-thread-nezrdq` (cartella `specs/011-haiku-module-choice`)

**Created**: 2026-12-19

**Status**: Approved (2026-12-19)

**Input**: User description: "Requisito A12: far fare a Haiku la scelta dei moduli con uno schema dell'uscita strutturata separato per ogni modulo. Oggi il fornitore di Haiku rifiuta lo schema unico (al massimo 24 campi facoltativi, al massimo 16 con tipi alternativi, e anche dentro questi limiti 'Schema is too complex'), quindi la scelta la fa sempre il modello di riserva DeepSeek. Da fare prima della spec 010. Restano il controllo dei numeri, le impostazioni stampate nel report e la regola dei testi tutti nella lingua del report."

## Contesto

La composizione (spec 004) fa due cose con l'LLM: **sceglie** i moduli e le loro impostazioni a partire dalla domanda, poi **impagina** il report. Il modello principale è Haiku; se non risponde, risponde il modello di riserva DeepSeek.

Nelle prove reali della 009 (`docs/run-reali-009.md`, giri 9–13) è emerso che la scelta **non la fa mai Haiku**. La richiesta porta uno schema unico che contiene le impostazioni di tutti i moduli del catalogo, e il fornitore di Haiku lo rifiuta. Oggi le impostazioni sono 30 (leads 4, density 3, hours 5, explore 18, contando quelle dentro gli intervalli di voto e recensioni). Il fornitore accetta al massimo 24 campi facoltativi e 16 campi con tipi alternativi, e ha rifiutato con "Schema is too complex" anche uno schema rimasto dentro questi limiti. Tutti i tentativi di stringere lo schema unico hanno peggiorato le scelte di DeepSeek (giro 13: 2 su 5). Così ogni report paga una chiamata a vuoto ad Haiku e dipende da un solo modello per la parte più delicata della composizione, senza nessuna riserva vera.

Ogni modulo, preso da solo, ha uno schema piccolo: il più grande (`explore`) ha 18 campi senza tipi alternativi. Questa spec divide la scelta in due passi: prima i moduli, poi le impostazioni di ciascun modulo con il suo schema.

Attori: l'**utente dell'actor** (fa la domanda, riceve il report), il **compositore** (spec 004), il **catalogo dei moduli** (spec 003), l'**operatore** (Marco: guarda log, costi e prove reali).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - La scelta la fa il modello principale (Priority: P1)

Un utente chiede "ristoranti con almeno 1.000 recensioni e voto sotto 4,5, i più recensiti prima". Il compositore chiede prima ad Haiku quali moduli servono (qui `explore`), poi gli chiede le impostazioni del solo `explore`, con lo schema del solo `explore`. Haiku risponde a entrambe le richieste e il fornitore non rifiuta nessuno schema. Il report è uguale a quello di oggi: stesse impostazioni, stessi filtri stampati, stessa lingua.

**Why this priority**: è lo scopo del requisito A12. Senza questo, la riserva non è una riserva e ogni report paga una chiamata rifiutata.

**Independent Test**: con l'LLM simulato, si verifica che ogni richiesta del passo delle impostazioni porti lo schema di un solo modulo, e che ogni schema mandato rispetti i limiti del fornitore. Con la prova reale (solo con l'ok di Marco) si verifica nel log che le chiamate di scelta le risponde Haiku.

**Acceptance Scenarios**:

1. **Given** una domanda che richiede un solo modulo, **When** la composizione sceglie, **Then** partono una richiesta di scelta dei moduli e una richiesta di impostazioni, e nessuna delle due porta impostazioni di moduli diversi da quello scelto.
2. **Given** una domanda che richiede due moduli (per esempio "farmacie senza sito web, e quante farmacie per CAP"), **When** la composizione sceglie, **Then** parte una richiesta di impostazioni per ciascuna esecuzione, ognuna con lo schema del proprio modulo.
3. **Given** il catalogo dei moduli, **When** girano i test, **Then** per ogni modulo lo schema della sua richiesta di impostazioni, e lo schema della richiesta di scelta, rispettano i limiti noti del fornitore. Un modulo nuovo con troppe impostazioni fa fallire i test.
4. **Given** una run reale con domanda, **When** si legge il log delle chiamate, **Then** le chiamate di scelta e di impostazioni non riportano rifiuti dello schema da parte del fornitore di Haiku.

---

### User Story 2 - Le scelte restano buone come oggi, o migliorano (Priority: P1)

Le domande di prova della composizione (20, specs 004 e 007–009) continuano a ricevere la scelta attesa: "a chi vendo un sito?" va a `leads`, "dove apro una farmacia?" a `density`, "quante farmacie per CAP?" a `explore` raggruppato per CAP, e le domande fuori catalogo restano dichiarate non coperte.

**Why this priority**: cambiare modello e flusso non deve peggiorare le risposte. Nel giro 13 della 009 una modifica fatta per Haiku ha portato le scelte giuste da 5 su 5 a 2 su 5.

**Independent Test**: con l'LLM simulato, le domande di prova passano dal nuovo flusso con risposte simulate dei due passi. Con la prova reale (solo con l'ok di Marco), si contano le scelte attese sulle 20 domande.

**Acceptance Scenarios**:

1. **Given** le 20 domande di prova, **When** la prova reale gira, **Then** le scelte attese sono almeno quante ne chiede la soglia di oggi (17 su 20) e almeno quante ne ha dato l'ultimo giro completo con DeepSeek.
2. **Given** una domanda con numeri ("almeno 1.000 recensioni, voto sotto 4,5"), **When** la composizione ha scelto, **Then** ogni numero della domanda è usato da un'impostazione o è dichiarato fra le parti non coperte; altrimenti parte la correzione di oggi (009) e, se resta un numero non usato, il report lo dice con una nota.

---

### User Story 3 - Gli errori e i ripieghi restano controllati (Priority: P1)

Se Haiku sceglie un modulo non disponibile, o scrive un'impostazione non valida, il compositore corregge una volta, come oggi. Se una richiesta di impostazioni fallisce anche dopo la correzione, quella esecuzione salta e il report lo dice; se non resta nessuna esecuzione, l'utente riceve il report predefinito con la nota di oggi. Il numero di chiamate e il costo hanno sempre un tetto, e l'impaginazione ha sempre la sua chiamata.

**Why this priority**: più chiamate vogliono dire più punti dove qualcosa va storto. Il report deve arrivare sempre, entro un costo noto.

**Independent Test**: con l'LLM simulato si provano tutti i ripieghi (errore al passo 1, errore su una sola esecuzione, errore su tutte, tetto delle chiamate raggiunto, modello principale che non risponde).

**Acceptance Scenarios**:

1. **Given** una risposta del passo 1 con un modulo inesistente o non disponibile, **When** il compositore la controlla, **Then** chiede una correzione del passo 1 prima di qualsiasi richiesta di impostazioni.
2. **Given** due esecuzioni scelte, di cui una con impostazioni non valide, **When** il compositore controlla le impostazioni, **Then** corregge solo l'esecuzione sbagliata e tiene l'altra.
3. **Given** un'esecuzione le cui impostazioni restano non valide dopo la correzione, **When** la composizione prosegue, **Then** quell'esecuzione non gira e il report ha una nota nella sua lingua che lo dice; le altre esecuzioni girano.
4. **Given** la scelta di più esecuzioni con correzioni, **When** si avvicina il tetto delle chiamate, **Then** resta sempre almeno una chiamata per l'impaginazione.
5. **Given** che Haiku non risponde (errore, tempo scaduto, schema rifiutato), **When** parte una richiesta di un passo, **Then** risponde il modello di riserva per quella sola richiesta e il log riporta il motivo del rifiuto, come oggi.

---

### User Story 4 - L'operatore vede cosa è successo (Priority: P2)

Marco apre il log di una run e il riepilogo JSON e vede, per ogni chiamata, a quale passo appartiene (scelta dei moduli, impostazioni di quale modulo, impaginazione), quale modello ha risposto, i token e il costo.

**Why this priority**: serve per misurare il costo vero (TODO del prezzo, spec 010) e per accorgersi subito se un fornitore torna a rifiutare gli schemi.

**Independent Test**: con l'LLM simulato si controlla che ogni chiamata registrata abbia passo, modulo (per il passo delle impostazioni), modello, token e costo.

**Acceptance Scenarios**:

1. **Given** una composizione con due esecuzioni, **When** si legge l'elenco delle chiamate, **Then** ci sono una chiamata di scelta, due di impostazioni con il nome del modulo, e una di impaginazione, ognuna con modello, token e costo.

### Edge Cases

- **Stesso modulo due volte** (per esempio due viste di `explore`): due richieste di impostazioni, una per esecuzione; il nome della seconda esecuzione lo dà il codice, come oggi.
- **Nessun modulo scelto**: se il passo 1 restituisce zero esecuzioni, non parte nessuna richiesta di impostazioni e si consegna il report predefinito con le parti non coperte, come oggi.
- **Report senza domanda**: nessuna chiamata di scelta, moduli predefiniti con le impostazioni predefinite, come oggi.
- **Modulo senza impostazioni da scegliere**: se un modulo non ha impostazioni facoltative utili per la domanda, la richiesta di impostazioni parte comunque e può restituire le impostazioni predefinite; il piano decide se saltarla.
- **Categorie**: la lista delle categorie va a entrambi i passi solo se serve; la regola di oggi (solo nomi della lista, copiati esatti, altrimenti parte non coperta) resta.
- **Input troppo grande**: le riduzioni della lista delle categorie di oggi valgono per ogni richiesta; se anche la più ridotta supera il tetto, si consegna il report predefinito con la nota di oggi.
- **Testi del modello**: i testi delle parti non coperte restano limitati in lunghezza e trattati come non fidati, come oggi.
- **Domanda ostile**: la domanda resta dato non fidato in entrambi i passi; non può cambiare le regole, chiedere righe dei dati o far scegliere moduli fuori catalogo.

## Requirements *(mandatory)*

### Functional Requirements

**Due passi**

- **FR-001**: Con una domanda, la scelta DEVE avvenire in due passi. Nel **passo 1** il modello sceglie le esecuzioni (modulo da un elenco chiuso, al più il numero massimo di oggi), la lingua della domanda e le parti non coperte, senza impostazioni. Nel **passo 2** il modello sceglie le impostazioni di ciascuna esecuzione.
- **FR-002**: Ogni richiesta del passo 2 DEVE riguardare una sola esecuzione e portare solo lo schema delle impostazioni del suo modulo e la descrizione di quel modulo, oltre alla domanda e, se il modulo filtra per categoria, alla lista delle categorie.
- **FR-003**: Il passo 1 DEVE poter indicare per ogni esecuzione quale parte della domanda deve coprire, in un testo breve passato al passo 2, così che due esecuzioni dello stesso modulo, o di moduli diversi, non si contendano gli stessi filtri. Il testo resta interno: non compare nel report.
- **FR-004**: Le richieste del passo 2 di una stessa composizione DEVONO poter partire insieme, così che il tempo di composizione cresca il meno possibile.

**Schemi e limiti del fornitore**

- **FR-005**: Lo schema di ogni richiesta (passo 1 e passo 2 per ciascun modulo) DEVE rispettare i limiti noti del fornitore del modello principale: al più 24 campi facoltativi e al più 16 campi con tipi alternativi. Un test DEVE controllarlo per ogni modulo del catalogo, così che un modulo nuovo troppo grande faccia fallire i test invece di passare in silenzio al modello di riserva.
- **FR-006**: Prima dell'implementazione, una prova reale DEVE verificare che il fornitore del modello principale accetti lo schema del passo 1 e lo schema di ciascun modulo, perché i limiti non sono pubblicati e uno schema dentro i limiti è già stato rifiutato. La prova si fa solo con l'ok di Marco. Se uno schema è rifiutato, il piano DEVE dire come ridurlo prima di andare avanti.

**Controlli che restano**

- **FR-007**: Il catalogo DEVE continuare a controllare ogni impostazione (003, FR-006); i controlli di oggi sulla risposta (moduli disponibili, categorie esistenti, impostazioni di altri moduli e valori vuoti tolti, nome automatico della seconda esecuzione) DEVONO valere sul risultato dei due passi.
- **FR-008**: Il controllo dei numeri della domanda (009) DEVE valere sull'insieme delle esecuzioni: un numero è usato se lo usa un'impostazione di una qualsiasi esecuzione o se compare in una parte non coperta. Se un numero non è usato, DEVE partire al più una correzione; se dopo la correzione resta non usato, il report DEVE avere la nota di oggi.
- **FR-009**: Le impostazioni usate, compresi i filtri, DEVONO continuare a essere stampate nel report (009), e ogni testo del report DEVE restare nella lingua del report (regola di Marco, 2026-12-19), comprese le note nuove di questa spec.

**Correzioni e ripieghi**

- **FR-010**: Un errore nella risposta del passo 1 DEVE avere al più una correzione del passo 1, prima di ogni richiesta del passo 2.
- **FR-011**: Un errore nelle impostazioni di un'esecuzione DEVE avere al più una correzione, solo per quell'esecuzione. Se resta un errore, l'esecuzione NON DEVE girare e il report DEVE avere una nota che lo dice; le altre esecuzioni girano.
- **FR-012**: Se nessuna esecuzione resta valida, il compositore DEVE consegnare il report predefinito con le note di oggi (004, FR-009 e FR-010).
- **FR-013**: Il modello di riserva DEVE restare per ogni richiesta, con il motivo del rifiuto del principale nel log, come oggi.

**Tetti**

- **FR-014**: Il numero massimo di chiamate per composizione DEVE essere alzato quanto basta per il caso peggiore previsto (passo 1 con correzione, un passo 2 per ogni esecuzione con le correzioni, controllo dei numeri, impaginazione con correzione), con un valore fissato nel piano. Prima di ogni chiamata del passo 2 DEVE restare almeno una chiamata per l'impaginazione; se non resta, le esecuzioni senza impostazioni ancora scelte girano con le impostazioni predefinite e una nota lo dice.
- **FR-015**: Ogni richiesta DEVE avere il suo tetto di token in entrata e in uscita, fissato nel piano; la richiesta del passo 1 e quelle del passo 2 DEVONO stare sotto il tetto anche con l'elenco completo delle categorie, senza ricorrere alla riduzione.
- **FR-016**: Il costo medio della composizione per report DEVE restare sotto la soglia di oggi (0,05 $) e il piano DEVE stimarlo con i prezzi attuali del modello principale.

**Registrazione**

- **FR-017**: Ogni chiamata registrata (log e riepilogo) DEVE dire a quale passo appartiene e, per il passo 2, quale modulo riguarda, oltre a modello, token, costo, durata ed esito come oggi. Il formato del riepilogo per i programmi DEVE restare compatibile (campi nuovi solo aggiunti).

**Prove**

- **FR-018**: Le prove con l'LLM simulato DEVONO coprire il nuovo flusso per tutte le domande di prova esistenti e per ogni ripiego di questa spec.
- **FR-019**: La prova reale delle 20 domande si fa solo con l'ok di Marco, e il suo esito si aggiunge a un documento delle run reali come per le spec precedenti.

### Key Entities

- **Scelta dei moduli (passo 1)**: esecuzioni scelte (modulo e parte della domanda da coprire), lingua, parti non coperte.
- **Richiesta di impostazioni (passo 2)**: una per esecuzione; modulo, parte della domanda, schema del solo modulo.
- **Chiamata registrata**: passo, modulo (passo 2), tentativo, modello, token, costo, durata, esito, motivo del rifiuto del principale.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nella prova reale delle 20 domande, almeno il 95% delle chiamate di scelta (passo 1 e passo 2) è risposto dal modello principale, senza rifiuti dello schema.
- **SC-002**: Nella stessa prova, le scelte attese sono almeno 17 su 20 (soglia di oggi) e non meno dell'ultimo giro completo.
- **SC-003**: Il costo medio della composizione resta sotto 0,05 $ per report; la stima del piano è di circa 0,005 $ o meno.
- **SC-004**: Il tempo medio della composizione cresce al più di 5 secondi rispetto all'ultimo giro completo.
- **SC-005**: Nessuna domanda di prova perde un filtro o un numero rispetto all'ultimo giro (controllo dei numeri e impostazioni stampate nel report invariati).
- **SC-006**: Ogni report resta in una sola lingua (stessi test di oggi, più quelli delle note nuove).

## Assumptions

- I limiti del fornitore noti dalle prove della 009 (24 campi facoltativi, 16 con tipi alternativi) restano validi; il resto ("Schema is too complex") si verifica con la prova di FR-006.
- Il modello principale resta Haiku e quello di riserva DeepSeek; cambiarli è fuori da questa spec.
- Il catalogo, i moduli e l'impaginazione non cambiano; cambia solo il passo di scelta della composizione.
- I prezzi degli eventi (spec 006 e 010) non cambiano: il costo LLM in più è piccolo e rientra nella stima del prezzo della 010.
- Le prove reali girano su Apify (il proxy LLM risponde solo dentro le run) e costano pochi centesimi; ognuna solo con l'ok di Marco.

## Decisioni da confermare

1. **Due passi invece di uno schema per modulo in una sola richiesta.** Una sola richiesta con un'alternativa per modulo avrebbe 30 campi facoltativi e 4 alternative: sopra il limite. I due passi tengono ogni schema piccolo.
2. **Una richiesta di impostazioni per esecuzione**, anche quando due moduli insieme starebbero nei limiti: più semplice e regolare, al costo di qualche chiamata in più.
3. **Un'esecuzione con impostazioni ancora sbagliate dopo la correzione salta, con una nota**, invece di far ripiegare tutto il report sui moduli predefiniti.
