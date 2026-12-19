# Run reali sulla piattaforma Apify

Data: 2026-12-19. Actor privato sull'account del gestore, memoria 1024 MB, scritto da `scripts/real-runs.ts` (spec 006, US5).

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Scelta da Haiku | Composizione | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| #1 | farmacie senza sito web | leads, Farmacia, noWebsite | ✅ | leads {"categories":["Farmacia"],"gaps":["noWebsite"],"minReviews":0,"topK":10} | llm-repaired | 3 | 2/2 | 5.5 s | 13155/683 | 0.0017 $ | 0.0006 $ | 0.0000 $ | 8 s | 67 MB |
| search | pizza @ Bergamo, Italy |  | SUCCEEDED | leads {"categories":[],"gaps":["noWebsite","unclaimed","noPhone","noHours","lowRating"],"minReviews":0,"topK":10}; density {"categories":[],"topK":5}; hours {"categories":[],"days":[],"fromHour":0,"toHour":24,"topK":5} | llm | 1 | 0/0 | 5.7 s | 12542/1278 | 0.0019 $ | 0.0014 $ | 0.0802 $ | 20 s | 189 MB |

## Prova reale della composizione (SC-005 della 004)

- Scelte attese: 1 su 1 (soglia 1) ✅
- Impaginazioni senza riserva: 1 su 1 (soglia 1) ✅
- Impaginazioni accettate o riparate alla prima risposta: 1 su 1 (spec 012 SC-002: almeno l'80%) ✅
- Esiti dell'impaginazione: llm-repaired 1
- Costo medio della composizione: 0.0017 $ per report (soglia 0,05 $) ✅
- Chiamate di scelta risposte da Haiku: 2 su 2 (100%, soglia 95%, spec 011 SC-001) ✅
- Tempo medio della composizione: 5.5 s (spec 011 SC-004: al più 5 s in più dell'ultimo giro completo)

## Costo per report

- Modalità dataset (100 attività): costo medio della run 0.0006 $, di cui LLM 0.0017 $.
- Modalità autonoma (20 attività): run 0.0014 $, scraper 0.0802 $.
