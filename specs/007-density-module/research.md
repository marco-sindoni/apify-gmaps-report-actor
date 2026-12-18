# Research: Modulo `density` (zone poco servite)

Fonti: il codice del progetto su `main` (31039a1): catalogo e modulo `leads` (`src/modules/`), composizione (`src/compose/`), renderer e mappa (`src/render/`), output (`src/output/`); le due fixture reali; prove numeriche sulle fixture fatte durante il piano (script usa e getta, risultati sotto). Nessuna dipendenza nuova.

## R1. Griglia delle zone

**Decisione**: proiezione equirettangolare locale. Latitudine di riferimento = mediana delle latitudini delle attività (dopo l'esclusione delle isolate, R3); metri per grado: 111.320 in latitudine, 111.320 · cos(lat_rif) in longitudine. Le celle sono allineate ai multipli del lato a partire dal punto (0, 0) della proiezione, quindi l'indice di una cella è `floor(x / lato)`, `floor(y / lato)`. Riferimento leggibile: colonne con lettere da ovest a est (A…Z, AA…), righe con numeri da nord a sud, contati dal rettangolo che contiene le zone con attività ("B3"). Confini della zona (`south`, `west`, `north`, `east`) riconvertiti in gradi.

**Motivo**: deterministica (stessi dati → stessa latitudine di riferimento → stesse celle), semplice e precisa entro l'1% sulle aree di una città (fino a ~100 km). L'area di una cella è esattamente lato² nella proiezione, quindi le densità per km² sono confrontabili fra zone.

**Alternative**: esagoni H3 (dipendenza nuova, riferimenti illeggibili); griglia in gradi (celle più strette verso nord, densità non confrontabili); quadtree adattivo (zone di grandezza diversa, più difficile da spiegare).

## R2. Lato automatico

**Decisione**: lati candidati 250, 500, 1.000, 2.000, 5.000, 10.000 m. Si sceglie il candidato che dà **più zone giudicabili** (zone con almeno `MIN_ZONE_PLACES` = 3 attività, R4), a parità il più piccolo; si scartano i candidati con più di `MAX_GRID_CELLS` = 2.500 celle nel rettangolo delle zone con attività. Con `cellSizeMeters` impostato (200–10.000) si usa quello, con lo stesso tetto di celle (oltre il tetto: nota `cell-size-raised` e si sale al candidato successivo).

Prove sulle fixture (zone giudicabili per lato):

| Lato | Milano | New York |
|---|---|---|
| 500 m | 3 | 10 |
| 1 km | **13** | 10 |
| 2 km | 10 | **11** |
| 5 km | 5 | 9 |
| 10 km | 4 | 7 |

Attesi: Milano 1 km (38 zone con attività, 13 giudicabili), New York 2 km (44 con attività, 11 giudicabili). I valori esatti si fissano nei test.

**Motivo**: la regola risponde alla domanda che conta per l'utente (quante zone si riescono a confrontare) e si spiega in una frase. La regola "mediana di almeno 3 attività per zona" provata in alternativa dava 10 km a New York (7 zone): troppo grossolana.

**Alternative**: numero fisso di zone per lato (non tiene conto della distribuzione); lato fisso di 1 km (inutile su aree regionali).

## R3. Attività isolate

**Decisione**: distanza di ogni attività dal punto mediano (mediana delle latitudini, mediana delle longitudini). Esclusa se la distanza supera `max(15 km, Q3 + 3 · IQR)` delle distanze, e solo se le escluse sono al massimo il 5% delle attività; oltre, nessuna esclusione (dati con più gruppi lontani, come New York). Nota `isolated-excluded` con il numero.

Prove: Milano nessuna esclusa (massimo 10,6 km dal centro); New York nessuna (massimo 27 km, ma Q3 + 3·IQR più alto). Una regola più stretta provata in alternativa (4 volte la mediana e oltre 5 km) escludeva 6 attività legittime della periferia di Milano.

**Motivo**: FR-006 con una regola robusta ai valori estremi; il tetto del 5% evita di tagliare un intero quartiere.

## R4. Punteggio delle zone poco servite

**Definizioni** (per ogni zona con attività):

- `offer` = attività della categoria cercata (tutte, se `categories` è vuoto); `context` = le altre.
- `reviewsPerPlace` = recensioni delle attività di offerta / `offer` (attività senza recensioni contano 0).
- **Modo contesto**: `categories` non vuoto e almeno il 10% delle attività dell'area fuori dalle categorie cercate. Altrimenti **modo sola domanda** (nota `no-context`).
- **Giudicabile**: `offer + context ≥ MIN_ZONE_PLACES` (3). In modo sola domanda `context` è 0, quindi servono 3 attività di offerta.

**Segnali** (0–1):

- **Domanda** `D`: se `offer ≥ 2`, `D = (clamp(log2(reviewsPerPlace / mediana_area), −2, 2) + 2) / 4`, dove `mediana_area` è la mediana di `reviewsPerPlace` sulle zone giudicabili con `offer ≥ 2` (se è 0, `D = 0,5`). Con `offer < 2` il segnale è neutro (`D = 0,5`): una sola attività non dice nulla sulla domanda (US1, scenario 3). Una zona con il doppio delle recensioni per attività della mediana ha `D = 0,75`, con il quadruplo `D = 1`.
- **Scarsità** `S` (solo modo contesto): `quota_area = offer_area / attività_area`; `quota_zona = offer / (offer + context)`; `S = clamp(1 − quota_zona / quota_area, 0, 1)`. Zona senza offerta: `S = 1` (FR-009).

**Punteggio**: modo contesto `round(100 · (0,5 · D + 0,5 · S))`; modo sola domanda `round(100 · D)`. Pesi in `src/modules/density/config.ts`. Zona **poco servita** se punteggio ≥ `UNDERSERVED_MIN` = 60.

**Motivi** (lista chiusa, FR-011), ognuno con i suoi numeri:

| Codice | Quando | Numeri |
|---|---|---|
| `noOffer` | modo contesto, `offer = 0` | `context` |
| `lowShare` | modo contesto, `S ≥ 0,5` e `offer > 0` | `offer`, `context`, `zoneShare`, `areaShare` |
| `highDemand` | `D ≥ 0,75` | `offer`, `reviewsPerPlace`, `areaMedian` |

Una zona in classifica senza motivi (punteggio basso) ha l'elenco vuoto: è nella classifica per completezza, non è poco servita.

**Ordine** (FR-012): punteggio decrescente, poi recensioni totali della zona decrescenti, poi riferimento di griglia (riga, colonna).

**Motivo**: i due segnali della spec, su scala logaritmica come la domanda del modulo `leads` (le recensioni hanno code lunghissime: a New York una zona ha 23.561 recensioni su 3 attività); mediana e non media per lo stesso motivo. Prova sulla fixture di Milano con categoria "Farmacia" a 2 km: zona 3:3 (2 ristoranti con 3.671 recensioni, nessuna farmacia) e 2:2 avrebbero `noOffer`; il centro (20124, 9 farmacie su 20) ha `S` vicino a 0.

**Alternative**: densità per km² assoluta come punteggio (premia le zone vuote perché grandi parchi o periferie); rapporto con la popolazione (D9, "Dopo"); punteggio statistico tipo z-score (poco leggibile con 10 zone).

## R5. Possibili vuoti

**Decisione**: celle senza attività dentro il rettangolo delle zone con attività, con almeno 3 dei 4 vicini (nord, sud, est, ovest) con attività. Al massimo 20, in ordine di riferimento. Nessun punteggio. Nota `possible-gaps` se ce n'è almeno uno.

**Motivo**: FR-010. Le zone d'acqua fra Staten Island, Manhattan e Queens hanno vicini vuoti e non passano la regola (US4, scenario 3); un parco in mezzo a un quartiere sì, ed è giusto segnalarlo come "da verificare".

## R6. Nome delle zone

**Decisione**: la normalizzazione della 001 aggiunge a `Place` `postalCode` e `neighborhood` (stringhe come arrivano, `null` se assenti o vuote; campi `postalCode` e `neighborhood` della riga dello scraper). Nome della zona: codice postale più frequente fra le sue attività (a parità il primo in ordine alfabetico), con " +N" se ce ne sono altri N; poi " · " e il quartiere più frequente se presente. Senza codice postale né quartiere, il nome è il riferimento di griglia. I possibili vuoti hanno solo il riferimento.

Esempi attesi: Milano "20124", "20154 +1"; New York "10309 · Charleston".

**Motivo**: FR-003. Il codice postale c'è per il 100% delle attività in entrambe le fixture; il quartiere solo a New York. Il campo città non si usa: a New York contiene a volte il distretto, a volte il quartiere.

**Testi non fidati**: nella selezione per il compositore il nome è `{ untrusted }`, come nomi e categorie di `leads`; nelle tabelle è una stringa che il renderer sottopone a escape come ogni altro valore (principio III).

## R7. Componente `ZoneMap`

**Decisione**: nuovo componente del renderer, `ZoneMap(rows, value, caption?)`:

- `rows`: una tabella intera (Query) con colonne `south`, `west`, `north`, `east`, `label`;
- `value`: nome di una colonna numerica della stessa tabella (per esempio `"score"`, `"places"`, `"offerDensity"`);
- celle colorate con una scala sequenziale a 5 classi di un solo colore (classi a intervalli uguali fra minimo e massimo, valori formattati secondo il formato della colonna), celle con valore `null` in grigio tratteggiato, legenda sotto la mappa;
- nome e valore della zona nel `<title>` della cella (passaggio del mouse) e nella didascalia al tocco, come i gruppi di `PlaceMap`;
- stessa cornice, ingrandimento e trascinamento di `PlaceMap`: la logica comune (cornice, proiezione, controlli) si sposta in un file condiviso `MapStage`.

Mappa di sfondo: `collectMaps` raccoglie anche `ZoneMap`; `mapPoints` legge, oltre a `lat`/`lng`, i quattro angoli quando la riga ha `south`/`west`/`north`/`east`, così le tessere coprono tutte le celle. Il tetto di 24 tessere resta.

Validazione dell'impaginazione (004): `ZoneMap` vuole una Query di una tabella con le quattro colonne dei confini e `value` uguale a una colonna numerica dichiarata di quella tabella; errore con l'elenco delle tabelle e delle colonne ammesse. Libreria: gruppo "Maps" con la nota d'uso; `library.json` rigenerato.

Impaginazione di riserva: per una tabella con i confini, una `ZoneMap` con la colonna indicata dalla dichiarazione (`zoneValue`, R8) al posto della `PlaceMap`.

Testi fissi nuovi (it/en): legenda ("Valore"/"Value" non serve: la legenda mostra i limiti delle classi), `zoneMap.noValue` ("zona non giudicabile" / "zone not rated"), `zoneMap.caption` per l'indicazione del lato delle zone.

**Motivo**: FR-019 con il minimo di codice nuovo: SVG come `PlaceMap`, nessuna libreria di mappe. Classi a intervalli uguali e non quantili perché con 10 zone i quantili danno classi instabili e legende con limiti ripetuti.

**Alternative**: celle disegnate da `PlaceMap` con un'opzione (un componente con due comportamenti confonde il compositore); mappa di calore continua (fuori dallo scopo della spec).

## R8. Tabelle, aggregati, metriche

**Decisione** (dettaglio in [data-model.md](./data-model.md)):

- `zones`: tutte le zone con attività; `ranking`: le giudicabili in ordine; `gaps`: i possibili vuoti; `placeZones`: zona di ogni attività (una riga per attività).
- Aggiunte compatibili a `TableDeclaration` (003/006): `zoneValue?: string` (colonna predefinita della `ZoneMap` nella riserva) e `internal?: boolean` (tabella solo per `places.json`: non descritta al compositore, non usata dalla riserva). `placeZones` è `internal` con `placeKey = id` e `placeColumns = [zone]`.
- Aggregato `byZone`: le 10 zone con più attività di offerta (`key` = riferimento, `label` = nome non fidato, `count`), per il grafico a barre della riserva e del compositore.
- Metriche e testata in data-model.

**Motivo**: FR-004, FR-005, FR-017, FR-020 con il meccanismo già esistente (`placeKey`, `summaryColumns`, `headline`), senza codice nuovo in `src/output/`.

## R9. Raccolta forse incompleta

**Decisione**: `ModuleContext` (003) riceve un campo `collection: { truncatedByLimit: number; searchLimitReached: boolean }`. `truncatedByLimit` viene dal riepilogo di qualità della 001; `searchLimitReached` è vero in modalità autonoma quando le righe ricevute dallo scraper sono almeno `maxPlaces`. La pipeline lo calcola dalla provenienza dei dati e lo passa a `compose` e da lì a `catalog.run`. Se uno dei due indica incompletezza, nota `possibly-incomplete`. In modalità dataset senza troncamento non si può sapere (assunzione della spec).

**Motivo**: FR-015. Oggi `ModuleContext` ha solo il profilo; un campo in più è un'aggiunta compatibile (`leads` lo ignora).

## R10. Impostazioni e composizione

**Decisione**: impostazioni di `density`:

- `categories`: stessa definizione di `leads` (spostata in `src/modules/shared.ts` e importata da entrambi);
- `cellSizeMeters`: intero 200–10.000, facoltativo (assente = automatico);
- `topK`: intero 1–25, predefinito 5.

La descrizione di `topK` diventa uguale nei due moduli ("Rows in the selection for the composer"), così `paramsJsonSchema` (006) produce un solo schema invece di un `anyOf`.

Domande di prova (FR-022): in `scripts/compose-eval.ts` e nei test con LLM simulato si aggiungono "dove conviene aprire una farmacia?" (Milano → `density`, `categories: ["Farmacia"]`) e "In which areas are steak houses concentrated?" (New York → `density`, `categories: ["Steak house"]`); la domanda già presente "Which neighborhood has the fewest restaurants?" passa da "fuori catalogo" a `density`. Diventano 14 domande. La prova con l'LLM vero (circa 0,005 $ di LLM più il calcolo, con `scripts/real-runs.ts`) è facoltativa e solo con l'ok di Marco.

Tetti: la descrizione del catalogo con due moduli deve restare sotto `CATALOG_TOKEN_CAP` (1.500 token stimati) e il pacchetto per il compositore sotto i tetti della 004; se il catalogo li supera, si accorciano descrizioni e domande tipiche, non si alza il tetto senza dirlo.

**Motivo**: FR-013, FR-014, FR-022; nessun cambio alle chiamate LLM.

## R11. Prestazioni

Tutto è lineare nel numero di attività (una passata per le celle, ordinamenti su al più qualche centinaio di zone) più la prova dei 6 lati candidati. Obiettivo SC-004: 2.000 attività sotto 1 s; test di prestazione accanto a quello di `leads`.
