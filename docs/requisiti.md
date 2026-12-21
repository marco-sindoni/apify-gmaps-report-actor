# Actor "Google Maps Market Report" – requisiti

Stato: **Deciso** = concordato in chat · **Proposto** = suggerito, da confermare · **Da decidere** = scelta aperta · **Fatto**

Priorità: **MVP** = necessario al primo lancio · **Dopo** = successivo al lancio

## 1. Setup del progetto

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| S1 | Account Apify (piano Free per le prove) | Fatto | MVP |
| S2 | Username di marchio (proposta: `appgrove` o `appgrove-labs`) | Proposto | MVP |
| S3 | Creator plan (1 $/mese, credito per i test) attivato solo all'inizio dello sviluppo vero | Proposto | MVP |
| S4 | Linguaggio dell'actor: TypeScript (Node 22, strict) | Deciso | MVP |
| S5 | Repository Git (GitHub) con struttura actor: `.actor/actor.json`, `input_schema.json`, `output_schema.json`, `dataset_schema.json` | Fatto | MVP |
| S6 | Apify CLI per sviluppo e run locali (storage emulato) | Proposto | MVP |
| S7 | LLM tramite proxy OpenRouter di Apify (nessuna chiave propria nell'MVP) | Deciso | MVP |
| S8 | CI: GitHub Actions con typecheck, lint, test e build a ogni push | Fatto | MVP |
| S9 | Build automatica su Apify collegata al repository | Proposto | Dopo |
| S10 | spec-kit inizializzato, costituzione in `.specify/memory/constitution.md` | Fatto | MVP |

## 2. Input e dati

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| D1 | Fonte dati: Google Maps Scraper (compass) | Deciso | MVP |
| D2 | Modalità autonoma: input = ricerca + località (testo libero); l'actor lancia lo scraper con lingua inglese. Raggio attorno a un punto escluso dall'MVP (spec 002) | Fatto | MVP |
| D3 | Modalità "ID di dataset" per chi ha già i dati; legge al massimo 2× `maxPlaces` righe, non oltre 2.000 (spec 002) | Fatto | MVP |
| D4 | Limite `maxPlaces` con default basso e massimo rigido nello schema di input; in ricerca vale per il totale dei termini (spec 002) | Fatto | MVP |
| D5 | Controllo del formato all'avvio: campione, schema minimo, copertura dei campi, rifiuto senza addebito | Fatto | MVP |
| D6 | Parser degli orari: formati multipli, fasce doppie, mezzanotte, "Chiuso", 24 ore, giorni localizzati (it/en) | Fatto | MVP |
| D7 | Normalizzazione in modello `Place`; esclusione attività chiuse | Fatto | MVP |
| D8 | Mappa delle traduzioni di `additionalInfo` (it/en) | Proposto | Dopo |
| D9 | Popolazione per zona da fonte esterna (ISTAT) per la densità per abitante | Da decidere | Dopo |

## 3. Analisi

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| A1 | Principio: numeri calcolati nel codice; all'LLM solo aggregati e selezioni (dettaglio A1.1–A1.7, costituzione principio I) | Deciso | MVP |
| A1.1 | L'LLM non riceve mai le righe complete: solo profilo, aggregati, top-K | Deciso | MVP |
| A1.2 | Tetto di token in ingresso per ogni chiamata LLM. Fatto (spec 004): 5.000 token stimati per la scelta, 16.000 per l'impaginazione, con riduzione di categorie e top-K prima di rinunciare | Deciso | MVP |
| A1.3 | Scelta dei moduli sul solo profilo del dataset (campi e copertura) | Deciso | MVP |
| A1.4 | Schema UI con dati per riferimento, non copiati | Deciso | MVP |
| A1.5 | Numeri nei testi tramite segnaposto risolti dal renderer | Deciso | MVP |
| A1.6 | Chiamate per riga con modello economico, a blocchi, solo etichette | Deciso | Dopo |
| A1.7 | Registrazione di token e costo per ogni chiamata LLM. Fatto (spec 004): passo, tentativo, modello, token, costo (stimato se OpenRouter non lo dà), durata ed esito, nel log e nella composizione | Deciso | MVP |
| A2 | Moduli iniziali: `density` (zone poco servite), `leads` (priorità contatti), `hours` (fasce scoperte). Catalogo dei moduli e `leads` fatti (spec 003); `density` fatto (spec 007, zone a griglia); `hours` fatto (spec 008, fasce orarie scoperte) | Deciso | MVP |
| A3 | Modulo `quality` (distribuzione voti da `reviewsDistribution`) | Proposto | Dopo |
| A4 | Modulo generico "raggruppa / filtra / ordina" per le domande fuori catalogo: modulo `explore` (spec 009) | Fatto | MVP |
| A11 | `explore` con filtri sugli attributi di `additionalInfo` e tabelle a due campi (es. CAP × categoria) | Proposto | Dopo |
| A12 | Scelta dei moduli con Haiku: uno schema dell'uscita strutturata per modulo (o scelta in due passi: prima i moduli, poi le impostazioni di ciascuno), perché il fornitore di Haiku rifiuta lo schema unico con le impostazioni di tutti i moduli ("Schema is too complex", limiti di 24 campi facoltativi e 16 con tipi alternativi) e oggi risponde sempre DeepSeek. Richiesta di Marco, 2026-12-19; dettagli in `docs/run-reali-009.md`. Fatto (spec 011, scelta in due passi: prima i moduli, poi le impostazioni di ciascuno con il suo schema) | Fatto (011) | MVP |
| A13 | Meno impaginazioni di riserva: oggi, se Haiku sbaglia l'impaginazione due volte (cifre scritte nei testi invece dei segnaposto, espressioni non permesse), il report esce con l'impaginazione standard (stessi dati, titoli e testi generici). Nelle run della 011 è successo in 2 report su 24 (domande 11 e 18). Da fare: regole più chiare nel prompt con esempi e correzione automatica nel codice dei casi semplici invece di scartare l'impaginazione. Richiesta di Marco, 2026-12-19: spec 012, prima della 010 | Fatto (012, PR in revisione) | MVP |
| A14 | Impaginazioni accettate ma difettose nel report dei lead (scoperte rigenerando gli esempi del README, 2026-12-20, build 0.1.37, domanda "Which restaurants should I contact first to sell them a new website?" sulla fixture di New York, 3 run): (1) `PieChart(cats.label, cats.count)` su `leads.byCategory` passa la validazione ma nella pagina mostra "No data", mentre `HorizontalBarChart` sugli stessi dati funziona (run `gDqa5dtbVqY3HunDe`); (2) una scheda intitolata "Where the leads are" senza `PlaceMap`, solo testo, quindi report senza mappa (run `Jh5AdkpLieKePbac1`). Programmi salvati in `test/fixtures/layout-defects/`. Da fare: capire perché il grafico a torta resta vuoto e correggerlo (o farlo rifiutare dalla validazione), e garantire la mappa dei lead quando ci sono coordinate. Richiesta di Marco, 2026-12-20 **Correzioni (2026-12-21)**: il grafico a torta riceveva i valori in un formato che la pagina scartava; se l'impaginazione dell'AI dimentica la mappa la aggiunge il codice (`src/compose/layout/maps.ts`); niente titoli "Top N" su tabelle più lunghe; impaginazioni fino a 2.000 token; nota corretta sulle domande non coperte; tabelle, etichette e punti della mappa leggibili dal telefono; una categoria generica vale anche per le specifiche ("Restaurant" trova "Korean restaurant": prima "ristoranti senza sito" ne perdeva 5 su 6); sfondo stradale più leggero per le aree ampie; telefoni e siti veri negli elenchi; numeri della categoria cercata non più confusi col totale. Verificato con 12 domande reali su Apify (build 0.9.7, poi cancellata) | Fatto | MVP |
| A5 | Niente modulo su orari di affluenza o fascia di prezzo (campi vuoti nei dati reali) | Deciso | — |
| A6 | Analisi concorrenza su recensioni non prioritaria: già coperta dall'add-on di compass | Deciso | — |
| A9 | Fasce scoperte anche per gli orari di servizio (consegna, asporto, pranzo e cena): esclusi dalla 008 (decisione di Marco, 2026-12-19) | Proposto | Dopo |
| A10 | Incrocio zone × orari ("dove manca una farmacia aperta la sera"): richiede `density` e `hours` insieme | Proposto | Dopo |
| A7 | LLM sceglie i moduli in base alla domanda e ai campi disponibili, poi layout e testi. Fatto (spec 004) | Deciso | MVP |
| A8 | Validazione dello schema UI generato (campi esistenti, tipi compatibili) con layout di riserva. Fatto (spec 004) | Deciso | MVP |

## 4. Output

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| O1 | Report HTML interattivo autosufficiente nel key-value store (`report.html`), link pubblico nell'output, firmato se gli storage dell'utente sono privati | Fatto (006) | MVP |
| O2 | Riepilogo JSON compatto come unico elemento del dataset (per Claude e agenti): versione 1, in inglese, solo dati, metriche di testata e prime 5 righe, sotto 20 KB | Fatto (006) | MVP |
| O3 | Output schema che mostra il report nella scheda Output della console | Fatto (006), verificato da Marco su run reali (T5) | MVP |
| O4 | Dettaglio completo (`places.json`) nel key-value store, collegato dal riepilogo: attività normalizzate con indirizzo e link a Google Maps, risultati per attività dei moduli | Fatto (006) | MVP |
| O5 | Libreria di 15 componenti nostri con gli schemi di OpenUI (renderer `@openuidev/react-lang`, senza `react-ui`), compresa la mappa a cluster `PlaceMap`; bundle esbuild nostro (~0,8 MB), inline (spike 001, spec 005) | Fatto (005) | MVP |
| O8 | Dati per riferimento tramite un unico strumento `get_report_data(key)` servito dai dati incorporati nella pagina (spike 001) | Deciso | MVP |
| O9 | Controllo che le chiavi usate dalle `Query` e i campi letti esistano nei risultati dei moduli; istruzioni non raggiungibili rimosse | Fatto (004, 005) | MVP |
| O10 | Numeri formattati in italiano/locale, tema grafico, altezza dei grafici con molte categorie, riduzione del peso del bundle | Fatto (005) | MVP |
| O11 | Mappa con sfondo stradale vero, gratis: tessere vettoriali di OpenFreeMap scaricate durante la run e disegnate dall'actor in un SVG incorporato nella pagina (strade, acqua, verde, nomi); accesa per impostazione, interruttore `REPORT_MAP_TILES=off`; sfondo neutro con nota se il servizio non risponde. Sostituisce Geoapify (spec 005), decisione di Marco del 2026-12-20 | Fatto (005, 014) | MVP |
| O6 | Sicurezza: escape di tutti i valori (XSS), dati estratti trattati come dati (prompt injection), CSP senza rete, collegamenti solo http/https | Fatto (005) | MVP |
| O7 | Esportazione CSV dalla tabella dei lead | Proposto | Dopo |

## 5. Monetizzazione

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| M1 | Pay per event: evento `report` + evento `place-analyzed` per attività analizzata; con nessun modulo eseguito solo `report` (decisione di Marco, 2026-12-18). Il limite di spesa dell'utente riduce `maxPlaces` o ferma la run prima dell'acquisizione e, in modalità autonoma, copre anche lo scraper, lanciato con un limite suo (spec 010). Gli eventi automatici `apify-actor-start` e `apify-default-dataset-item` vanno tolti nella console (scatterebbero prima della validazione o per il riepilogo) | Fatto (006, 010) | MVP |
| M2 | Addebito solo dopo il salvataggio di report, dettaglio e riepilogo; nessun doppio addebito se la piattaforma riavvia la run | Fatto (006) | MVP |
| M3 | Prezzi calibrati sui costi reali misurati (scraper, LLM, calcolo). Livello "medio" scelto da Marco il 2026-12-19: `report` 0,05/0,05/0,04/0,03 $ e `place-analyzed` 0,002/0,002/0,0018/0,0016 $ (FREE/BRONZE/SILVER/GOLD, alzato da Marco il 2026-12-20); 100 attività in modalità autonoma ≈ 0,65 $ per un cliente gratuito, scraper compreso. Calcolo in `docs/prezzi.md`, listino in `scripts/pricing/prices.ts`. Confermato dalla verifica dell'addebito (T4, 2026-12-20) | Fatto (010) | MVP |
| M4 | README con costo totale stimato (scraping + report) e nota privacy | Fatto (010): README dello Store in inglese con tabella generata dei costi e sezione Privacy | MVP |

## 6. Test

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| T1 | Fixture JSON della run di prova (`test/fixtures/milano-ristoranti-farmacie.json`) | Fatto | MVP |
| T2 | Test unitari: parser orari, schema di validazione, moduli di analisi (questi ultimi con la spec 003) | Fatto | MVP |
| T3 | Test end-to-end locali con LLM simulato e confronto dell'output | Proposto | MVP |
| T4 | Run reali con verifica della fatturazione (chi paga cosa) da un conto diverso da quello del gestore, dopo la pubblicazione | Fatto il 2026-12-20 (`docs/verifica-addebito.md`): eventi, scraper e LLM addebitati al cliente; dati sbagliati senza addebito; nulla al gestore. LLM per i clienti gratuiti 10 volte più caro del previsto (a carico loro), README corretto | MVP |
| T5 | Verifica del report nell'iframe della console e del link pubblico | Fatto (006): link pubblico e scheda Output verificati (Marco, 2026-12-18) | MVP |
| T6 | Seconda fixture in inglese e una con dataset non compatibile (fixture inglese sintetica: da sostituire con una run reale prima della spec 002) | Fatto | MVP |

## 7. Lancio e dopo

| ID | Requisito | Stato | Priorità |
|---|---|---|---|
| L1 | Slug e titolo per la ricerca nello Store: `google-maps-market-report`, "Google Maps Market Report: Gaps, Leads & Opening Hours"; categorie Lead generation, Business, AI; passi in `docs/lancio.md` | Deciso (010) | MVP |
| L2 | Provare l'add-on di analisi concorrenza di compass per definire le differenze | Deciso | MVP |
| L3 | Registrare le domande degli utenti e gli esiti delle run (anonime, storage con nome sul proprio account): un record per run senza identificativi del cliente né dati delle attività, email e telefoni oscurati, al massimo 6 mesi con cancellazione automatica su Apify, avviso privacy nel README. Analisi con LLM (classi di domande) dopo il lancio. Anticipato prima della 010 (decisione di Marco, 2026-12-19); spec in `specs/013-query-telemetry/` | Fatto (013) | MVP |
| L4 | Change Radar: confronto fra run schedulate | Proposto | Dopo |
| L5 | MCP App sulla propria infrastruttura AWS, solo dopo la validazione | Deciso | Dopo |
| L6 | Report sull'andamento dell'actor a richiesta: statistiche dello Store, run dei clienti dalla telemetria, ricavi stimati, costi e domande in una pagina in italiano per il telefono, pubblicata come artifact quando Marco lo chiede in chat; solo letture, niente LLM. Insights non ha API: i ricavi esatti solo con l'export manuale (in attesa di un file di esempio). Decisione di Marco del 2026-12-20; spec in `specs/015-on-demand-business-report/` | Fatto (015; mancano i ricavi esatti) | MVP |
