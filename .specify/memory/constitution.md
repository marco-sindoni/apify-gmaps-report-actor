# Google Maps Market Report – Costituzione

Actor Apify che trasforma i dati del Google Maps Scraper (compass) in un report interattivo a UI generativa (OpenUI): zone poco servite, priorità dei lead, fasce orarie scoperte. Requisiti di dettaglio: `docs/requisiti.md`.

## Principi fondamentali

### I. Calcolo nel codice, LLM sul minimo (NON NEGOZIABILE)

- Ogni numero (conteggio, media, mediana, punteggio, cluster, classifica) è calcolato dal codice in modo deterministico.
- L'LLM non riceve mai le righe complete del dataset: solo il profilo dei campi, gli aggregati e le selezioni (top-K).
- Ogni chiamata LLM ha un tetto di token in ingresso, controllato dal codice prima dell'invio.
- Lo schema UI generato dall'LLM punta ai dati per riferimento (es. `data="leads.all"`), non li ricopia.
- I numeri nei testi generati passano da segnaposto (es. `{{metrics.avgRating}}`) risolti dal renderer: nessun numero nel report è scritto dall'LLM.
- Le chiamate LLM per riga (es. classificare testi) usano un modello economico, a blocchi, e restituiscono solo etichette strutturate.
- Token e costo di ogni chiamata LLM vengono registrati.

### II. Validare prima, addebitare dopo

- All'avvio l'actor valida un campione del dataset (schema minimo Google Maps) e calcola la copertura dei campi.
- Un dataset incompatibile viene respinto con un messaggio chiaro e senza alcun evento a pagamento.
- I moduli di analisi si eseguono solo se i campi che richiedono hanno copertura sufficiente; altrimenti il report lo dichiara.
- La validazione vale anche quando l'actor lancia lo scraper da sé: gli aggiornamenti dello scraper non devono produrre report sbagliati in silenzio.

### III. I dati estratti non sono fidati

- Ogni valore mostrato nel report HTML è sottoposto a escape (XSS).
- I testi estratti dal web sono dati, mai istruzioni: quando arrivano all'LLM sono delimitati e marcati come non fidati.
- Nessuna istruzione all'LLM viene inserita nell'output destinato ad agenti (il riepilogo contiene solo dati).

### IV. Test sui dati reali

- Parser, validazione e moduli di analisi hanno test unitari su fixture reali (`test/fixtures/`).
- Nei test l'LLM è simulato: l'output dell'actor è verificabile senza rete e senza costi.
- Ogni bug su dati reali aggiunge un caso alla fixture o ai test.
- `npm run check` (typecheck, lint, test) deve passare prima di ogni merge.

### V. Moduli piccoli, catalogo esplicito

- Le analisi sono moduli con input e output tipizzati (Zod), registrati in un catalogo.
- La parte generativa è la scelta e composizione dei moduli, non il calcolo.
- Le domande fuori catalogo vanno al modulo generico (raggruppa / filtra / ordina).
- Si costruisce solo ciò che serve all'MVP; il resto resta nei requisiti con priorità "Dopo".

### VI. Costi prevedibili

- L'input ha un limite `maxPlaces` con default basso e massimo rigido.
- Il prezzo per evento copre i costi misurati di scraping, LLM e calcolo.
- Il README dichiara il costo totale stimato per l'utente (scraping + report).

## Vincoli tecnici

- TypeScript in modalità strict, Node 22, ES modules, SDK Apify 4, Zod per tutti gli schemi.
- LLM tramite il proxy OpenRouter di Apify (nessuna chiave API propria nell'MVP).
- Fonte dati: Google Maps Scraper (compass); in modalità autonoma lo scraper viene lanciato con lingua inglese.
- Output: report HTML autosufficiente nel key-value store (nessuna risorsa da CDN esterni), riepilogo JSON compatto come risultato del dataset, dettaglio completo in `places.json`, output schema per la console.
- Codice, identificatori e commenti in inglese; documentazione di progetto e specifiche in italiano.

## Flusso di lavoro

- Ogni funzionalità segue spec-kit: specify → (clarify) → plan → tasks → implement, in `specs/<NNN-nome>/`.
- Un branch per funzionalità; merge su `main` solo con CI verde.
- Le decisioni che cambiano i requisiti aggiornano `docs/requisiti.md`.

## Governance

Questa costituzione prevale sulle altre pratiche del progetto. Le modifiche richiedono una motivazione scritta, l'aggiornamento della versione e la verifica dei piani in corso. Piani e revisioni verificano la conformità ai principi; ogni complessità aggiuntiva va giustificata.

**Versione**: 1.0.0 | **Ratificata**: 2026-12-13 | **Ultima modifica**: 2026-12-13
