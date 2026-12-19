# Research: Modulo `hours` (fasce orarie scoperte)

Fonti: il codice del progetto su `main` (384ec47): orari normalizzati della 001 (`src/data/types.ts`, `src/data/hours/`), catalogo e moduli `leads` e `density` (`src/modules/`), composizione (`src/compose/`), renderer (`src/render/`), output (`src/output/`); le due fixture reali; prove numeriche sulle fixture fatte durante il piano (script usa e getta, risultati sotto). Nessuna dipendenza nuova.

## R1. Quando un'attività è aperta in una fascia

**Decisione**: fascia = un'ora intera di un giorno (giorno 0 = lunedì … 6 = domenica, ora 0–23, ore locali). Minuti aperti nella fascia = somma delle sovrapposizioni fra gli intervalli del giorno e `[ora·60, ora·60 + 60)`. L'attività è aperta se i minuti sono almeno `OPEN_MINUTES` = 30. `open24h` = 60 minuti in ogni fascia del giorno; `closed` = 0. Gli intervalli che passano la mezzanotte sono già divisi fra i due giorni dalla 001 (`parseWeekHours`), quindi il modulo non li tratta a parte.

**Motivo**: la regola della maggioranza (FR-003) gestisce le mezz'ore in modo simmetrico: chi apre alle 19:30 non conta nelle 19, chi chiude alle 19:30 sì. È stabile e si spiega in una frase.

**Alternative**: "aperta a inizio ora" (chi chiude alle 13:30 non conta nelle 13, contro l'intuizione); fasce di 30 minuti (336 celle, illeggibili su telefono; esclusa dalla spec).

## R2. Base delle quote

**Decisione**: per ogni giorno e gruppo (offerta, contesto) la base è il numero di attività del gruppo con `hours` non nullo e quel giorno diverso da `unknown`. Quota = aperte / base; base 0 → quota `null`. Le attività con `hours = null` o con giorni `unknown` sono contate per la nota `hours-missing`.

**Motivo**: FR-002. Contare come chiuse le attività senza orari creerebbe fasce scoperte finte (principio II). Sulle fixture la base è 48 farmacie e 50 ristoranti a Milano, 96 ristoranti a New York, per tutti i giorni.

## R3. Fasce attive

**Decisione**: una fascia (giorno g, ora h) è attiva se la quota più alta dell'offerta all'ora h, presa su tutti i giorni, è almeno `ACTIVE_SHARE` = 0,25, oppure (in modo contesto) se la quota del contesto in (g, h) è almeno 0,25. Le fasce non attive hanno punteggio `null` e non entrano mai in classifica.

**Motivo**: FR-004 e SC-003. Con 0,25 a New York le ore 1–10 sono sempre inattive (al massimo 15 ristoranti su 96 aperti all'1 del sabato); a Milano per le farmacie le ore 0–7 sono inattive (5 farmacie su 48, quelle aperte 24 ore). Prendere il massimo su tutti i giorni fa restare attiva un'ora tipica anche nel giorno in cui l'offerta crolla (la domenica mattina), che è proprio la fascia da trovare.

**Alternative**: soglia sul solo giorno (la domenica mattina, con poche farmacie aperte, risulterebbe inattiva); fascia fissa "ore diurne 7–23" (sbagliata per bar notturni e farmacie).

## R4. Segnali e punteggio

**Decisione**:

- **calo rispetto agli altri giorni**: `day = max(0, 1 − quota(g, h) / max_g' quota(g', h))`;
- **calo rispetto al contesto** (solo in modo contesto e se la quota del contesto in (g, h) è almeno 0,25): `context = max(0, 1 − quota(g, h) / quotaContesto(g, h))`;
- **punteggio** = `round(100 · max(W.day · day, W.context · context))`, con `W = { day: 1, context: 1 }` in `config.ts`;
- **fascia scoperta** se punteggio ≥ `UNCOVERED_MIN` = 40.

Il modo contesto vale se l'utente ha indicato almeno una categoria, almeno un'attività la possiede, e le altre attività sono almeno il 10% (stessa soglia di `density`).

Punteggi sulle fixture (prova del piano, fasce attive):

| Caso | Fasce con punteggio più alto |
|---|---|
| Milano, "farmacia" | lun–ven 20–23: 56–80 (contesto); dom 8: 68, dom 9: 42 (altri giorni); dom 19–23: 51–72 |
| Milano, nessuna categoria | dom 8: 67, sab 8: 46, dom 19: 44; feriali 0–12 |
| New York, nessuna categoria | dom 22–23: 61, lun–mer 22–23: 45–57 (venerdì e sabato aprono più tardi); resto 0–19 |

**Motivo**: i due segnali descrivono due tipi di vuoto diversi (un giorno debole, un'ora in cui solo l'offerta è chiusa). Una media li diluirebbe: la domenica mattina delle farmacie (forte calo sugli altri giorni, contesto chiuso) scenderebbe a 22 e sparirebbe. Il massimo con i pesi in configurazione rispetta FR-005 (pesi fissati in un file) e lascia la taratura nei test. Il massimo degli altri giorni, invece della mediana, fa emergere anche il caso "feriali che chiudono prima del weekend", che è un'informazione utile per chi decide gli orari.

**Limite noto**: in modo contesto, categorie con orari naturalmente diversi danno fasce scoperte poco interessanti (con "ristoranti" contro le farmacie, le mattine dalle 8 alle 11 risultano scoperte). Il compositore può limitare le ore (`fromHour`, `toHour`) e il report mostra i motivi; la descrizione del modulo lo dice in una riga.

**Alternative**: media pesata 50/50 come in `density` (perde i vuoti di un solo tipo, vedi sopra); soglia 50 (a Milano senza categoria resterebbe solo la domenica alle 8); mediana degli altri giorni (non vede le chiusure anticipate nei feriali).

## R5. Unione delle fasce

**Decisione**:

1. **nello stesso giorno**: fasce scoperte consecutive diventano un intervallo `[ora inizio, ora fine)`; un intervallo che arriva alle 24 continua nelle prime ore del giorno dopo se anche quelle sono scoperte (domenica continua nel lunedì);
2. **fra giorni**: intervalli con le stesse ore in giorni consecutivi (lunedì … domenica, senza girare da domenica a lunedì) diventano un'unica fascia "giorno inizio–giorno fine, ore";
3. **numeri della fascia unita**: punteggio = media arrotondata dei punteggi delle fasce che la compongono; `openMin` = minimo delle attività aperte; `base` = massimo delle basi; quote = media; motivi = unione dei motivi delle fasce, in ordine fisso;
4. **ordine**: punteggio decrescente, poi numero di fasce orarie (più lunga prima), poi giorno e ora di inizio.

Risultato atteso sulle fixture (prova del piano):

| Caso | Classifica |
|---|---|
| Milano, "farmacia" | lun–sab 20–24 (68), dom 19–24 (64), dom 8–10 (55), sab 8–9 (47) |
| Milano, nessuna categoria | dom 8–10 (55), sab 8–9 (46), dom 19–20 (44) |
| New York, nessuna categoria | dom 22–24 (61), lun–mer 22–24 (52), gio 22–23 (45) |
| New York, "steak house" | dom 22–24 (77), mar–dom 10–12 (65), lun 10–13 (64), lun–gio 22–24 (56) |

I valori esatti si fissano nei test sulle fixture.

**Motivo**: FR-006, fasce leggibili come le scriverebbe una persona. La media come punteggio della fascia unita non premia le fasce lunghe solo perché contengono un'ora estrema.

## R6. Codifica delle fasce e nuovi formati

**Decisione**: tre nuovi valori di `NumberFormat`, gestiti da `formatNumber` in Node (segnaposto) e nella pagina (celle, legenda):

- `weekday`: intero 0–6 → nome breve del giorno con `Intl.DateTimeFormat(locale, { weekday: 'short' })` su una data fissa di riferimento (lunedì 2024-01-01);
- `hour`: intero 0–24 → ora con `Intl.DateTimeFormat(locale, { hour: 'numeric' })` (it: "20", en: "8 PM"; 24 → "24" in italiano, "12 AM" in inglese);
- `weekband`: intero `giornoInizio·1000000 + giornoFine·10000 + oraInizio·100 + oraFine` → "lun–ven 20–24", "dom 8–10", "Mon–Fri 8 PM–12 AM"; un giorno solo quando inizio = fine.

Ogni fascia scoperta ha la colonna `band` (formato `weekband`) e la colonna `label` in inglese fisso ("Mon-Fri 20-24") per il riepilogo della 006, che è in inglese e solo dati. Le metriche `topBand` (formato `weekband`) e `topScore` permettono testi come "La fascia più scoperta è {{hours.metrics.topBand}}" senza cifre scritte dall'LLM.

**Motivo**: la lingua del report si decide nella composizione (lingua della domanda), dopo l'esecuzione dei moduli: il modulo non può scrivere i nomi nella lingua giusta (FR-007). Un numero con un formato passa già da tutti i controlli della 004 e della 005 (segnaposto numerici, colonne con formato), quindi non servono eccezioni. Le cifre non entrano nei testi dell'LLM (regola delle cifre della 004).

**Alternative**: testo già tradotto dal modulo nella lingua del dataset (sbagliato quando domanda e dati sono in lingue diverse); colonne separate giorno e ora in tabella (quattro colonne invece di una, poco leggibili); nuovi tipi non numerici nei segnaposto (cambio più grande alla 004 e alla 005).

## R7. Componente `WeekGrid`

**Decisione**: `WeekGrid(rows, value, caption?)`, dove `rows` è la Query di una tabella intera con le colonne `day` e `hour` (`WEEK_GRID_COLUMNS`) e `value` è una sua colonna numerica. Una cella per riga, disposta per giorno e ora; righe fuori intervallo o duplicate ignorate e contate nella didascalia. Colori: le 5 classi di `ZONE_COLORS`; con formato `percent` classi fisse 0–20–40–60–80–100%, altrimenti 5 intervalli uguali fra minimo e massimo; `null` in grigio tratteggiato ("fascia non attiva"). Le righe con `uncovered = true`, se la colonna esiste, hanno un bordo spesso arancione e la voce "fascia scoperta" in legenda. Valore formattato, giorno e ora al passaggio del mouse (`<title>`) e al tocco (didascalia). HTML e CSS a griglia, niente SVG: su larghezza fino a 480 px la griglia si gira (7 colonne di giorni, 24 righe di ore), sopra sta in orizzontale (24 colonne, etichette delle ore ogni 3).

Nell'impaginazione di riserva, una tabella con `weekValue` viene mostrata solo come `WeekGrid` (la tabella di 168 righe non serve). La validazione della 004 rifiuta `WeekGrid` su una tabella senza `day` e `hour` o con un valore non numerico, con messaggi che elencano le alternative, come per `ZoneMap`.

**Motivo**: FR-017 e la scelta approvata con la spec. Una griglia di celle è leggibile su telefono solo girata (24 colonne su 360 px sono 13 px l'una). HTML e CSS bastano, senza dipendenze, e i colori riusano la scala di `ZoneMap` per coerenza.

**Alternative**: grafico a barre per giorno (sette grafici, nessuna vista d'insieme); grafico a linee (non c'è nella libreria e non mostra le fasce); SVG come `ZoneMap` (non serve zoom né sfondo).

## R8. Orari per attività e "chi copre"

**Decisione**: per ogni attività analizzata (tutte, non solo l'offerta, per `places.json`):

- `weeklyHours`: somma delle ore aperte nei giorni leggibili, una cifra decimale; `hoursComplete = false` se manca qualche giorno (`null` se mancano tutti);
- `sunday`: aperta almeno 30 minuti di domenica; `late`: aperta nella fascia delle 22 (`LATE_HOUR` = 22) in almeno un giorno; `allDay` (colonna; era `open24h`): almeno un giorno `open24h`;
- `bandsCovered`: numero di fasce scoperte in cui è aperta in almeno una fascia oraria.

Tabella `coverers`: le attività dell'offerta con `bandsCovered ≥ 1`, ordinate per `bandsCovered`, poi ore settimanali, poi nome e id; al massimo `MAX_COVERERS` = 50 righe. Ha `lat` e `lng`, quindi l'impaginazione di riserva la mette anche su `PlaceMap`.

**Motivo**: FR-009 e FR-010. Le 22 sono un confine "tardi" valido sia a Milano sia a New York (a Milano chiudono prima delle 22 quasi tutte le farmacie, a New York nei feriali alle 21 sono aperti circa 7 ristoranti su 10, alle 22 circa 3 su 10).

## R9. Impostazioni

**Decisione**: `categories` (lo schema condiviso di `leads` e `density`), `days` (array di giorni 0–6, vuoto = tutti), `fromHour` e `toHour` (0–24, `fromHour < toHour`, predefiniti 0 e 24), `topK` (1–25, predefinito 5). Giorni e ore limitano le fasce che possono entrare in classifica, prima dell'unione (FR-012); la griglia resta intera. I giorni sono numeri, non nomi, per non dipendere dalla lingua della domanda; la descrizione del parametro dice "0 = Monday".

**Motivo**: FR-011. Le stesse descrizioni di `categories` e `topK` degli altri moduli tengono una sola voce nello schema dell'uscita strutturata (lezione della 006).

## R10. Tetto della descrizione del catalogo

**Decisione**: `CATALOG_TOKEN_CAP` da 1.500 a 2.400 token stimati. Misura su `main` con la fixture di Milano: 1.439 in tutto, `leads` 623, `density` 734. `hours` dovrebbe stare sotto i 700. Il test della chiamata di scelta (`budget.test.ts`) verifica già il tetto di 5.000 della 004 con il catalogo completo; si aggiunge un caso con la domanda più lunga ammessa.

**Motivo**: il tetto valeva per due moduli; FR-015 e SC-004 chiedono di restare entro i tetti della 004 con tutti i moduli registrati, e il tetto della 004 che conta per l'LLM è quello della chiamata (5.000). Accorciare i testi di `leads` e `density` per stare in 1.500 toglierebbe informazioni al compositore che oggi sceglie bene (12/12 e 3/3 nelle prove reali).

**Alternative**: descrizione per modulo con tetto proprio (cambia la 003); descrizioni ridotte quando la domanda non riguarda il modulo (serve un preclassificatore, fuori scopo).

## R11. Domande di prova

**Decisione**: due domande nuove in `scripts/compose-eval.ts` (e quindi in `scripts/real-runs.ts`), con risposta simulata nei test:

- Milano: "in che orari mancano farmacie aperte?" → `hours`, categoria "Farmacia";
- New York: "When are restaurants closed late at night?" → `hours`, `fromHour` 20.

Le domande diventano 16. La prova con l'LLM vero delle due domande (circa 0,01 $ fra LLM e calcolo, run su Apify) è facoltativa e si fa solo con l'ok di Marco.
