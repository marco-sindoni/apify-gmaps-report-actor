# Run reali della 008 (domande 15 e 16) sulla piattaforma Apify

Data: 2026-12-19. Actor privato sull'account del gestore, memoria 1024 MB, scritto da `scripts/real-runs.ts` (spec 006, US5).

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| #15 | in che orari mancano farmacie aperte? | hours, Farmacia | ✅ | hours {"categories":["Farmacia"],"days":[],"fromHour":0,"toHour":24,"topK":5} | llm-corrected | 3 | 21119/1440 | 0.0028 $ | 0.0008 $ | 0.0000 $ | 12 s | 79 MB |
| #16 | When are restaurants closed late at night? | hours, fromHour from 18 | ✅ | hours {"categories":["Restaurant"],"days":[],"fromHour":22,"toHour":24,"topK":5} | llm-corrected | 3 | 20887/1850 | 0.0030 $ | 0.0008 $ | 0.0000 $ | 13 s | 188 MB |

## Prova reale della composizione (SC-005 della 004)

- Scelte attese: 2 su 2 (soglia 2) ✅
- Impaginazioni senza riserva: 2 su 2 (soglia 2) ✅
- Costo medio della composizione: 0.0029 $ per report (soglia 0,05 $) ✅

## Costo per report

- Modalità dataset (100 attività): costo medio della run 0.0008 $, di cui LLM 0.0029 $.

## Due giri di prova (2026-12-19, con l'ok di Marco)

La tabella sopra è il secondo giro. Il primo giro, pochi minuti prima e con lo stesso codice, aveva scelto bene il modulo e i parametri (2 su 2), ma entrambe le impaginazioni erano finite sulla riserva:

- #15 (Milano farmacie): primo e secondo tentativo rifiutati per `forbidden-expression` e `digits-in-text`;
- #16 (New York): primo tentativo rifiutato per `digits-in-text`, correzione rifiutata perché incompleta (`truncated`, `missing-root`).

Il registro diceva solo i codici d'errore, quindi non si capiva dove. Da questa PR il registro dice anche il componente e la proprietà (`places`, per esempio `digits-in-text@TextContent.text`), mai il testo generato. Nel secondo giro i primi tentativi sono stati rifiutati per `digits-in-text@TextContent.text` (#16) e `forbidden-expression@Col.data` con un riferimento non definito (#15); in entrambi i casi la correzione è andata bene.

Lettura: con le domande sugli orari l'LLM tende a scrivere ore in chiaro nei testi ("dopo le 22"), che la regola sulle cifre rifiuta. La correzione di solito basta; su 4 report, 2 sono finiti sulla riserva. Costo totale dei due giri: circa 0,014 $.
