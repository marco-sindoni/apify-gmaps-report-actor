# Research: Modulo generico `explore` (filtra, raggruppa, ordina)

Fonti: il codice del progetto su `main` dopo la 008 (f6f35c9): catalogo e moduli `leads`, `density`, `hours` (`src/modules/`), disponibilità dei moduli (`src/data/profile.ts`), composizione (`src/compose/`), renderer e traduzioni dei testi fissi (`src/render/labels.ts`, `src/render/module-notes.ts`, `src/compose/layout/fallback-texts.ts`), output (`src/output/`); le due fixture reali; misure fatte durante il piano con uno script usa e getta (risultati sotto). Nessuna dipendenza nuova.

## R1. Nome, posto nel codice, disponibilità

**Decisione**: modulo `explore` in `src/modules/explore/`, con la stessa forma degli altri (`index.ts`, `params.ts`, `schema.ts`, `config.ts` e file piccoli e puri per filtri, gruppi e ordinamento). `explore` entra in `MODULE_IDS` (001) e in `MVP_MODULES` (003). In `computeModules` (001) è sempre `{ available: true }`: usa solo nome, categoria e coordinate, che la 001 garantisce per ogni attività accettata.

**Motivo**: FR-014 e scelta approvata sul nome. I campi facoltativi (voto, recensioni, sito, telefono, scheda, orari, CAP, quartiere) non rendono il modulo indisponibile: i loro limiti diventano note (R6).

## R2. Filtri

**Decisione**: impostazioni piatte (la descrizione delle impostazioni per il compositore legge solo il primo livello, `describeParams`), tutte combinate in "e":

| Impostazione | Significato | Dato mancante |
|---|---|---|
| `categories` | schema condiviso con `leads`/`density`/`hours` (principale o aggiuntiva, senza maiuscole) | — |
| `excludeCategories` | come sopra, esclude | — |
| `ratingAtLeast`, `ratingBelow` | voto ≥ e voto < (1–5) | `rating` nullo → esclusa e contata |
| `reviewsAtLeast`, `reviewsBelow` | recensioni ≥ e < (0–100.000) | `reviewsCount` nullo → esclusa e contata |
| `has`, `lacks` | elenchi di `website`, `phone`, `hours`, `claimed` | `unclaimed` nullo → esclusa e contata |
| `postalCodes`, `neighborhoods` | uguaglianza dopo `trim`, minuscole e spazi ridotti | valore nullo → esclusa (non passa) |
| `nameContains` | sottostringa del nome senza maiuscole né accenti (NFD), 2–40 caratteri | — |

I nomi "atLeast/below" dicono da soli se il limite è incluso: "voto sotto 4" è `ratingBelow: 4`, senza ambiguità per l'LLM. Intervalli vuoti (`ratingAtLeast ≥ ratingBelow`), lo stesso campo in `has` e `lacks`, e categorie sia incluse sia escluse sono rifiutati dallo schema (`superRefine`), quindi dal catalogo con il messaggio dei valori ammessi (FR-003).

Sito, telefono e orari nulli contano come "assenti", come in `leads`. Se però la 001 dice che un campo non è stato raccolto per nessuna attività (copertura 0), il filtro su quel campo non viene applicato e la nota `field-not-collected` lo dice: "senza sito" su un dataset senza siti terrebbe tutto, ed è la stessa regola della lacuna non valutabile di `leads`.

La verifica delle categorie della 004 (`select/check.ts`), che oggi controlla e riscrive solo `categories`, si estende a `excludeCategories`.

**Alternative**: filtri come elenco di condizioni `{campo, operatore, valore}` (più flessibile ma è proprio la "formula libera" che la spec esclude, e lo schema dell'uscita strutturata diventerebbe ambiguo); `minRating`/`maxRating` (non dice se 4 è incluso).

## R3. Raggruppamento

**Decisione**: `groupBy` fra `category` (predefinito), `postalCode`, `neighborhood`, `ratingBand`, `reviewsBand`, `website`, `phone`, `claimed`, `none` (elenco di attività). Per un'esecuzione senza impostazioni vale `category`, così il risultato predefinito sono le attività per categoria principale (FR-014).

- **Testo estratto** (categoria principale, CAP, quartiere): chiave = valore normalizzato (minuscole, spazi ridotti), etichetta = la grafia più frequente, sempre `{ untrusted }`.
- **Fasce fisse** (`config.ts`): voto `<3`, `3–3,9`, `4–4,4`, `4,5–5`; recensioni `0`, `1–9`, `10–99`, `100–999`, `1.000+`. Ogni fascia ha un codice (`ratingBelow3`, `rating3`, `rating4`, `rating45`, `reviews0`, …) e un'etichetta inglese; la pagina mostra quella della lingua del report (R9).
- **Sì/No** (`website`, `phone`, `claimed`): codici `yes`/`no`.
- **Senza valore**: gruppo `notGiven` ("non indicato"). Nota `group-field-sparse` quando supera il 20% delle attività trovate. Nei dati reali il quartiere manca per tutte le attività di Milano e per 1 di New York; il CAP per 0 e 1.

Indicatori per gruppo (FR-005): `count`, `share` (sul totale trovato), `avgRating` (media dei voti noti, 2 decimali), `totalReviews`, `medianReviews` (sui valori noti), `websiteShare`, `claimedShare` (sui valori noti). Un indicatore senza valori nel gruppo è `null`. Ogni riga ha `fewPlaces = count < FEW_PLACES` (3).

`minGroupSize` (1–100, predefinito 1) toglie i gruppi più piccoli con la nota `small-groups-excluded`. Oltre `MAX_GROUPS` = 30 gruppi, i restanti diventano la riga `others` con indicatori ricalcolati sulle loro attività e nota `groups-merged`. `notGiven` e `others` stanno sempre in fondo, in quest'ordine, fuori dalla classifica.

**Motivo**: FR-004–FR-008. 30 gruppi bastano per i dati reali (24 CAP a Milano, 40 a New York, 37 categorie a New York) e tengono leggibili tabella e grafico.

**Alternative**: raggruppare anche per categorie aggiuntive (un'attività in più gruppi: i conteggi non si sommerebbero più al totale, SC-002); fasce di voto calcolate sui dati (diverse a ogni run, non confrontabili).

## R4. Ordinamento ed elenco

**Decisione**: `sortBy` facoltativo. Con gruppi: `count`, `avgRating`, `totalReviews`, `medianReviews`, `websiteShare`, `claimedShare`, `name` (predefinito `count`). Senza gruppi: `rating`, `reviews`, `name` (predefinito `reviews`). Un ordinamento del caso sbagliato è rifiutato con l'elenco di quelli ammessi (FR-009). `order` è `desc` (predefinito) o `asc`; con `name` vale l'ordine alfabetico e `desc` lo inverte.

Valori `null` sempre in fondo, in qualunque verso. Spareggio: gruppi per numero di attività decrescente, recensioni totali decrescenti, etichetta (`localeCompare` con locale fisso `en`), chiave; attività per recensioni decrescenti, nome, identificativo.

Senza gruppi la tabella `places` contiene tutte le attività trovate, ordinate, con `rank`, nome e categoria `{ untrusted }`, voto, recensioni, `website`/`phone`/`claimed` come booleani, CAP e quartiere `{ untrusted }`, `lat`, `lng`, `mapsUrl`. Con `lat` e `lng` la mappa a cluster della 005 la disegna senza modifiche (FR-010).

## R5. Tabelle, aggregati, metriche, selezione

**Decisione**:

- tabelle `groups` e `places`: una delle due è sempre vuota (dipende da `groupBy`); dichiarate con il nuovo flag `emptyByDesign` (R8);
- tabella interna `matches`, una riga per ogni attività analizzata: `{ placeId, matched, rank }`, solo per `places.json` (FR-020);
- aggregato `byGroup` `{ key, label, count }` nello stesso ordine di `groups`: lo usa il grafico della riserva;
- metriche: `placesAnalyzed`, `matchedPlaces`, `matchedShare`, `avgRating`, `medianReviews`, `groupCount`, `missingExcluded`; testata: `matchedPlaces`, `matchedShare`, `avgRating`, `groupCount`;
- selezione: le prime `topK` righe della tabella non vuota, con i soli campi chiave (gruppi: `rank`, `label`, `count`, `share`, `avgRating`, `totalReviews`; attività: `rank`, `name`, `category`, `rating`, `reviewsCount`) e testi estratti `{ untrusted }` (FR-018).

## R6. Note

**Decisione**: codici chiusi, messaggio inglese con `values` per la traduzione (meccanismo della 008): `no-match`, `missing-values` (attività escluse per dato mancante, per campo), `field-not-collected`, `group-field-sparse`, `small-groups-excluded`, `groups-merged`, `few-places`, `collection-incomplete` (stessa condizione della 007: `searchLimitReached` o `truncatedByLimit > 0`). Ordine fisso. Le traduzioni italiane vanno in `MODULE_NOTE_TEXTS.it.explore`; il test della 008 che pretende la traduzione di ogni codice copre anche `explore` (FR-012, FR-013, FR-013a).

## R7. Compositore

**Decisione**:

- `ModuleMeta` guadagna `inDefaultReport?: boolean` (predefinito `true`); `explore` lo mette a `false` e `runDefaultModules` lo salta (FR-016). Senza domanda la composizione resta identica a oggi.
- La descrizione di `explore` per il compositore dice in due frasi che è il ripiego per domande semplici che nessun altro modulo copre e che non sostituisce `leads`, `density` e `hours`. La regola 4 del prompt della scelta guadagna mezza frase: "use `explore` only for parts that no other module answers and that are a filter, a grouping or a sort" (FR-015).
- Le impostazioni usate sono già segnaposto (`explore.params.reviewsAtLeast`), quindi i testi possono citare i filtri senza cifre.

## R8. Impaginazione di riserva

**Decisione**:

- `TableDeclaration` guadagna `emptyByDesign?: boolean`: la riserva salta una tabella così dichiarata quando non ha righe. Senza questo la riserva mostrerebbe sempre una tabella vuota (la riserva oggi disegna ogni tabella dichiarata).
- Con gruppi: indicatori di testata, grafico a barre di `byGroup` (numero di attività per gruppo, nell'ordine scelto), tabella `groups`. Senza gruppi: indicatori, tabella `places` e mappa a cluster (già automatica per le tabelle con `lat`/`lng`).
- Titoli, intestazioni delle colonne e titolo dell'aggregato in italiano e inglese in `fallback-texts.ts`.

**Scostamento da FR-019 da approvare**: la spec chiede "un grafico a barre dell'indicatore usato per ordinare". Gli aggregati del catalogo hanno solo conteggi, e un grafico con il valore dell'ordinamento richiederebbe una colonna con formato diverso a ogni run (voto, conteggio, quota). La riserva mostra quindi il **numero di attività per gruppo, nell'ordine dell'indicatore scelto**; la tabella accanto mostra il valore. L'LLM, nell'impaginazione normale, può comunque disegnare il grafico di qualsiasi colonna di `groups`.

## R9. Testi nella lingua del report

**Decisione** (regola di Marco, FR-013a):

- etichette di fasce, `yes`/`no`, `notGiven`, `others`: righe con `code` ed etichetta inglese, tradotte da `localizeLabels` con `FIXED_LABELS` (aggiunta dei nuovi codici, it/en). In italiano le fasce usano la virgola decimale ("4–4,4").
- booleani nelle celle delle tabelle (`website`, `phone`, `claimed`): oggi la pagina li scrive `true`/`false` in ogni lingua (riguarda anche la colonna `allDay` di `hours`). Correzione generica: la pagina scrive "Sì"/"No" o "Yes"/"No" secondo la lingua del report.
- note: R6. Riepilogo JSON e `places.json` restano in inglese.

## R10. Tetti di token

Misure su `main` dopo la 008, fixture di Milano, con un prototipo delle impostazioni di R2 registrato nel catalogo:

| Misura | Oggi (3 moduli) | Con `explore` | Tetto attuale |
|---|---|---|---|
| Descrizione del catalogo | 2.251 | 3.204 | 2.400 |
| Chiamata di scelta (40 categorie) | 4.032 | 5.107 | 5.000 |
| Schema dell'uscita strutturata (fuori dal tetto) | 671 | 1.143 | — |

**Decisione**: descrizioni compatte (metriche e impostazioni in poche parole, obiettivo ≤ 900 token per `explore`); `CATALOG_TOKEN_CAP` da 2.400 a 3.300 e `SELECT_INPUT_CAP` da 5.000 a 6.000, così la scelta resta sotto il tetto con l'elenco completo delle 40 categorie, senza riduzione (FR-017). Un test misura la chiamata di scelta sulle due fixture.

**Costo**: circa 1.500 token in più in ingresso per report (descrizione e schema), cioè circa 0,00015 $ con il modello principale (0,10 $ per milione di token in ingresso). Il dato va nella 010.

**Alternative**: lasciare i tetti e far scattare la riduzione delle categorie (peggiora la scelta proprio quando la domanda nomina una categoria); togliere filtri (CAP, quartieri, nome) per stare nei tetti (perde le domande più comuni).

## R11. Output

**Decisione**: nessuna modifica alla 006. `summaryColumns` per `groups` (`rank`, `label`, `count`, `avgRating`) e `places` (`rank`, `name`, `category`, `rating`, `reviewsCount`); la tabella vuota dà una voce `rows: []` nel riepilogo, come già succede per un risultato vuoto degli altri moduli. `matches` con `placeKey: placeId` e `placeColumns: [matched, rank]` va in `places.json` sotto il nome dell'esecuzione (FR-020). Gli eventi a pagamento non cambiano (FR-021).

## R12. Domande di prova

**Decisione**: quattro domande nuove (da 16 a 20), con risposte dell'LLM simulato nei test:

| # | Fixture | Domanda | Scelta attesa |
|---|---|---|---|
| 17 | Milano | quante farmacie ci sono per CAP? | `explore`, Farmacia, `groupBy: postalCode` (18 CAP) |
| 18 | New York | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | `explore`, `groupBy: none`, `reviewsAtLeast: 1000`, `ratingBelow: 4.5`, `sortBy: reviews` (10 attività) |
| 19 | Milano | farmacie senza sito web, e quante farmacie ci sono per CAP | `leads` (Farmacia, noWebsite) + `explore` (Farmacia, per CAP) |
| 20 | New York | Who should I call first to sell a website? | `leads`, non `explore` (controllo) |

La domanda 11 ("Which neighborhood has the fewest restaurants?") oggi attende `density`; con `explore` anche "per quartiere, ordine crescente" è una risposta letterale e corretta. L'attesa diventa "`density` o `explore` per quartiere".

La prova con l'LLM vero (domande 11 e 17–20, circa 0,01 $) è facoltativa e solo con l'ok di Marco.
