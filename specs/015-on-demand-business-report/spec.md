# Feature Specification: Report sull'andamento dell'actor a richiesta

**Feature Branch**: `claude/project-thread-c6n698` (cartella `specs/015-on-demand-business-report`)

**Created**: 2026-12-20

**Status**: Approved (2026-12-20)

**Input**: User description: "Riesci a prepararmi un report da Insights? Ci sono le API? Mi piacerebbe avere un report implementato e potertelo chiedere a richiesta. Fammi capire se ci sono costi." Scelta di Marco (2026-12-20): piccola spec con uno script e una pagina.

## Contesto

L'actor è pubblicato sullo Store dal 2026-12-20. Marco vuole sapere come va (quanti utenti, quante run, quanto rende, cosa chiedono i clienti, cosa fallisce) senza aprire la console da PC, e vuole chiederlo in chat quando gli serve, ricevendo una pagina leggibile sul telefono.

Fatti verificati il 2026-12-20:

- La sezione **Insights** della console Apify (Analytics: ricavi, costi, profitto, utenti paganti e gratuiti, tasso di successo, funnel; Payouts) **non ha un'API pubblica**. Le metriche di Analytics si possono solo **esportare a mano in JSON** dalla console. L'API interna della console richiede la sessione di login: non è ufficiale e questa spec non la usa.
- L'**API pubblica** di Apify, con il token dell'operatore, dà gratis: le statistiche dell'actor (utenti totali e a 7, 30 e 90 giorni, run totali, run degli ultimi 30 giorni per esito, recensioni e voto, preferiti, ultima run), i prezzi attuali degli eventi per fascia, e i consumi del mese dell'account di Marco.
- La **telemetria** della spec 013 è già leggibile gratis con `scripts/telemetry-report.ts`: per ogni run esito, fase e motivo di rifiuto, moduli, lingua, domanda oscurata, attività analizzate, eventi addebitati e costo LLM. Le run dell'operatore sono marcate e si escludono.

Attori: l'**operatore** (Marco: chiede il report in chat e lo legge sul telefono), **Claude** (esegue lo script su richiesta e pubblica la pagina come artifact privato), la **piattaforma Apify** (fonte dei dati, in sola lettura).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Marco chiede il report in chat e lo legge sul telefono (Priority: P1)

Marco scrive in chat "fammi il report di dicembre". Pochi minuti dopo riceve il link a una pagina in italiano, leggibile sul telefono, con in alto i numeri chiave del periodo (utenti, run dei clienti, quota riuscite, ricavo stimato) e sotto le sezioni di dettaglio.

**Why this priority**: è la richiesta di Marco. Senza la pagina a richiesta il resto non serve.

**Independent Test**: con dati finti (statistiche e telemetria da file) lo script produce una pagina con tutte le sezioni; aperta in un browser con viewport da telefono non ha scorrimento orizzontale e i numeri chiave stanno nella prima schermata.

**Acceptance Scenarios**:

1. **Given** il token dell'operatore e un mese con run dei clienti, **When** si lancia lo script per quel mese, **Then** esce una pagina HTML autonoma con numeri chiave, statistiche dello Store, run dei clienti, ricavi stimati, domande e costi, e un riepilogo testuale breve.
2. **Given** la pagina, **When** Marco la apre dal telefono, **Then** la legge senza zoom né scorrimento orizzontale, e le tabelle lunghe vanno a capo o scorrono dentro la loro sezione.
3. **Given** Marco chiede il report in chat, **When** Claude lo genera, **Then** lo pubblica come artifact privato e risponde con il link e due o tre righe sui fatti principali.

---

### User Story 2 - Ricavi: stimati sempre, esatti quando c'è l'export di Insights (Priority: P1)

Senza nient'altro, il report stima il ricavo dagli eventi addebitati registrati dalla telemetria per i prezzi delle fasce, e mostra la quota di Marco (80% dopo la commissione di Apify) come intervallo tra il prezzo più basso e quello più alto, perché la telemetria non sa a quale fascia appartiene il cliente. Se Marco passa il file JSON esportato da Insights > Analytics, il report mostra invece ricavi, costi e profitto esatti di Apify e indica la stima solo come confronto.

**Why this priority**: il ricavo è la domanda principale sull'andamento, e l'unica fonte esatta non ha API.

**Independent Test**: con eventi finti (es. 3 report e 139 attività) e i prezzi attuali, la stima è calcolata nel codice e coincide con il calcolo a mano; con un export di esempio i valori esatti sostituiscono la stima.

**Acceptance Scenarios**:

1. **Given** 3 eventi report e 139 eventi place-analyzed nel periodo, **When** non c'è l'export, **Then** il ricavo lordo stimato va da 3 × 0,03 + 139 × 0,0016 a 3 × 0,05 + 139 × 0,002 dollari, la quota di Marco è l'80% di quei valori, ed è scritto chiaramente che è una stima.
2. **Given** l'export JSON di Insights per il periodo, **When** si lancia lo script con quel file, **Then** la sezione ricavi mostra i valori esatti dell'export (ricavi, costi della piattaforma, profitto) e la stima compare solo come confronto.
3. **Given** un export di un periodo diverso o in un formato non riconosciuto, **When** si lancia lo script, **Then** il report esce lo stesso con la stima e una nota che l'export è stato ignorato e perché.

---

### User Story 3 - Cosa funziona e cosa chiedono i clienti (Priority: P2)

Marco vuole vedere nello stesso report gli esiti delle run dei clienti (riuscite, rifiutate, in errore, con i motivi), i moduli scelti, le lingue, l'impaginazione standard o generata, e l'elenco delle domande con le parti non coperte, come già fa il riepilogo della telemetria.

**Why this priority**: è già disponibile in markdown (spec 013); qui va solo portato nella pagina da telefono.

**Independent Test**: con i record di telemetria della fixture, le tabelle della pagina coincidono con quelle del riepilogo markdown esistente.

**Acceptance Scenarios**:

1. **Given** record con run dell'operatore e dei clienti, **When** si genera il report, **Then** contano solo le run dei clienti, e il numero di run dell'operatore escluse è indicato.
2. **Given** domande con testo ostile (markup, istruzioni), **When** si genera il report, **Then** il testo è mostrato come dato, con l'HTML neutralizzato.

---

### User Story 4 - Confronto con il periodo precedente (Priority: P3)

Accanto ai numeri chiave il report mostra la variazione rispetto al periodo precedente della stessa durata (es. dicembre contro novembre), quando la telemetria di quel periodo esiste.

**Why this priority**: utile per vedere la tendenza, ma il primo mese non ha confronto.

**Independent Test**: con due mesi di record finti, le variazioni calcolate coincidono con il calcolo a mano; senza il mese precedente compare "nessun confronto".

**Acceptance Scenarios**:

1. **Given** record di novembre e dicembre, **When** si genera il report di dicembre, **Then** run dei clienti, quota riuscite e ricavo stimato mostrano la variazione rispetto a novembre.

### Edge Cases

- **Nessuna run dei clienti nel periodo**: il report esce con le statistiche dello Store e una nota "nessuna run dei clienti", senza dividere per zero.
- **Token mancante o senza permessi**: lo script si ferma con un messaggio chiaro, senza pagina parziale.
- **Statistiche dello Store e telemetria non coincidono** (es. gli utenti dello Store contano anche chi ha solo provato; la telemetria non registra le run se il cliente l'ha disattivata in futuro o se la scrittura è fallita): il report mostra entrambe le fonti con la loro etichetta, senza fonderle.
- **Run di test di Marco da un secondo account**: per la telemetria sono run di clienti; il report non può distinguerle e lo dice in una nota quando il periodo contiene giorni indicati come test (opzione per escludere un intervallo di date, vedi FR-010).
- **Prezzi cambiati nel periodo**: la stima usa i prezzi attuali e lo dice; i valori esatti vengono solo dall'export.
- **Telemetria spenta o dataset del mese assente**: le sezioni dalla telemetria mostrano "dati non disponibili", il resto del report esce lo stesso.
- **Consumi dell'account di Marco**: comprendono anche le sue prove e gli attori di supporto; sono mostrati come "spesa del tuo account", non come costo per cliente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Il report si genera con un comando dell'operatore che riceve il periodo (mese iniziale e finale, default il mese corrente) e, facoltativi, il file dell'export di Insights e un file di record di telemetria al posto della lettura online.
- **FR-002**: Il comando fa **solo letture** su Apify con il token dell'operatore: statistiche e prezzi dell'actor pubblico, consumi del mese dell'account, dataset di telemetria del periodo. Non avvia run, non scrive né cancella niente, non chiama nessun LLM.
- **FR-003**: Il comando produce una **pagina HTML autonoma** in italiano (nessuna risorsa esterna, nessuno script di terze parti), pensata per il telefono, e un **riepilogo markdown** breve con gli stessi numeri chiave.
- **FR-004**: La pagina contiene, nell'ordine: numeri chiave del periodo; statistiche dello Store (utenti totali e a 7/30/90 giorni, run totali e degli ultimi 30 giorni per esito, voto e recensioni, preferiti, ultima run); run dei clienti dalla telemetria (esiti, motivi di rifiuto ed errore, run per giorno, moduli, lingue, impaginazione, attività analizzate in media); ricavi; costi (costo LLM medio e massimo per run, spesa del mese dell'account); domande dei clienti con parti non coperte; fonti, data e ora di generazione e limiti dei dati.
- **FR-005**: Ogni numero è **calcolato nel codice** dai dati letti; ogni sezione indica la sua fonte (Store, telemetria, export di Insights, consumi dell'account).
- **FR-006**: Il **ricavo stimato** è la somma degli eventi addebitati del periodo per i prezzi attuali delle fasce, mostrata come intervallo tra la fascia più economica e la più cara, con la quota dell'operatore al netto della commissione di Apify letta dai prezzi dell'actor. È sempre etichettato come stima.
- **FR-007**: Se viene passato un **export di Insights** riconosciuto e relativo al periodo, la sezione ricavi mostra i suoi valori esatti (ricavi, costi della piattaforma, profitto, utenti paganti e gratuiti se presenti) e la stima solo come confronto; altrimenti la stima resta e una nota spiega perché l'export è stato ignorato.
- **FR-008**: Le run dell'operatore sono escluse dai conteggi dei clienti e il loro numero è mostrato.
- **FR-009**: Tutto il testo che viene dai dati (domande, nomi di moduli, codici) è **neutralizzato** prima di finire nella pagina; le domande sono già oscurate dalla telemetria e restano mostrate come dato.
- **FR-010**: Il comando accetta un intervallo di date da escludere (es. i giorni dei test di addebito) e lo indica nella pagina.
- **FR-011**: Quando esiste la telemetria del periodo precedente della stessa durata, i numeri chiave mostrano la variazione rispetto a quel periodo.
- **FR-012**: La pagina non contiene token, ID di run, dataset o storage dei clienti, link alle loro risorse né dati delle attività.
- **FR-014** (aggiunta del 2026-12-27, richiesta di Marco): il report copre tutti gli actor pubblici dell'operatore, oggi Google Maps Market Report e Meta Ads Competitor Report. Numeri chiave in alto come totale di tutti gli actor, poi le sezioni di FR-004 per ciascun actor con i suoi numeri chiave, la sua telemetria (`meta-ads-report-telemetry-AAAA-MM` per Meta Ads) e i suoi prezzi; consumi dell'account una volta sola, perché sono dell'account. Si può limitare il report a un actor.
- **FR-013**: Su richiesta in chat Claude esegue il comando dal cloud, pubblica la pagina come **artifact privato** e risponde con il link e un riepilogo di poche righe; la procedura è scritta nella documentazione per sviluppatori in modo che qualunque nuovo thread la possa seguire.

### Key Entities

- **Periodo**: mese iniziale e finale, più eventuali giorni esclusi.
- **Statistiche dello Store**: istantanea delle statistiche pubbliche dell'actor al momento della generazione (non riferite al periodo, tranne le finestre a 7/30/90 giorni).
- **Record di telemetria**: quelli della spec 013, schema v1.
- **Export di Insights**: file JSON scaricato a mano da Marco dalla console; facoltativo.
- **Report**: pagina HTML e riepilogo markdown, con data di generazione e fonti.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Da quando Marco chiede il report in chat a quando riceve il link passano meno di 5 minuti.
- **SC-002**: Generare il report non usa LLM e costa su Apify meno di 0,001 $ (solo letture; vedi research R2 del piano).
- **SC-003**: Su un telefono la pagina non ha scorrimento orizzontale e i numeri chiave stanno nella prima schermata.
- **SC-004**: Ogni numero del report coincide con il calcolo a mano sugli stessi dati di prova, e ogni sezione dichiara la sua fonte.
- **SC-005**: Con l'export di Insights, ricavi e profitto mostrati coincidono con quelli della console per lo stesso periodo.
- **SC-006**: Una domanda con markup ostile nei dati di prova appare come testo e non cambia la pagina.

## Assumptions

- Il report è uno strumento dell'**operatore**, fuori dall'actor: non cambia le run dei clienti, i prezzi né il README pubblico.
- La generazione automatica a calendario (es. ogni 1° del mese) è **fuori da questa spec**; si può aggiungere dopo con un'attività pianificata.
- L'esportazione da Insights resta manuale finché Apify non offre un'API; il formato dell'export va ricavato da un file di esempio che Marco scaricherà dalla console (serve prima dell'implementazione della US2 esatta; la stima non ne dipende).
- La quota dell'operatore è l'80% del ricavo degli eventi (commissione di Apify del 20%, letta dai prezzi dell'actor); i costi della piattaforma per le run dei clienti paganti sono noti solo dall'export.
- Il cloud raggiunge `api.apify.com` con il token dell'operatore (verificato il 2026-12-20).
- Il testo dei report e dei documenti è in italiano; il codice in inglese, come da regole del progetto.
