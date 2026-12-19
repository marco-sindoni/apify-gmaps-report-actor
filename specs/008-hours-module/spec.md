# Feature Specification: Modulo `hours` (fasce orarie scoperte)

**Feature Branch**: `claude/project-thread-dzhoh7` (cartella `specs/008-hours-module`)

**Created**: 2026-12-19

**Status**: Approved (2026-12-19, con le due scelte: griglia della settimana come nuovo componente; orari di consegna e asporto fuori dalla 008)

**Input**: User description: "Spec 008: modulo `hours` (fasce orarie scoperte) per il report Google Maps. Requisiti A2, A1.1, A1.3–A1.5, D6 (parser degli orari, già fatto nella 001), A5 (niente orari di affluenza); costituzione principi I, II, III, IV, V. Dati reali: Milano 100 attività (50 farmacie e 50 ristoranti, orari leggibili per il 98%), New York 98 ristoranti (orari leggibili per il 98%, orari di consegna e asporto per 39)."

## User Scenarios & Testing *(mandatory)*

Gli attori sono quelli della 003 e della 007: l'**utente dell'actor** (chi apre o espande un'attività locale, chi vende servizi alle attività, chi studia un mercato; oppure un agente AI che lavora per loro), il **compositore** (spec 004, sceglie e imposta i moduli) e il **renderer** (spec 005, mostra tabelle, grafici e mappe per riferimento). Il modulo riceve le attività normalizzate e il riepilogo di qualità della 001, che ha già letto gli orari settimanali (fasce doppie, mezzanotte, chiuso, 24 ore, giorni in italiano e inglese).

**Cosa vuol dire "fascia oraria scoperta" con questi dati.** I dati dicono in quali ore della settimana ogni attività dichiara di essere aperta; non dicono quanta gente cerca un servizio a una certa ora (gli orari di affluenza sono vuoti nei dati reali, requisito A5). Il modulo quindi non misura il bisogno assoluto: confronta le ore della settimana tra loro, con due segnali calcolati dal codice:

- **Calo rispetto agli altri giorni**: alla stessa ora, in un giorno sono aperte molte meno attività della categoria cercata che negli altri giorni (per esempio a Milano la domenica alle 9 sono aperte 27 farmacie su 48, nei feriali 48).
- **Calo rispetto al contesto** (solo se il dataset ha anche altre categorie e l'utente ne ha indicata una): a quell'ora le altre attività della zona sono aperte, la categoria cercata quasi no (per esempio a Milano il giovedì alle 21 sono aperti 50 ristoranti su 50 e 11 farmacie su 48).

Le ore in cui quasi nessuna attività è aperta, né della categoria cercata né del contesto (per esempio le 4 del mattino), non sono "scoperte": sono ore di chiusura normale e il modulo non le propone. Il report lo dice sempre in chiaro: le fasce sono "scoperte rispetto al resto della settimana e alle altre attività, secondo gli orari dichiarati su Google Maps".

### User Story 1 - Fasce scoperte in ordine, con i motivi (Priority: P1)

Chi vuole aprire una farmacia o un ristorante, o allungare gli orari della propria attività, chiede "in quali orari manca offerta?". L'actor conta per ogni ora della settimana quante attività della categoria cercata sono aperte, trova le fasce in cui l'offerta cala rispetto agli altri giorni o al contesto, le unisce in fasce leggibili ("domenica 8–13", "da lunedì a venerdì 20–24") e le ordina dalla più scoperta alla meno scoperta, con un punteggio e i motivi in parole semplici ("27 farmacie aperte su 48, contro 48 negli altri giorni alla stessa ora"; "50 ristoranti aperti su 50 e 11 farmacie su 48").

**Why this priority**: è la domanda di valore del modulo (requisito A2, "fasce scoperte") e il caso d'uso più chiaro per chi apre un'attività o decide gli orari.

**Independent Test**: si esegue il modulo sulle fixture reali di Milano e New York e si verifica che i conteggi per ora coincidano con un calcolo indipendente, che le fasce in classifica rispettino l'ordine del punteggio, che ognuna riporti i suoi motivi e i numeri da cui derivano, e che due esecuzioni sugli stessi dati diano lo stesso risultato.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano con la categoria cercata "farmacia", **When** il modulo viene eseguito, **Then** la sera dei feriali dopo le 20 e la domenica mattina sono in classifica, con i motivi "calo rispetto al contesto" e "calo rispetto agli altri giorni", e le ore fra le 9 e le 19 dei feriali, in cui sono aperte quasi tutte le farmacie, non lo sono.
2. **Given** la fixture di New York senza categorie indicate (una sola famiglia di attività, i ristoranti), **When** il modulo viene eseguito, **Then** usa il solo calo rispetto agli altri giorni e il report dichiara che il confronto con altre categorie non era possibile.
3. **Given** ore in cui sono chiuse quasi tutte le attività, sia della categoria cercata sia del contesto (notte fonda), **When** il modulo viene eseguito, **Then** quelle ore non entrano mai in classifica.
4. **Given** ore consecutive dello stesso giorno tutte scoperte, e la stessa fascia scoperta in più giorni, **When** il modulo compone la classifica, **Then** le unisce in una fascia sola con un nome leggibile (giorni e ore di inizio e fine), invece di elencare ogni singola ora.
5. **Given** gli stessi dati, **When** il modulo viene eseguito due volte, **Then** conteggi, fasce, punteggi, ordine e motivi sono identici; a parità di punteggio l'ordine è stabile e documentato.

---

### User Story 2 - La settimana a colpo d'occhio (Priority: P1)

Chi studia un mercato vuole vedere quando sono aperte le attività: "a che ora chiudono i ristoranti?", "quante farmacie sono aperte la domenica?". Il modulo restituisce per ogni giorno e ora il numero e la quota di attività aperte, e il report può mostrare la settimana come una griglia di 7 giorni per 24 ore colorata secondo la quota di attività aperte, con le fasce scoperte evidenziate.

**Why this priority**: la griglia della settimana è la base del punteggio della US1 e risponde da sola alle domande più frequenti sugli orari; è il modo più immediato di leggerli.

**Independent Test**: sulle due fixture si verifica che ogni cella della griglia abbia il conteggio atteso, che le quote usino come base le sole attività con orari leggibili per quel giorno, e che il report di prova mostri la griglia con la legenda, senza rete.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano con la categoria "farmacia", **When** il modulo viene eseguito, **Then** la cella "domenica, 9–10" riporta le farmacie aperte e la quota sul totale delle farmacie con orari leggibili, e la cella "mercoledì, 10–11" riporta tutte le farmacie aperte.
2. **Given** il report di una run con il modulo `hours`, **When** l'utente apre la griglia della settimana, **Then** vede le celle colorate secondo una scala con legenda, il valore della cella al passaggio o al tocco, e le fasce scoperte distinte dalle altre.
3. **Given** un telefono in verticale, **When** l'utente apre la griglia, **Then** la griglia resta leggibile (giorni e ore riconoscibili) senza scorrere in orizzontale oltre la larghezza della griglia stessa.

---

### User Story 3 - Chi copre le fasce scoperte (Priority: P2)

Chi apre un'attività vuole sapere chi è già aperto nelle fasce scoperte (i concorrenti diretti in quell'orario); chi vende servizi alle attività vuole sapere chi è aperto la domenica o la sera tardi. Il modulo restituisce per ogni attività della categoria cercata le ore di apertura settimanali, se apre la domenica, se apre la sera tardi, se è aperta 24 ore su 24, e in quante delle fasce scoperte è aperta.

**Why this priority**: completa la risposta della US1 con i nomi, ma la classifica delle fasce è utile anche senza.

**Independent Test**: sulla fixture di Milano si verifica che le farmacie aperte 24 ore risultino aperte in tutte le fasce scoperte e che le ore settimanali di alcune attività scelte coincidano con il calcolo fatto a mano dai loro orari.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano con la categoria "farmacia", **When** il modulo viene eseguito, **Then** le farmacie aperte 24 ore su 24 compaiono come aperte in ogni fascia scoperta e in cima alla tabella "chi copre le fasce scoperte".
2. **Given** un'attività con orari leggibili solo per alcuni giorni, **When** il modulo calcola le sue ore settimanali, **Then** il valore è segnato come incompleto invece di contare come chiusi i giorni non leggibili.
3. **Given** una run con `hours`, **When** si legge il dettaglio `places.json` (spec 006), **Then** ogni attività analizzata ha le sue ore settimanali e gli indicatori domenica, sera e 24 ore.

---

### User Story 4 - Analisi impostata sulla domanda dell'utente (Priority: P2)

L'utente chiede qualcosa di preciso: "farmacie aperte la domenica", "ristoranti dopo le 22", "le 3 fasce più scoperte". Il compositore traduce la domanda in impostazioni del modulo: categorie cercate, giorni e ore da considerare, numero di fasce nella selezione.

**Why this priority**: rende il report una risposta alla domanda, ma il modulo è già utile con le impostazioni predefinite.

**Independent Test**: sulla fixture di Milano si esegue il modulo con un filtro di categoria, con un intervallo di giorni e con un intervallo di ore, verificando ogni volta griglia e classifica attese calcolate indipendentemente.

**Acceptance Scenarios**:

1. **Given** la fixture di Milano e le categorie cercate "farmacia", **When** il modulo viene eseguito, **Then** l'offerta conta solo le farmacie (categoria principale o aggiuntiva, senza distinzione di maiuscole, regola di `leads` e `density`) e il contesto conta tutte le altre attività.
2. **Given** le ore 20–24 come intervallo da considerare, **When** il modulo viene eseguito, **Then** la classifica contiene solo fasce in quell'intervallo e la griglia mostra comunque tutta la settimana, con l'intervallo indicato.
3. **Given** categorie che nessuna attività possiede, **When** il modulo viene eseguito, **Then** non produce classifica e il report lo dice con una nota, invece di dichiarare scoperta tutta la settimana.
4. **Given** un'impostazione fuori intervallo (per esempio l'ora 25), **When** il catalogo la controlla, **Then** la rifiuta indicando i valori ammessi (regola della 003).

---

### User Story 5 - Limiti dichiarati, mai conclusioni sbagliate in silenzio (Priority: P2)

Gli orari di Google Maps possono essere vecchi, mancanti o scritti in modi che il parser non legge; non comprendono festività e chiusure straordinarie. L'utente deve sapere quanto fidarsi del risultato.

**Why this priority**: un report che indica come "da coprire" una fascia solo perché molti orari mancano fa perdere fiducia nel prodotto (principio II: niente report sbagliati in silenzio).

**Independent Test**: si eseguono casi costruiti (molte attività senza orari, giorni non leggibili, tutte le attività aperte 24 ore, poche attività) e si verificano le note e l'assenza di classifiche non giustificate.

**Acceptance Scenarios**:

1. **Given** attività senza orari o con giorni non leggibili, **When** il modulo viene eseguito, **Then** sono escluse dai conteggi dei giorni che mancano (non contano come chiuse) e una nota dice quante sono.
2. **Given** meno del minimo di attività con orari leggibili per l'analisi, **When** il modulo viene eseguito, **Then** non produce classifica e il report lo spiega con una nota.
3. **Given** tutte le attività della categoria cercata aperte 24 ore su 24 o con gli stessi orari tutti i giorni, **When** il modulo viene eseguito, **Then** la classifica è vuota e il report dice che non ci sono fasce scoperte, invece di inventarne.
4. **Given** qualsiasi report che mostra la classifica delle fasce scoperte, **When** l'utente lo legge, **Then** trova la nota che gli orari sono quelli dichiarati su Google Maps, abituali, senza festività né affluenza.

---

### User Story 6 - Integrazione nel catalogo e nel report (Priority: P1)

Il modulo si registra nel catalogo della 003 come `leads` e `density`: il compositore lo vede con descrizione, domande tipiche, impostazioni, tabelle e metriche; viene eseguito fra i moduli predefiniti quando l'utente non fa domande; i suoi risultati vanno nel riepilogo e nel dettaglio della 006.

**Why this priority**: senza integrazione il modulo non arriva nel report.

**Independent Test**: run completa della pipeline nei test (LLM simulato) con una domanda sugli orari: il compositore simulato sceglie `hours`, il report mostra classifica e griglia della settimana, il riepilogo contiene le metriche di testata e le prime fasce, `places.json` riporta le ore settimanali di ogni attività.

**Acceptance Scenarios**:

1. **Given** un dataset con orari leggibili per almeno il 50% delle attività (soglia già fissata dalla 001) e in una lingua supportata, **When** il catalogo produce la descrizione per il compositore, **Then** `hours` è eseguibile, con impostazioni, tabelle e metriche e nessuna riga di dati.
2. **Given** la domanda "in che orari mancano farmacie aperte a Milano?", **When** il compositore (simulato nei test) sceglie i moduli, **Then** sceglie `hours` con la categoria "farmacia", e l'impaginazione di riserva costruita dal codice mostra classifica, griglia della settimana e motivi.
3. **Given** nessuna domanda, **When** la pipeline esegue i moduli predefiniti, **Then** esegue anche `hours` con le impostazioni predefinite.
4. **Given** una run riuscita con `hours`, **When** si leggono gli output della 006, **Then** il riepilogo ha le metriche di testata del modulo e le prime fasce della classifica, e `places.json` ha per ogni attività le ore settimanali e gli indicatori.

### Edge Cases

- **Orari a cavallo della mezzanotte** (per esempio 18:00–02:00): le ore dopo la mezzanotte contano nel giorno successivo, come già risolto dalla 001; la fascia "sabato 22 – domenica 2" resta una fascia sola se scoperta.
- **Attività aperte 24 ore**: contano come aperte in tutte le ore del giorno indicato.
- **Mezz'ore** (per esempio apertura alle 19:30): un'attività conta come aperta in un'ora se è aperta per la maggior parte di quell'ora; la regola esatta è fissata nel piano e uguale per tutte le attività.
- **Orari di servizio** (pranzo e cena, consegna, asporto, presenti nei dati come orari aggiuntivi): fuori da questa specifica; il modulo usa gli orari di apertura principali (vedi Assumptions).
- **Giorno ripetuto negli orari** (già contato dalla 001, vale l'ultimo): nessun trattamento in più.
- **Attività chiusa tutta la settimana negli orari** (tutti i giorni "chiuso"): conta come chiusa in ogni ora; le chiuse definitivamente o temporaneamente sono già escluse dalla 001.
- **Dataset su più fusi orari** (per esempio città diverse): gli orari sono locali di ogni attività e il modulo li confronta come ore locali; il report non converte fusi.
- **Nomi delle attività** nella tabella "chi copre le fasce scoperte": sono dati non fidati, marcati come tali verso il compositore e sottoposti a escape nel report (principio III).
- **Due esecuzioni del modulo nella stessa run** (per esempio farmacie e parafarmacie, o feriali e festivi): ammesse con nomi di esecuzione diversi (regola della 003).

## Requirements *(mandatory)*

### Functional Requirements

**Griglia della settimana**

- **FR-001**: Il modulo DEVE dividere la settimana in 168 fasce di un'ora (7 giorni per 24 ore, ore locali delle attività) e contare per ognuna le attività della categoria cercata aperte (offerta) e le altre attività aperte (contesto).
- **FR-002**: Per ogni fascia la base delle quote DEVE essere il numero di attività con orari leggibili per quel giorno; le attività senza orari o con quel giorno non leggibile NON DEVONO contare né come aperte né come chiuse.
- **FR-003**: Un'attività DEVE contare come aperta in una fascia secondo una regola unica fissata nel piano (aperta per la maggior parte dell'ora); gli orari dopo la mezzanotte contano nel giorno successivo e le attività aperte 24 ore contano in tutte le fasce del giorno.

**Fasce scoperte**

- **FR-004**: Il modulo DEVE considerare solo le fasce "attive", in cui la categoria cercata o il contesto hanno almeno una quota minima di attività aperte in almeno un giorno della settimana alla stessa ora, con soglia fissata nel piano; le altre (chiusura normale, per esempio la notte fonda) NON DEVONO mai entrare in classifica.
- **FR-005**: Il modulo DEVE calcolare per ogni fascia attiva un punteggio 0–100 di "fascia scoperta" che combina, con pesi fissati in un file di configurazione: il calo della quota di offerta aperta rispetto alla stessa ora negli altri giorni, e, quando il dataset ha anche altre categorie e l'utente ne ha indicata una, il calo della quota di offerta aperta rispetto alla quota del contesto aperto nella stessa fascia.
- **FR-006**: Una fascia è scoperta se il punteggio raggiunge una soglia fissata nel piano. Le fasce scoperte consecutive dello stesso giorno DEVONO essere unite, e fasce con le stesse ore in giorni consecutivi DEVONO essere unite in una sola fascia con un intervallo di giorni (per esempio "lun–ven 20–24"), con punteggio e numeri della fascia unita calcolati con una regola documentata nel piano.
- **FR-007**: Ogni fascia in classifica DEVE riportare un nome leggibile (giorni e ore), i motivi del punteggio come codici di una lista chiusa con testi fissi, e i numeri da cui derivano (offerta aperta e totale, quota nella stessa ora degli altri giorni, quota del contesto), così che il report e il compositore possano spiegarli senza scrivere numeri (principio I). Il nome DEVE essere scritto nella lingua del report.
- **FR-008**: A parità di punteggio l'ordine DEVE essere stabile e documentato (per esempio fascia più lunga, poi giorno e ora di inizio).

**Attività**

- **FR-009**: Per ogni attività analizzata il modulo DEVE calcolare: ore di apertura settimanali (segnate come incomplete se mancano giorni leggibili), apertura la domenica, apertura la sera tardi (soglia oraria fissata nel piano), apertura 24 ore su 24 in almeno un giorno, e numero di fasce scoperte in cui è aperta.
- **FR-010**: Il modulo DEVE produrre la tabella "chi copre le fasce scoperte": le attività della categoria cercata aperte in almeno una fascia scoperta, ordinate per numero di fasce coperte. Questi dati per attività vanno anche nel dettaglio `places.json` (spec 006).

**Impostazioni**

- **FR-011**: Le impostazioni del modulo DEVONO avere valori predefiniti, così che un'esecuzione senza impostazioni sia valida (regola della 003): categorie cercate (vuoto = tutte le attività sono offerta), giorni da considerare (predefinito: tutti), intervallo di ore da considerare (predefinito: tutte le ore attive), numero di fasce nella selezione per il compositore.
- **FR-012**: Il filtro di categoria DEVE seguire la regola di `leads` e `density`: categoria principale o aggiuntiva, senza distinzione di maiuscole. Giorni e ore da considerare limitano solo la classifica, non la griglia della settimana.

**Note e limiti**

- **FR-013**: Il modulo DEVE produrre note con codici di una lista chiusa almeno per: confronto con altre categorie non possibile; nessuna attività della categoria cercata; troppo poche attività con orari leggibili per una classifica; attività senza orari o con giorni non leggibili escluse dai conteggi (con il numero); nessuna fascia scoperta; orari dichiarati e abituali, senza festività né affluenza.
- **FR-014**: La nota sugli orari dichiarati e abituali DEVE comparire in ogni report che mostra la classifica delle fasce scoperte.

**Catalogo, report e output**

- **FR-015**: Il modulo DEVE registrarsi nel catalogo della 003 con titolo, descrizione, domande tipiche, campi richiesti (orari leggibili), impostazioni, tabelle (griglia della settimana, classifica delle fasce scoperte, chi copre le fasce scoperte, dati orari di ogni attività), aggregati, metriche con il loro formato e fino a quattro metriche di testata (per esempio quota aperta la domenica, quota aperta la sera tardi, attività aperte 24 ore, numero di fasce scoperte); la disponibilità segue la regola già presente nella 001 (orari leggibili per almeno il 50% delle attività, lingua italiana o inglese).
- **FR-016**: La selezione per il compositore DEVE contenere solo le prime fasce della classifica con nome, punteggio, motivi e numeri aggregati; nessuna riga di attività (principio I).
- **FR-017**: Il report DEVE poter mostrare la griglia della settimana (7 giorni per 24 ore) con le celle colorate per un valore numerico della tabella della griglia (attività aperte o quota aperta), con legenda, valore della cella al passaggio o al tocco, fasce scoperte evidenziate, giorni e ore nella lingua del report, leggibile anche su telefono. Il nuovo elemento DEVE entrare nella libreria di componenti ammessi per l'impaginazione (spec 004) e nell'impaginazione di riserva costruita dal codice.
- **FR-018**: Il riepilogo della 006 DEVE includere le metriche di testata del modulo e le prime righe della classifica con i soli campi chiave; il dettaglio DEVE includere i dati orari di ogni attività.
- **FR-019**: L'esecuzione del modulo DEVE essere pura e deterministica, senza rete, senza LLM e senza addebiti (regola della 003); gli eventi a pagamento della 006 non cambiano.
- **FR-020**: Le domande di prova della composizione (spec 004) DEVONO includere almeno due domande sugli orari, una per fixture, con la scelta attesa `hours`, verificate con l'LLM simulato; la prova con l'LLM vero si fa solo con l'ok di Marco.

### Key Entities

- **Fascia oraria**: un'ora di un giorno della settimana, con offerta aperta, contesto aperto, basi delle quote, attività o meno, e, se attiva, punteggio e motivi.
- **Fascia scoperta**: una o più fasce orarie scoperte unite (stesso giorno consecutive, o stesse ore in giorni consecutivi), con nome leggibile, posizione in classifica, punteggio, motivi e numeri.
- **Orari di un'attività**: ore settimanali (con indicazione di completezza), domenica, sera tardi, 24 ore, fasce scoperte coperte.
- **Impostazioni di `hours`**: categorie cercate, giorni e ore da considerare, numero di fasce nella selezione.
- **Motivo**: codice di una lista chiusa con testo fisso e numeri di riferimento.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sulle due fixture reali, il 100% delle celle della griglia della settimana coincide con un conteggio indipendente fatto dagli orari normalizzati; due esecuzioni danno risultati identici.
- **SC-002**: Su casi costruiti con risposta nota (categoria chiusa la domenica e aperta gli altri giorni, categoria chiusa la sera mentre il contesto è aperto, tutte le attività aperte 24 ore, molti orari mancanti, poche attività) il modulo dà la classifica, le fasce unite e le note attese nel 100% dei casi.
- **SC-003**: Nessuna fascia in cui quasi tutte le attività, della categoria e del contesto, sono chiuse compare mai in classifica, in tutti i test; sulla fixture di Milano con la categoria "farmacia" la sera dei feriali e la domenica mattina sono fra le prime fasce.
- **SC-004**: Il modulo analizza 2.000 attività in meno di un secondo su un computer comune e la sua descrizione per il compositore resta entro i tetti di token della 004 con tutti i moduli registrati.
- **SC-005**: Con l'LLM simulato, le domande di prova sugli orari portano alla scelta di `hours` e a un report che mostra classifica e griglia della settimana senza impaginazione di riserva; con l'impaginazione di riserva la griglia c'è comunque.
- **SC-006**: Nei report di prova delle due fixture la griglia della settimana si vede nel browser senza rete, con legenda leggibile su telefono e computer, e ogni nome di attività estratto dai dati è sottoposto a escape.

## Assumptions

- **Niente affluenza**: gli orari di affluenza ("popular times") sono vuoti nei dati reali (A5); il modulo misura solo differenze fra ore della settimana e fra categorie, sugli orari dichiarati, e lo dichiara (FR-014).
- **Orari abituali**: Google Maps dà gli orari settimanali abituali; festività, ferie e chiusure straordinarie non sono nei dati che usiamo e il report non ne tiene conto.
- **Orari di servizio esclusi**: consegna, asporto, pranzo e cena (orari aggiuntivi, presenti a New York per 39 ristoranti su 98 e a Milano per 6 attività) restano fuori da questa specifica e vanno fra i requisiti "Dopo"; il modulo usa gli orari di apertura principali, gli unici presenti per quasi tutte le attività.
- **Fasce di un'ora**: l'ora è il dettaglio più fine che il report può mostrare in modo leggibile su telefono (168 celle); le mezz'ore degli orari sono gestite dalla regola di FR-003. Nessuna impostazione per fasce più corte.
- **Nessun incrocio con le zone**: "dove manca una farmacia aperta la sera" (zone per fascia oraria) richiede di incrociare `hours` e `density`; resta fra i requisiti "Dopo". Il compositore può comunque mettere i due moduli nello stesso report.
- **Categorie cercate**: come nella 007, i termini di ricerca dell'utente sono un buon valore per le categorie cercate, ma la scelta resta al compositore.
- **Griglia della settimana**: è un nuovo componente del renderer (spec 005), limitato a celle colorate con legenda e fasce evidenziate; niente grafici a linee. I testi fissi (giorni, ore) sono in italiano o inglese come gli altri testi del report.
- **Parser degli orari**: è quello della 001 (D6), già provato su 106 formati reali di Milano e sugli orari AM/PM di New York; questa specifica non lo cambia, salvo correzioni di casi trovati durante i test, che diventano casi di test (principio IV).
- **Valori numerici** (regola dell'ora aperta, soglia delle fasce attive, soglia di fascia scoperta, soglia della sera tardi, minimo di attività, pesi del punteggio): fissati nel piano e in un file di configurazione, verificati sulle due fixture.
- **Nessun costo nuovo**: il modulo non chiama servizi esterni né l'LLM; il prezzo per evento della 006 non cambia. Nessuna run reale a pagamento è necessaria per questa specifica; la prova facoltativa con l'LLM vero delle nuove domande (pochi centesimi) si fa solo con l'ok di Marco.
