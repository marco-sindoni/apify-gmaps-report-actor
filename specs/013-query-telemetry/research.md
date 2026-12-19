# Ricerca: registrazione anonima delle domande (spec 013)

Fonti: documentazione e condizioni di Apify dal repository `apify/apify-docs` (letto il 2026-12-19, perché `docs.apify.com` non è raggiungibile dal cloud), `apify-client` installato nel progetto, codice su `main` (e3ba75f).

## R1. Dove vanno a finire oggi log e output delle run dei clienti

- **Decisione**: serve una scrittura fatta dall'actor in uno storage dell'operatore. Non basta niente di quello che c'è.
- **Motivo**: le run di un actor pubblico appartengono al cliente: log, dataset e key-value store predefiniti stanno nel suo account e si cancellano con la retention del suo piano. Lo sviluppatore li vede solo se il cliente attiva "Share run data with developers" (Settings → Login & Privacy, opt-in). Insights → Analytics mostra ricavi, utenti, tasso di successo e le run di debug condivise, esportabili in JSON, ma niente testo delle domande né moduli o motivi.
- **Alternative**: chiedere ai clienti di condividere le run (pochi lo fanno, e non è anonimo); leggere solo Insights (non risponde alle domande di Marco).

## R2. Credenziale: token con permessi limitati

- **Decisione**: un **token Apify con permessi limitati** ("Limit token permissions"), creato da Marco nella console, con il solo permesso a livello di account **Create** sui dataset. Va in una variabile d'ambiente **segreta** dell'actor (`REPORT_TELEMETRY_TOKEN`).
- **Motivo**: dalla documentazione dei token con permessi limitati: "After the token creates a resource, the token has full access to that resource, regardless of its other permissions" e "a token can create and populate datasets without access to the other datasets in your account". Quindi il token crea e riempie i dataset di telemetria, ma non legge né tocca nient'altro dell'account di Marco. Se esce dal container (non dovrebbe: le variabili segrete sono cifrate e non visibili ai clienti), al massimo crea dataset.
- **Vincolo**: ogni dataset di telemetria deve essere **creato dal token stesso**. Se lo crea un altro token (per esempio a mano), il token limitato non può scriverci. Lo script di lettura usa `APIFY_TOKEN` di Marco solo per leggere e cancellare, mai per creare.
- **Alternative**: il token completo di Marco come segreto (funziona, ma se trapela dà accesso a tutto l'account); un servizio esterno con un webhook (una dipendenza in più, e costi e dati fuori da Apify).

## R3. Un dataset al mese

- **Decisione**: un dataset con nome per mese, `gmaps-report-telemetry-AAAA-MM` (il mese UTC della fine della run). L'actor lo apre con `getOrCreate(nome)` e aggiunge un elemento.
- **Motivo**: gli elementi di un dataset non si cancellano uno per uno; un dataset per mese permette di cancellare in blocco i mesi vecchi (FR-011) senza toccare quelli recenti. Gli storage con nome non scadono mai, a prescindere dal piano.
- **Alternative**: un dataset unico (non si può svuotare in parte); un key-value store con un record per run (scrittura 10 volte più cara, 0,05 $ contro 0,005 $ ogni 1.000, e l'elenco costa).

## R4. Cancellazione automatica dopo 6 mesi

- **Decisione**: un piccolo **actor privato di pulizia**, `gmaps-report-telemetry-cleanup` (cartella `actors/telemetry-cleanup/`, solo JavaScript e la libreria `apify`), avviato da una **pianificazione di Apify** il giorno 1 di ogni mese alle 03:00 (Europe/Rome). Cancella per nome i dataset dei mesi da M−6 a M−35 (M = mese corrente) con il token di telemetria limitato, che ha pieno accesso ai dataset che ha creato e a nient'altro; i mesi che non esistono si saltano. (Prima versione: elencava i dataset con il token della run, ma gli actor nuovi girano con permessi limitati e l'elenco dava 403; vedi `docs/run-reali-013.md`.) Così un record ha al massimo circa 6 mesi, e restano sempre i 5 mesi pieni precedenti più quello in corso.
- **Motivo**: è la cancellazione automatica su Apify chiesta da Marco (decisione 2 della spec). Così l'actor di pulizia non ha bisogno di permessi pieni né di elencare i dataset dell'account. Se la pulizia fallisce, la run fallita si vede nella console (e Apify può mandare la sua email di run fallita).
- **Costo**: una run al mese da 128 MB per pochi secondi, sotto 0,001 $ al mese.
- **Alternative**:
  - *Pulizia dentro ogni run del report*: niente actor in più, ma a servizio fermo i dati vecchi restano oltre i 6 mesi, e ogni run fa chiamate in più. Scartata.
  - *Stesso actor con un campo di input nascosto per la manutenzione*: un campo in più nello schema pubblico e una modalità che un cliente potrebbe avviare. Scartata.
  - *Cancellazione a mano con lo script*: resta come scorta (`--delete-expired`), non come meccanismo principale.

## R5. Run dell'operatore

- **Decisione**: `operatorRun = (APIFY_USER_ID === REPORT_TELEMETRY_OPERATOR_USER_ID)`; nel record va solo il booleano.
- **Motivo**: `APIFY_USER_ID` è "ID of the user who started the Actor" (variabili d'ambiente di Apify). Lo user id di Marco non è segreto ma non serve nel record. Senza la variabile dell'operatore il valore è `false`.

## R6. Scrittura che non blocca mai la run

- **Decisione**: `ApifyClient` separato con il token di telemetria, `maxRetries: 1`, `timeoutShortSecs: 2`, e un tetto complessivo di 5 s con `Promise.race`. Ogni errore diventa un solo `log.warning` senza token né contenuto del record. La scrittura avviene **dopo** l'addebito e dopo `Actor.fail` deciso ma prima di `Actor.exit`, nel blocco `finally` di `main.ts`.
- **Motivo**: FR-007 (report, addebiti ed esito invariati, al massimo 5 s in più). I tetti predefiniti del client (8 tentativi, 30 s) potrebbero tenere la run viva più a lungo.

## R7. Un solo record per run (FR-010)

- **Decisione**: il record si scrive una volta sola, alla fine del processo. Niente segno di avvenuta scrittura nello store della run.
- **Motivo**: se la piattaforma migra la run, il processo vecchio si ferma prima della fine e non scrive; scrive solo quello che arriva in fondo. Resta un rischio trascurabile (migrazione nei pochi ms fra scrittura e uscita). Un segno nello store della run costerebbe una scrittura nello store del cliente e lascerebbe una traccia della telemetria fra i suoi dati.

## R8. Oscuramento del testo libero

- **Decisione**: funzione pura `redact(text)` su domanda, termini di ricerca, località e stringhe delle impostazioni dei moduli: caratteri di controllo tolti; email → `[email]`; link (`http(s)://…`, `www.…`) → solo il dominio; sequenze di almeno 7 cifre con spazi, punti, trattini, parentesi e `+` iniziale → `[phone]`; poi taglio a 500 caratteri come nel riepilogo. Anni (4 cifre), CAP (5 cifre) e numeri come "1.000 recensioni" restano.
- **Motivo**: le domande servono intere per capire le classi di richieste, ma un'email o un telefono non servono a niente e sono dati personali. La soglia di 7 cifre separa i telefoni dai numeri delle domande. I segnaposto sono in inglese come il resto del record (la spec li scriveva in italiano come esempio).
- **Test**: almeno 20 casi in italiano e in inglese (SC-003), compresi numeri internazionali, numeri con spazi, email in maiuscolo, link con parametri.

## R9. Cosa serve dalla pipeline

- **Decisione**: un **registro della run** (`RunTrace`) passato nelle dipendenze, che le fasi riempiono man mano: fase corrente, codice di uscita, provenienza, qualità, composizione, rendering, addebiti, tempi. Il record si costruisce dal registro alla fine, così anche un errore imprevisto a metà ha fase e dati raccolti fino a lì.
- **Cambi piccoli al codice esistente**: `PipelineOutcome` fallito prende un `code` (oggi c'è solo la fase); `Composition` espone le **parti non coperte** (solo il testo citato dalla domanda, non il motivo scritto dall'LLM) e i **codici dei rifiuti dell'impaginazione** per tentativo, che oggi finiscono solo nel log.
- **Rischio**: la spec 012 cambia `src/compose/layout/`. Il cambio qui è un campo in più in `Composition` e una riga in `compose.ts`; se la 012 viene unita prima, si allinea con un merge.

## R10. Avviso privacy e condizioni

- **Decisione**: sezione "Privacy" nel README (in inglese, perché il README è la pagina dello Store) e una frase nella descrizione del campo `question`. Restano le condizioni standard di Apify (Standard Actor Contract): niente condizioni proprie in questa spec.
- **Motivo**: il punto 5.2.3 vieta di usare i dati personali degli input per altri scopi; il record è progettato per non contenerne (niente identificativi, oscuramento), e l'avviso lo dichiara. Condizioni proprie richiederebbero una notifica ad Apify e un testo legale: se servono, nella 010.
- **Da ricordare nella 010**: ricontrollare l'avviso prima della pubblicazione (FR-013). La 010 è su un altro branch: la nota va lì quando riparte.
