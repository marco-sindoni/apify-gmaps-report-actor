# Ricerca – 002 Acquisizione dei dati

Fonti lette il 2026-12-13: schema di input e pagina dello Store di `compass/crawler-google-places`; documentazione Apify (classe `Actor`, `CallOptions`, `Configuration`, variabili d'ambiente, pay per event); tipi installati di `apify` 4.0.0 e `apify-client` 2.x; fixture reale `new-york-restaurants.json`.

## R1. Parametri dello scraper in modalità ricerca

- **Decisione**: input dello scraper (actor `compass/crawler-google-places`, ID `nwua9Gu5YrADL7ZDj`):

  | Parametro | Valore | Motivo |
  |---|---|---|
  | `searchStringsArray` | termini ripuliti | FR-003, FR-005 |
  | `locationQuery` | località come scritta dall'utente | FR-005 |
  | `language` | `"en"` | costituzione, vincoli tecnici |
  | `maxCrawledPlacesPerSearch` | `ceil(maxPlaces / numero di termini)` | FR-006 (il limite dello scraper è per termine) |
  | `skipClosedPlaces` | `false` | FR-007: è un filtro a pagamento (`filter-applied`, 0,001 $ a posto, il 20% del costo nella prova reale) e le chiuse erano 1 su 302; le esclude la 001 |
  | `scrapePlaceDetailPage` | `false` | FR-007 (vedi R2) |
  | `maxReviews`, `maxImages`, `maxQuestions` | `0` | FR-007 |
  | `scrapeContacts`, `scrapeDirectories`, `includeWebResults`, `scrapeTableReservationProvider`, `scrapeOrderOnline`, `scrapeImageAuthors`, `enableCompetitorAnalysis`, `scrapeReviewsPersonalData` | `false` | FR-007, niente dati personali |
  | `maximumLeadsEnrichmentRecords` | `0` | FR-007 |

  Tutti gli altri parametri restano al loro default (nessun filtro per categoria, voto o sito: filtrerebbero i dati che i moduli devono vedere).
- **Arrotondamento**: con `ceil` lo scraper può restituire fino a `numero di termini − 1` righe oltre il limite; l'actor tronca a `maxPlaces` (FR-006). Il costo in più è trascurabile e limitato; con `floor` un limite di 10 e 3 termini darebbe 9 righe, cioè meno di quanto chiesto.
- **Alternative**: un run per termine (più semplice da limitare, ma N avvii e N dataset da unire); `customGeolocation` con raggio (escluso dalla specifica).

## R2. Pagina di dettaglio non necessaria

- **Decisione**: `scrapePlaceDetailPage: false`.
- **Motivazione**: nella run reale di New York i campi che richiedono la pagina di dettaglio (`imageCategories`, `popularTimesHistogram`, `peopleAlsoSearch`, `reviewsTags`) sono vuoti in tutte le 100 righe, quindi la pagina di dettaglio era spenta; eppure i campi che servono ai moduli MVP ci sono: `openingHours` 96%, `reviewsDistribution` 99%, `additionalInfo` 91%, e la 001 la accetta. Accenderla è un add-on a pagamento ("additional place details") che non serve.

## R3. Chi paga lo scraping

- **Decisione**: lo scraper viene lanciato con `Actor.call` e il token della run (`APIFY_TOKEN`), quindi gira sull'account dell'utente che ha lanciato l'actor, che ne paga gli eventi (da 1,50 $ ogni 1.000 posti secondo il piano Apify dell'utente). Nessun `token` diverso.
- **Motivazione**: la documentazione dice che `Actor.call` usa l'account dell'utente corrente, determinato da `APIFY_TOKEN`, e che quel token appartiene all'utente che ha avviato la run. Che anche gli eventi pay-per-event dello scraper finiscano sull'utente è una deduzione: la documentazione non lo dice in modo esplicito.
- **Verifica**: alla prima run reale (quickstart, SC-004) si controlla nella fatturazione quale account paga lo scraper. La verifica completa con un secondo account è il requisito T4 (spec 010).

## R4. Interruzione e tempo massimo

- **Decisione**: `Actor.call(..., { abortWithParent: true, timeout: <secondi> })`.
  - `abortWithParent` interrompe lo scraper quando la nostra run viene interrotta normalmente o termina con `Actor.exit`/`Actor.fail` (FR-009). Limite noto: un'interruzione forzata, un timeout o un crash della nostra run lasciano lo scraper attivo; non c'è modo di intercettarli dal codice.
  - `timeout` = `min(SCRAPER_MAX_SECS, secondi rimasti − SAFETY_MARGIN_SECS)`, con i secondi rimasti da `Actor.configuration.timeoutAt` (variabile `ACTOR_TIMEOUT_AT`; assente in locale ⇒ si usa `SCRAPER_MAX_SECS`). Valori iniziali: `SCRAPER_MAX_SECS = 900` (15 minuti), `SAFETY_MARGIN_SECS = 120`. Se il tempo disponibile è sotto `MIN_SCRAPER_SECS = 60`, l'actor non lancia lo scraper e termina con un messaggio che chiede un timeout più lungo.
- **Esito**: `Actor.call` restituisce la run; si considera riuscita solo con `status === 'SUCCEEDED'`. Gli altri stati (`FAILED`, `TIMED-OUT`, `ABORTED`) diventano un errore `scraper-failed` con stato e ID (FR-008). Un'eccezione all'avvio (actor non trovato, credito esaurito, permessi) diventa `scraper-start-failed` con il messaggio della piattaforma.
- **Alternativa**: gestire a mano l'evento `aborting` con `Actor.abort(runId)`. Scartata: `abortWithParent` fa la stessa cosa nell'SDK installato (4.0.0, `child_run_tracker`).

## R5. Lettura dei dati

- **Decisione**: sia il dataset prodotto dallo scraper sia quello indicato dall'utente si leggono con `Actor.apifyClient.dataset(id)`:
  - `get()` restituisce `undefined` se il dataset non esiste o non è accessibile ⇒ errore `dataset-not-found` (FR-011), senza dover interpretare codici d'errore HTTP;
  - `listItems({ limit })` legge le prime righe, nell'ordine del dataset, fino al tetto.
- **Tetti**: modalità ricerca `maxPlaces` (FR-006); modalità dataset `min(2 × maxPlaces, 2000)` (FR-010).
- **Alternativa**: `Actor.openDataset(id)`. Scartata: in locale apre lo storage emulato invece di quello di Apify, e non distingue bene "non trovato" da "vuoto".

## R6. Origine dei dati in modalità dataset

- **Decisione**: termini e lingua si ricavano dai valori distinti di `searchString` e `language` nelle righe lette (nella fixture di New York: `restaurant`, `steakhouse`; `en`). Se le righe non li hanno, l'origine li omette. La località non si ricava: le righe non la contengono in forma affidabile.

## R7. Separazione dalla piattaforma per i test

- **Decisione**: l'acquisizione dipende da un'interfaccia `ApifyGateway` (avvia lo scraper, legge un dataset, legge i metadati di un dataset, tempo rimasto). L'implementazione reale usa l'SDK; i test usano un finto gateway che serve le fixture reali e registra le chiamate.
- **Motivazione**: principio IV (nessuna rete nei test); permette di verificare che negli errori d'input lo scraper non venga mai chiamato (SC-003) e che l'acquisizione non tocchi mai l'addebito (FR-014: il gateway non ha metodi di addebito).

## R8. Messaggi d'errore dell'input

- **Decisione**: gli errori di Zod vengono tradotti in un messaggio unico e leggibile in inglese (per esempio `"location" is required when "searchTerms" is given, e.g. "Bergamo, Italy".`), invece dell'errore grezzo che oggi `main.ts` passa ad `Actor.fail`.
- **Motivazione**: SC-005, un agente deve correggersi dal solo messaggio.
