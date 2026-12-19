# Run reali sulla piattaforma Apify

Data: 2026-12-18. Actor privato sull'account del gestore, memoria 1024 MB, scritto da `scripts/real-runs.ts` (spec 006, US5).

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| #11 | Which neighborhood has the fewest restaurants? | density (spec 007) | ✅ | density {"categories":["Restaurant"],"topK":5} | llm | 2 | 11631/662 | 0.0015 $ | 0.0006 $ | 0.0000 $ | 9 s | 67 MB |
| 13 (prima) | dove conviene aprire una farmacia? | density, Farmacia | ✅ | density {"categories":["Farmacia"],"topK":5} | llm-corrected | 3 | 20645/1789 | 0.0030 $ | 0.0007 $ | 0.0000 $ | 11 s | 67 MB |
| #13 | dove conviene aprire una farmacia? | density, Farmacia | ✅ | density {"categories":["Farmacia"],"topK":5} | llm-corrected | 3 | 20439/1938 | 0.0030 $ | 0.0008 $ | 0.0000 $ | 13 s | 67 MB |
| #14 | In which areas are steak houses concentrated? | density, Steak house | ✅ | density {"categories":["Steak house"],"topK":5} | llm | 2 | 11614/942 | 0.0016 $ | 0.0005 $ | 0.0000 $ | 8 s | 67 MB |

## Prova reale della composizione (SC-005 della 004)

- Scelte attese: 3 su 3 (soglia 3) ✅
- Impaginazioni senza riserva: 3 su 3 (soglia 3) ✅
- Costo medio della composizione: 0.0020 $ per report (soglia 0,05 $) ✅

## Costo per report

- Modalità dataset (100 attività): costo medio della run 0.0007 $, di cui LLM 0.0020 $.
## Note (spec 007)

- Domande 11, 13 e 14 della valutazione (le tre sulle zone), lanciate con l'ok di Marco del 2026-12-18 con `scripts/real-runs.ts --confirm-paid-run 11 13 14`. La riga "13 (prima)" è la prima esecuzione della 13 e non conta nel verdetto.
- La prima esecuzione della 13 ha disegnato i "possibili vuoti" con `PlaceMap`, cioè come punti con la legenda delle attività. Corretto nella stessa PR: ora la validazione rifiuta `PlaceMap` sulle tabelle di zone e indica `ZoneMap`. Nella seconda esecuzione la 13 non usa più `PlaceMap`.
- La 14 ha scritto "Top 5 by score" sopra una tabella che mostra tutte le zone confrontate (10). È un difetto del testo scritto dall'LLM e non blocca nulla.
- Spesa totale: circa 0,010 $ di LLM più 0,003 $ di calcolo. Nessuno scraper.
