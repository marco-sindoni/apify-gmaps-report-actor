# Prove reali della spec 010

Data: 2026-12-19, con l'ok di Marco.

## Limite di spesa passato allo scraper (T030, research R3)

Lo scraper `compass/crawler-google-places` lanciato direttamente con l'API dal conto di Marco (le run del gestore sul proprio actor non sono a eventi, quindi il ramo del limite non si può provare con il nostro actor). Ricerca `pizza` @ `Bergamo, Italy`, 20 attività, stesso input della modalità autonoma.

| Prova | `maxTotalChargeUsd` | Esito | Costo |
|---|---|---|---|
| 1 | 0,30 $ | rifiutata alla partenza: `max-total-charge-usd-below-minimum`, "Maximum cost per run is less than the allowed minimum of $0.50" | 0 $ |
| 2 | 0,50 $ | `SUCCEEDED` in 7 s, limite riportato nelle opzioni della run (`isMaxTotalChargeUsdSetByUser: true`), 20 attività | 0,0802 $ (20 × 0,004 `place-scraped` + 4 × 0,00005 `apify-actor-start`, memoria 4 GB) |

Conseguenze nel codice: la quota dello scraper nel limite di spesa è almeno il suo `minimalMaxTotalChargeUsd` (letto dal listino, riserva 0,50 $). Con i prezzi FREE il limite minimo per una ricerca nuova è 0,57 $; il messaggio di errore lo indica. Gli eventi `place-scraped` compaiono nel conteggio della run qualche secondo dopo la fine.
