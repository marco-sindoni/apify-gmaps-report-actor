# Prove reali della spec 010

Data: 2026-12-19, con l'ok di Marco.

## Limite di spesa passato allo scraper (T030, research R3)

Lo scraper `compass/crawler-google-places` lanciato direttamente con l'API dal conto di Marco (le run del gestore sul proprio actor non sono a eventi, quindi il ramo del limite non si può provare con il nostro actor). Ricerca `pizza` @ `Bergamo, Italy`, 20 attività, stesso input della modalità autonoma.

| Prova | `maxTotalChargeUsd` | Esito | Costo |
|---|---|---|---|
| 1 | 0,30 $ | rifiutata alla partenza: `max-total-charge-usd-below-minimum`, "Maximum cost per run is less than the allowed minimum of $0.50" | 0 $ |
| 2 | 0,50 $ | `SUCCEEDED` in 7 s, limite riportato nelle opzioni della run (`isMaxTotalChargeUsdSetByUser: true`), 20 attività | 0,0802 $ (20 × 0,004 `place-scraped` + 4 × 0,00005 `apify-actor-start`, memoria 4 GB) |

Conseguenze nel codice: la quota dello scraper nel limite di spesa è almeno il suo `minimalMaxTotalChargeUsd` (letto dal listino, riserva 0,50 $). Con i prezzi FREE il limite minimo per una ricerca nuova è 0,57 $; il messaggio di errore lo indica. Gli eventi `place-scraped` compaiono nel conteggio della run qualche secondo dopo la fine.

## Report di esempio per il README (T032, research R8)

`NODE_USE_ENV_PROXY=1 npx tsx scripts/publish-examples.ts --confirm-paid-run` (build 0.1.33 dal branch della 010), modalità dataset sulle fixture.

| Esempio | Domanda | Run | Costo della run |
|---|---|---|---|
| `example-milano-it` | Dove conviene aprire una nuova farmacia? | `Jl2gJOXFIfxJovVy0` | 0,0011 $ |
| `example-new-york-en` | Which restaurants should I contact first to sell them a new website? | `bwEyr8kKCQqgnGczp` | 0,0006 $ |

Report e immagini nello store `gmaps-report-examples` (`j9TOTtymob8zYpkIJ`), leggibile da chiunque abbia il link: https://api.apify.com/v2/key-value-stores/j9TOTtymob8zYpkIJ/records/example-milano-it.html, https://api.apify.com/v2/key-value-stores/j9TOTtymob8zYpkIJ/records/example-new-york-en.html. Risposta 200 senza token, verificata il 2026-12-19. LLM a parte, circa 0,003 $ per report.
