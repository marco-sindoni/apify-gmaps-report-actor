# Ricerca – 003 Catalogo dei moduli e modulo `leads`

Fonti: spec 001 e 002 (tipi `Place`, `QualityReport`, `ModuleAvailability`), spike 001 (OpenUI, `get_report_data`), fixture reali di Milano e New York, prototipo del punteggio eseguito sulle due fixture il 2026-12-13, documentazione di Zod 4 (`z.toJSONSchema`).

## R1. Forma del punteggio

- **Decisione**: punteggio intero 0–100.

  ```
  domanda D = min(1, log10(1 + recensioni) / log10(1 + 1000))     // recensioni assenti = 0
  lacune  G = min(1, somma dei pesi delle lacune trovate / 60)
  punteggio = round(100 × (0,5 × D + 0,5 × G)) − 15 se possibile catena   (minimo 0)
  ```

  Pesi: nessun sito 40, scheda non rivendicata 30, voto basso con molte recensioni 25, orari assenti 15, nessun telefono 15. Con un sottoinsieme di lacune (impostazione `gaps`) contano solo quelle selezionate.
- **Motivazione**: il logaritmo attenua la domanda (FR-012): 10 recensioni valgono 0,35, 100 valgono 0,67, 1.000 o più valgono 1. La saturazione a 60 fa sì che "nessun sito" da solo valga già due terzi e che due lacune forti valgano il massimo, così un'attività con molta domanda e una lacuna supera una con quattro lacune e quasi nessuna domanda (US1, scenario 1). La somma pesata è spiegabile in una riga nel report.
- **Verifica sul prototipo**:
  - Milano: 40 lead. "Ristorante Bosco Verticale" (1.287 recensioni, senza sito) ha 83 ed è 5º; "Farmacia Municipale 5" (4 recensioni, 4 lacune) ha 55 ed è 23ª.
  - I primi quattro di Milano sono farmacie senza sito e con voto basso, fra cui due "Farmacia Boots": catena non riconosciuta perché i nomi sono diversi (limite dichiarato nella spec).
  - New York: 24 lead. In testa ci sono "Hongdae Korean restaurant" (773, senza sito) e "The Ranch" (70, senza sito e non rivendicata), entrambi a 81.
  - SC-002 vale per costruzione: con le stesse lacune, 100 recensioni (D = 0,67) contro 9 (D = 0,33) danno almeno 17 punti di distacco, più dei 15 della riduzione per le catene.
- **Alternative scartate**: prodotto domanda × lacune (azzera i lead senza recensioni, che la spec vuole comunque elencati); percentile delle recensioni dentro il dataset (il punteggio della stessa attività cambierebbe da un dataset all'altro); pesi appresi (non ci sono dati di esito).

## R2. Soglie del voto basso e catene

- **Decisione**: voto basso = voto < 4,0 con almeno 20 recensioni (valori della spec). Catena = stesso nome dopo minuscole, spazi compressi e `trim`, presente almeno 2 volte fra le attività normalizzate (non solo fra i lead). Tutte le soglie in `src/modules/leads/config.ts`.
- **Motivazione**: con meno di 20 recensioni il voto è rumoroso. Il nome esatto è l'unico segnale affidabile nei dati: lo stesso dominio del sito non serve, perché i lead più interessanti non hanno un sito. Sulle fixture l'euristica trova solo Dunkin' ×3 (New York).
- **Alternative**: prefisso comune del nome (darebbe falsi positivi come "Farmacia …" e "Ristorante …"); elenco di marchi noti (da mantenere, e dipende dal paese).

## R3. Filtro per categoria e testi estratti

- **Decisione**: l'impostazione `categories` confronta, senza distinguere maiuscole e minuscole, la categoria principale e quelle aggiuntive. Un valore che non corrisponde a nessuna attività non è un errore: dà la nota `no-matching-category` (US3, scenario 3).
- **Conflitto tra FR-004 e FR-017**: i nomi delle categorie sono testo estratto da Google. La descrizione per il compositore quindi non li elenca (FR-004). Il compositore li riceverà dalla 004 come elenco marcato come non fidato, insieme al profilo, oppure li scriverà a partire dalla domanda dell'utente. Il controllo "tra quelle presenti nel dataset" di FR-017 diventa la nota sul risultato vuoto, non un rifiuto. È la lettura più vicina alla spec che rispetta il principio III.
- **Alternative**: rifiutare le categorie sconosciute (contraddirebbe US3.3); includere le categorie nella descrizione (violerebbe FR-004).

## R4. Stima dei token per i tetti

- **Decisione**: nessun tokenizer fra le dipendenze. La dimensione si stima con `ceil(caratteri del JSON / 3)`, una stima prudente, perché JSON e testo inglese stanno di solito tra 3,5 e 4 caratteri per token. I tetti iniziali sono 1.500 token per la descrizione del catalogo e 2.000 token per il pacchetto del compositore di ogni esecuzione di modulo. I test verificano entrambi.
- **Motivazione**: il tetto vero all'invio è della 004 (A1.2), con i conteggi del modello. Qui basta una garanzia di dimensione deterministica e senza dipendenze. Il conteggio esatto lo farà la 004, se servirà.
- **Alternative**: aggiungere un tokenizer (dipendenza pesante e legata a un modello solo).

## R5. Schemi delle impostazioni per l'LLM

- **Decisione**: ogni modulo dichiara le impostazioni come schema Zod 4. La descrizione per il compositore le espone in una forma compatta, generata da `z.toJSONSchema` e ridotta a tipo, enum, minimo, massimo, predefinito e descrizione. La validazione delle richieste usa lo stesso schema in modalità `strict`, quindi le chiavi sconosciute vengono rifiutate.
- **Motivazione**: una sola fonte per il tipo TypeScript, la validazione e la descrizione (principio V). `toJSONSchema` è già in Zod 4, senza dipendenze nuove.
- **Alternative**: descrizioni scritte a mano (si disallineano dallo schema).

## R6. Nomi dei risultati e dati per riferimento

- **Decisione**: ogni esecuzione ha un `runId`, che per la prima esecuzione di un modulo è il suo id, per esempio `leads`. Per le esecuzioni successive il compositore indica un nome con `as`, nel formato `^[a-z][A-Za-z0-9]{0,31}$`, che dev'essere unico nella run. Le chiavi sono:
  - `<runId>.<tabella>` per le tabelle (`leads.all`);
  - `<runId>.metrics` per l'oggetto delle metriche, con le singole metriche come `<runId>.metrics.<nome>` (`leads.metrics.withoutWebsite`);
  - `<runId>.byGap` e `<runId>.byCategory` per gli aggregati.

  Un `ResultStore` raccoglie i risultati, risponde a `has(key)` e `get(key)` e restituisce l'elenco delle chiavi: è ciò che servirà `get_report_data` (O8) e che userà il controllo di O9.
- **Motivazione**: è la forma che lo spike 001 ha già provato (`Query("get_report_data", {key: "leads"})`, poi `leads.rows.title`). Chiavi piatte e prevedibili rendono semplice il controllo.

## R7. Marcatura dei testi non fidati

- **Decisione**: nella selezione per il compositore i testi estratti hanno la forma `{ untrusted: "<testo>" }` (tipo `UntrustedText`), mai una stringa semplice. Nelle tabelle per il report i testi restano stringhe, perché li mostra il renderer con escape (O6, spec 005), non l'LLM.
- **Motivazione**: la marcatura si vede nel tipo, quindi la 004 non può dimenticarla. Come delimitarla nel prompt (tag, blocchi) è una scelta della 004.

## R8. Etichette delle lacune e note

- **Decisione**: le lacune sono codici chiusi (`noWebsite`, `unclaimed`, `noPhone`, `noHours`, `lowRating`) con un'etichetta inglese fissa e i valori numerici separati (`{ code: 'lowRating', label: 'Low rating with many reviews', values: { rating: 3.4, reviewsCount: 124 } }`). Anche le note sono codici chiusi con un messaggio in inglese generato dal codice: `no-leads`, `no-matching-category`, `all-filtered-out`, `gap-not-evaluable`.
- **Motivazione**: le etichette vengono dal codice (FR-016). I numeri vanno formattati nella lingua del report dalla 005. Il codice è inglese come i messaggi della 001 e della 002, e le traduzioni sono della 005 e della 014.

## R9. Canale di contatto

- **Decisione**: `contact` vale `phone` se c'è il telefono, altrimenti `website` se c'è il sito, altrimenti `none`. Il telefono viene prima perché chi vende servizi alle attività senza sito chiama, e chi non ha un sito non ha nemmeno un modulo di contatto.

## R10. Pipeline

- **Decisione**: in `main.ts`, dopo la validazione, `runDefaultModules(catalog, places, quality)` esegue ogni modulo registrato ed eseguibile con le impostazioni predefinite e scrive nel log `{ runId, leads, notes }`. I risultati non vengono ancora salvati: la scrittura degli output è della spec 006. Il collegamento serve a provare il catalogo sui dati reali e a tenere `main.ts` allineato alle fasi.
