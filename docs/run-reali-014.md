# Run reali sulla piattaforma Apify

Data: 2026-12-20. Actor privato sull'account del gestore, memoria 1024 MB, scritto da `scripts/real-runs.ts` (spec 006, US5).

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Scelta da Haiku | Composizione | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| #1 | farmacie senza sito web | leads, Farmacia, noWebsite | ✅ | leads {"categories":["Farmacia"],"gaps":["noWebsite"],"minReviews":0,"topK":10} | llm | 3 | 2/2 | 7.5 s | 13155/672 | 0.0017 $ | 0.0010 $ | 0.0000 $ | 15 s | 162 MB |
| #13 | dove conviene aprire una farmacia? | density, Farmacia | ✅ | density {"categories":["Farmacia","Farmacia omeopatica","Farmacia veterinaria","Parafarmacia"],"topK":5} | llm-corrected | 4 | 2/2 | 7.4 s | 21518/1658 | 0.0030 $ | 0.0007 $ | 0.0000 $ | 11 s | 104 MB |

## Prova reale della composizione (SC-005 della 004)

- Scelte attese: 2 su 2 (soglia 2) ✅
- Impaginazioni senza riserva: 2 su 2 (soglia 2) ✅
- Impaginazioni accettate o riparate alla prima risposta: 1 su 2 (spec 012 SC-002: almeno l'80%) ❌
- Esiti dell'impaginazione: llm 1, llm-corrected 1
- Costo medio della composizione: 0.0023 $ per report (soglia 0,05 $) ✅
- Chiamate di scelta risposte da Haiku: 4 su 4 (100%, soglia 95%, spec 011 SC-001) ✅
- Tempo medio della composizione: 7.5 s (spec 011 SC-004: al più 5 s in più dell'ultimo giro completo)

## Costo per report

- Modalità dataset (100 attività): costo medio della run 0.0009 $, di cui LLM 0.0023 $.

## Sfondo della mappa (spec 014, T040)

Build 0.1.35 dal ramo della 014 sull'actor privato, senza variabili della mappa (sfondo acceso di default).

| Run | Domanda | Sfondo | Report | Disegno (fase render) |
|---|---|---|---|---|
| dIEwKqUGW9d0wRFuW (#1) | farmacie senza sito web | tessere OpenFreeMap scaricate nella run (`Map background prepared {"kind":"tiles"}`) | 1,14 MB | 1,5 s |
| U5vOZsP1zqz6pYBgt (#13) | dove conviene aprire una farmacia? | tessere OpenFreeMap scaricate nella run, sotto la mappa delle zone | 1,45 MB | 0,6 s |

Controllo a vista dei due report scaricati: strade, parchi, acqua e nomi dei quartieri in italiano, attribuzione "OpenFreeMap © OpenMapTiles · Dati da OpenStreetMap". Nessun avviso nei log. Costo totale delle due prove (run + LLM): circa 0,007 $. SC-001 ✅
