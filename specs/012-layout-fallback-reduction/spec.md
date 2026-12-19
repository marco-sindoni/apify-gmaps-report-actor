# Feature Specification: Meno impaginazioni standard

**Feature Branch**: `claude/project-thread-f8tqa1` (cartella `specs/012-layout-fallback-reduction`)

**Created**: 2026-12-19

**Status**: Approved (2026-12-19, con le tre scelte)

**Input**: User description: "Requisito A13: ridurre quante volte il report esce con l'impaginazione standard (2 report su 24 nelle run della 011: cifre scritte nei titoli invece dei segnaposto, espressioni non permesse nel linguaggio dell'impaginazione). Regole più chiare nel prompt con un esempio giusto e uno sbagliato, e codice che corregge da solo i casi semplici invece di scartare l'impaginazione. Da fare prima della spec 010."

## Contesto

Dopo la scelta dei moduli, la composizione (spec 004) chiede all'LLM l'**impaginazione** del report: quali tabelle, grafici e mappe mostrare e con quali titoli e testi. Il codice la controlla (componenti ammessi, dati che esistono, nessuna cifra nei testi fuori dai segnaposto, nessuna espressione vietata). Se il controllo fallisce, parte una correzione; se fallisce anche la seconda risposta, il report esce con l'**impaginazione standard**: stessi dati e numeri, ma titoli e testi generici, nessuna risposta mirata alla domanda e una nota che lo dice.

Quanto succede oggi, dai log di tutte le 97 run reali dell'actor su Apify (18 e 19 dicembre, impaginazione sempre scritta da Haiku):

| Esito dell'impaginazione | Report | Quota |
|---|---|---|
| Accettata alla prima risposta | 53 | 55% |
| Accettata dopo la correzione | 32 | 33% |
| Impaginazione standard | 12 | 12% |

Nell'ultimo giro completo della 011 i report standard sono stati 2 su 24 (domande 11 e 18), ma il dato su tutte le run è peggiore. Anche quando la correzione riesce, il report costa una chiamata in più (in media circa 8.500 token, 0,0012 $ e 3 secondi).

Errori trovati nelle risposte rifiutate (una risposta può averne più di uno):

| Errore | Prima risposta | Seconda risposta (porta al report standard) |
|---|---|---|
| Espressione vietata | 22 | 2 |
| Riferimento a un nome mai definito | 14 | 0 |
| Cifre nei testi (titoli, sottotitoli, testi, avvisi) | 10 | 5 |
| Programma incompleto o senza riga iniziale | 6 | 1 |
| Errore di sintassi | 6 | 2 |
| Mappa con dati sbagliati | 4 | 0 |
| Campo inesistente | 4 | 0 |

Due osservazioni guidano la spec:

1. **Le cifre nei testi** sono la causa principale dei report standard (5 delle 9 seconde risposte rifiutate). Sono quasi sempre in un titolo o in un testo breve ("Top 5 zone", "dopo le 22"), mentre il resto dell'impaginazione è valido: oggi si butta tutto per una parola.
2. **Le espressioni vietate** sono l'errore più frequente alla prima risposta e tornano quasi sempre insieme a un riferimento non definito, negli stessi punti (colonne delle tabelle, etichette e valori dei grafici a barre). È un costrutto ricorrente che il modello prova a usare, ma **oggi non sappiamo quale**: per non registrare testi che possono contenere nomi estratti (principio III), il log tiene solo il codice dell'errore e il componente. Lo stesso vale per i programmi "incompleti" che il modello chiude regolarmente (motivo di fine "stop", non tetto di token).

Questa spec fa tre cose: **capire** i rifiuti ricorrenti con una prova diagnostica sulle nostre fixture, **prevenirli** con regole ed esempi più chiari nel prompt e nella correzione, e **ripararli** nel codice quando la riparazione è sicura, così che una parola sbagliata non costi l'intera impaginazione.

Attori: l'**utente dell'actor** (riceve il report), il **compositore** (spec 004), il **validatore dell'impaginazione** (004, 005), l'**operatore** (Marco: guarda log, costi e prove reali).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Una parola sbagliata non butta l'impaginazione (Priority: P1)

Un utente chiede "dove apro una farmacia a Milano?". Haiku scrive un'impaginazione valida, con un titolo "Top 5 zone poco servite" e un testo "le zone aperte dopo le 22 sono poche". Oggi il validatore rifiuta tutto per le cifre e, se anche la correzione sbaglia, il report esce standard. Con questa spec il codice ripara i casi sicuri prima di rifiutare: dove la cifra corrisponde senza ambiguità a un numero della run, la sostituisce con il suo segnaposto; dove non si può riparare, toglie solo il testo difettoso (o mette il titolo standard tradotto di quel modulo) e tiene il resto dell'impaginazione. L'utente riceve il report con l'impaginazione pensata per la sua domanda.

**Why this priority**: è la causa principale dei report standard e la riparazione non richiede chiamate in più.

**Independent Test**: con programmi di prova (scritti a mano e, dopo la User Story 3, presi dalle risposte reali rifiutate), si verifica che il validatore ripari ciascun caso semplice, che il programma riparato passi lo stesso controllo di oggi e che il report non contenga cifre fuori dai segnaposto.

**Acceptance Scenarios**:

1. **Given** un testo con un numero uguale al valore di un solo numero della run (per esempio "5 zone" quando la run mostra 5 zone), **When** il validatore lo controlla, **Then** il numero diventa il segnaposto di quel valore e il testo nel report mostra il numero formattato nella lingua del report.
2. **Given** un testo con un numero che non corrisponde a nessun numero della run, o che corrisponde a più di uno, **When** il validatore lo controlla, **Then** il numero non viene mai sostituito a caso: il testo segue la regola di FR-006 (tolto, o titolo standard tradotto).
3. **Given** un'impaginazione in cui l'unico errore è in un titolo o in un testo, **When** la riparazione riesce, **Then** il report usa l'impaginazione dell'LLM senza chiedere la correzione e senza la nota di impaginazione standard.
4. **Given** un testo che contiene il nome di un'attività con cifre (dato estratto, non fidato), **When** il validatore lo ripara, **Then** il nome non resta nel testo: le cifre non vengono mai lasciate passare, neanche riparando.

---

### User Story 2 - Il modello sbaglia meno già alla prima risposta (Priority: P1)

Il prompt dell'impaginazione e il messaggio di correzione mostrano, per gli errori più frequenti, un esempio sbagliato e quello giusto: un titolo con il numero scritto e lo stesso titolo con il segnaposto o senza numero; il costrutto vietato ricorrente e il modo ammesso di ottenere lo stesso risultato; il programma che deve iniziare con la riga della radice, senza testo prima. Il modello sbaglia meno, e quando sbaglia la correzione gli dice in modo preciso cosa cambiare.

**Why this priority**: ogni prima risposta rifiutata costa una chiamata in più (un terzo dei report oggi) e apre la strada al report standard.

**Independent Test**: con l'LLM simulato si controlla che il prompt e i messaggi di correzione contengano gli esempi per ogni errore previsto e restino sotto i tetti di token. Con la prova reale (solo con l'ok di Marco) si contano le prime risposte accettate.

**Acceptance Scenarios**:

1. **Given** il prompt dell'impaginazione, **When** si leggono le regole, **Then** per le cifre nei testi, per le espressioni vietate ricorrenti e per l'inizio del programma c'è un esempio sbagliato e uno giusto, scritti senza dati reali né nomi estratti.
2. **Given** una risposta rifiutata per un costrutto noto, **When** parte la correzione, **Then** il messaggio dice il componente, cosa non è permesso e la forma ammessa equivalente, senza citare testi della risposta che possono contenere dati estratti.
3. **Given** il prompt più lungo, **When** si misura la richiesta, **Then** resta sotto il tetto di token in entrata dell'impaginazione con tutti i moduli del catalogo.

---

### User Story 3 - L'operatore sa perché un'impaginazione viene rifiutata (Priority: P1)

Marco lancia una prova diagnostica sulle nostre fixture (Milano e New York, dati nostri) con un'opzione dell'operatore che salva le risposte rifiutate dell'impaginazione nello store della run. Le guarda, trova i costrutti ricorrenti e decide quali riparare nel codice e quali spiegare meglio nel prompt. Le risposte rifiutate diventano casi di test, così le riparazioni si provano gratis e senza rete. In produzione l'opzione è spenta e il log normale dice solo di che tipo è l'espressione vietata (operatore, funzione, variabile), con parole di un elenco chiuso, mai testo generato.

**Why this priority**: senza vedere i programmi rifiutati le riparazioni delle espressioni vietate sarebbero tentativi al buio. Viene prima delle riparazioni di quel tipo.

**Independent Test**: con l'LLM simulato si verifica che con l'opzione accesa le risposte rifiutate finiscano nello store e con l'opzione spenta no, e che il log normale contenga il tipo di espressione vietata e nessun testo della risposta.

**Acceptance Scenarios**:

1. **Given** l'opzione diagnostica accesa dall'operatore, **When** un'impaginazione è rifiutata, **Then** la risposta rifiutata e i suoi errori sono salvati nello store della run, separati dal report.
2. **Given** l'opzione spenta (il valore predefinito, e sempre in produzione), **When** un'impaginazione è rifiutata, **Then** nessuna risposta generata viene salvata o registrata; il log riporta codici, componenti, tipo di espressione vietata e riparazioni fatte.
3. **Given** le risposte raccolte nella prova diagnostica, **When** si scrivono i test, **Then** almeno una risposta reale per ogni tipo di errore ricorrente è un caso di test del validatore e della riparazione.

---

### User Story 4 - Ripiego parziale invece del report tutto standard (Priority: P2)

Dopo la correzione, l'impaginazione ha ancora un errore in un solo elemento (per esempio un grafico con un'espressione vietata), mentre il resto è valido. Invece di passare all'impaginazione standard, il compositore toglie l'elemento difettoso, e se una run resta senza nessuna vista dei suoi dati aggiunge la vista standard di quella run. L'utente riceve titoli e testi mirati alla sua domanda, con un elemento in meno.

**Why this priority**: copre gli errori che la riparazione non sa sistemare, ma cambia l'aspetto del report più della User Story 1; per questo viene dopo e va confermato da Marco (decisione 2).

**Independent Test**: con programmi di prova con un elemento rotto, si verifica che il report tenga gli elementi validi, che ogni run mostri almeno una vista dei suoi dati e che sopra la soglia di elementi tolti si passi all'impaginazione standard.

**Acceptance Scenarios**:

1. **Given** una seconda risposta valida tranne un elemento, **When** il compositore la controlla, **Then** l'elemento viene tolto, il programma risultante passa il controllo e il report non ha la nota di impaginazione standard.
2. **Given** un elemento tolto che era l'unica vista dei dati di una run, **When** il compositore completa il programma, **Then** aggiunge la vista standard di quella run, con i testi standard nella lingua del report.
3. **Given** errori in più elementi oltre la soglia fissata nel piano, o un errore di sintassi che impedisce di leggere il programma, **When** il compositore la controlla, **Then** usa l'impaginazione standard come oggi.

### Edge Cases

- **Numero ripetuto nella run**: se lo stesso valore appartiene a più numeri della run (per esempio 5 zone e 5 farmacie), la sostituzione è ambigua e non si fa.
- **Numeri scritti con separatori o decimali** ("1.000", "4,5", "1,000"): la corrispondenza tiene conto della lingua del report; se il formato è ambiguo, nessuna sostituzione.
- **Ore e giorni** ("dopo le 22", "lun–sab"): si sostituiscono solo con un segnaposto di ora o fascia della run che corrisponde esattamente; altrimenti vale FR-006.
- **Cifre in un nome estratto** copiato nel testo: mai lasciate passare; il testo viene tolto o sostituito.
- **Testo obbligatorio** (per esempio il titolo di una scheda): non viene lasciato vuoto; si usa il titolo standard tradotto del modulo, se esiste nella lingua del report, altrimenti si toglie l'elemento (User Story 4) o si passa all'impaginazione standard.
- **Lingua senza testi standard tradotti**: nessun testo in un'altra lingua entra nel report (regola di Marco, 2026-12-19); se servirebbe un testo standard che manca in quella lingua, la riparazione non si fa.
- **Riparazione che crea un nuovo errore**: il programma riparato passa sempre dallo stesso controllo completo; se non lo passa, la riparazione è scartata come se non ci fosse stata.
- **Domanda ostile o testi estratti con istruzioni**: la riparazione non legge mai il testo come istruzione e non aggiunge testo preso dai dati.
- **Report senza domanda**: l'impaginazione la scrive comunque l'LLM; le riparazioni valgono allo stesso modo.
- **Errore dell'LLM o input troppo grande**: le note e i ripieghi di oggi restano invariati.

## Requirements *(mandatory)*

### Functional Requirements

**Diagnosi**

- **FR-001**: Il log di ogni impaginazione rifiutata DEVE riportare, oltre ai codici degli errori e ai componenti, il tipo di ogni espressione vietata (operatore, condizione, funzione con il suo nome, variabile, accesso con indice, numero scritto), preso da un elenco chiuso, e le riparazioni applicate. Non DEVE mai riportare testo generato o dati estratti.
- **FR-002**: L'actor DEVE avere un'opzione diagnostica dell'operatore (non un campo dell'input dell'utente), spenta per impostazione, che salva nello store della run le risposte rifiutate dell'impaginazione con i loro errori. L'opzione si usa solo nelle prove dell'operatore sulle fixture del progetto e non DEVE poter essere accesa da un utente dell'actor pubblico.
- **FR-003**: Prima di scrivere le riparazioni delle espressioni vietate, una prova diagnostica reale sulle fixture DEVE raccogliere le risposte rifiutate (stima: le 20 domande di prova, circa 0,06 $ fra LLM e calcolo, come il giro completo della 011). Si fa solo con l'ok di Marco. Il piano DEVE elencare i costrutti trovati e, per ciascuno, se va riparato nel codice, spiegato nel prompt o entrambi.

**Prevenzione**

- **FR-004**: Il prompt dell'impaginazione DEVE avere, per ogni errore ricorrente (almeno: cifre nei testi, compresi titoli, ore e giorni; i costrutti vietati trovati con FR-003; l'inizio del programma), un esempio sbagliato e uno giusto, senza dati reali e senza cifre fuori dai segnaposto. La richiesta DEVE restare sotto il tetto di token in entrata dell'impaginazione con tutti i moduli del catalogo.
- **FR-005**: Il messaggio di correzione DEVE dire, per ogni errore, il componente, cosa non è permesso e la forma ammessa; per i costrutti noti DEVE indicare la forma equivalente. Non DEVE citare testo della risposta (che può contenere nomi estratti).

**Riparazione nel codice**

- **FR-006**: Prima di rifiutare un'impaginazione per cifre nei testi, il validatore DEVE provare a ripararla:
  - (a) un numero (comprese ore e fasce) che corrisponde, nel formato della lingua del report, al valore di **un solo** numero della run offerto come segnaposto DEVE diventare quel segnaposto;
  - (b) un testo facoltativo (sottotitolo, descrizione, paragrafo, avviso) con cifre non riparabili DEVE essere tolto;
  - (c) un titolo con cifre non riparabili DEVE diventare il titolo standard tradotto del modulo o della vista, se esiste nella lingua del report;
  - nessun'altra sostituzione è ammessa: il codice non inventa numeri né testo.
- **FR-007**: Il validatore DEVE riparare anche gli altri casi semplici e sicuri: testo prima o dopo il programma, valori predefiniti di Query diversi da vuoto, e i costrutti vietati di FR-003 che hanno una forma ammessa con lo stesso significato. L'elenco definitivo lo fissa il piano dopo la prova diagnostica.
- **FR-008**: Ogni programma riparato DEVE passare lo stesso controllo completo di oggi. Una riparazione che non porta a un programma valido DEVE essere scartata e si prosegue come oggi (correzione, poi ripiego).
- **FR-009**: La riparazione DEVE valere sia sulla prima risposta (per evitare la correzione quando basta la riparazione) sia sulla seconda (per evitare l'impaginazione standard). Non DEVE aggiungere chiamate all'LLM.
- **FR-010**: L'esito dell'impaginazione DEVE distinguere le risposte accettate dopo una riparazione (per esempio "riparata alla prima" e "riparata dopo la correzione"), nel log e nel riepilogo JSON. Il formato del riepilogo DEVE restare compatibile (valori nuovi solo aggiunti, documentati nello schema).

**Ripiego parziale** (decisione 2)

- **FR-011**: Se dopo la correzione e la riparazione restano errori solo in alcuni elementi, il compositore DEVE togliere quegli elementi e tenere il resto, purché il programma resti leggibile, gli elementi tolti siano al più una soglia fissata nel piano e il risultato passi il controllo completo.
- **FR-012**: Se una run resta senza nessuna vista dei suoi dati, il compositore DEVE aggiungere la vista standard di quella run, con i testi standard nella lingua del report. Se non è possibile, DEVE usare l'impaginazione standard come oggi.
- **FR-013**: Un report con elementi tolti NON DEVE avere la nota di impaginazione standard; il log e il riepilogo DEVONO dire quanti elementi sono stati tolti.

**Cosa resta**

- **FR-014**: Nessun testo del report DEVE contenere cifre fuori dai segnaposto, testo estratto copiato o testo in un'altra lingua, anche dopo le riparazioni (principio III; regola di Marco del 2026-12-19).
- **FR-015**: Numero massimo di chiamate, tetti di token e costo della composizione NON DEVONO crescere; il costo medio per report DEVE restare sotto la soglia di oggi.
- **FR-016**: L'impaginazione standard DEVE restare l'ultimo ripiego, con la nota di oggi.
- **FR-016a** (aggiunto il 2026-12-19 su richiesta di Marco, dopo la prova diagnostica): nessun testo scritto dall'LLM può arrivare nel report in una lingua diversa da quella del report (titoli, sottotitoli, testi, etichette, didascalie, motivi delle parti non coperte). Il controllo è nel codice, senza chiamate in più: un testo in un'altra lingua è un errore di validazione; la riparazione lo tratta come un testo con cifre (testo facoltativo svuotato, testo o riquadro tolto, titolo o etichetta standard nella lingua del report), mai tradotto da noi; il motivo di una parte non coperta in un'altra lingua viene tolto e resta la parte della domanda. Lingue del report (Marco, 2026-12-19): italiano o inglese; una domanda in qualsiasi altra lingua produce un report tutto in inglese. Il prompt dice di tradurre anche i testi brevi, con un esempio sbagliato/giusto.

**Prove**

- **FR-017**: Le prove con l'LLM simulato DEVONO coprire ogni riparazione e ogni ripiego di questa spec, con casi scritti a mano e con le risposte reali raccolte in FR-003 (solo da fixture del progetto).
- **FR-018**: La prova reale finale delle 20 domande si fa solo con l'ok di Marco, e il suo esito si aggiunge a un documento delle run reali come per le spec precedenti, con il conteggio di FR-010.

### Key Entities

- **Riparazione**: tipo (segnaposto al posto di un numero, testo tolto, titolo standard, testo fuori dal programma tolto, valore predefinito svuotato, costrutto riscritto), componente, esito (tenuta o scartata).
- **Esito dell'impaginazione**: accettata, riparata alla prima, corretta, riparata dopo la correzione, parziale (con il numero di elementi tolti), standard.
- **Risposta rifiutata salvata** (solo con l'opzione diagnostica): programma, errori, tentativo, domanda di prova.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nella prova reale finale delle 20 domande, al più 1 report esce con l'impaginazione standard e nessuno per cifre nei testi (oggi 12% su tutte le run reali, 2 su 24 nell'ultimo giro della 011).
- **SC-002**: Nella stessa prova, almeno 16 report su 20 (80%) hanno l'impaginazione accettata o riparata alla prima risposta, senza correzione (oggi 55%).
- **SC-003**: Le risposte reali rifiutate raccolte con la prova diagnostica, ripassate dal nuovo validatore senza rete, finiscono in un'impaginazione dell'LLM (accettata, riparata o parziale) in almeno il 70% dei casi.
- **SC-004**: Il costo medio e il tempo medio della composizione non crescono rispetto all'ultimo giro completo della 011 (atteso un calo, per le correzioni in meno).
- **SC-005**: Nessun report di prova contiene cifre fuori dai segnaposto o testi in un'altra lingua (test di oggi più quelli delle riparazioni).

## Assumptions

- Il modello dell'impaginazione resta Haiku con la riserva DeepSeek; cambiare modello è fuori da questa spec.
- Il linguaggio dell'impaginazione e la libreria dei componenti non si allargano: se un costrutto ricorrente fosse utile, aggiungerlo è una decisione separata.
- I numeri restano calcolati nel codice: le riparazioni usano solo valori e segnaposto che la run ha già offerto all'LLM.
- Le prove reali girano su Apify (il proxy LLM risponde solo dentro le run), sulle fixture del progetto, e costano pochi centesimi; ognuna solo con l'ok di Marco.
- La 012 diventa questa spec; le specifiche dopo il lancio si spostano di un numero (013–018).

## Decisioni da confermare

1. **Prova diagnostica prima delle riparazioni** (FR-003, circa 0,06 $): oggi i log non dicono quali espressioni scrive il modello, e riparare al buio rischia di sistemare i casi sbagliati.
2. **Ripiego parziale** (User Story 4): con errori residui in pochi elementi si tolgono quegli elementi invece di passare a tutto il report standard. Alternativa: solo le riparazioni della User Story 1, e il report standard come oggi per tutto il resto.
3. **Titolo standard al posto di un titolo con cifre** (FR-006 c): il report può avere qualche titolo generico accanto a testi mirati. Alternativa: togliere l'elemento o chiedere la correzione.
