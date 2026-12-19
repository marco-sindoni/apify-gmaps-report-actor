# Run reali della 009 (modulo `explore`)

Data: 2026-12-19, con l'ok di Marco. Actor privato sull'account del gestore, scritto con `scripts/real-runs.ts`. Spesa totale circa 0,03 $ (LLM e calcolo).

## Esito

- Domanda 11 (quartiere con meno ristoranti): scelti `explore` per quartiere e `density`, impaginazione accettata.
- Domanda 17 (farmacie per CAP): `explore` per CAP, impaginazione accettata al primo colpo.
- Domanda 19 (farmacie senza sito e quante per CAP): al primo giro `leads` + `explore` ma impaginazione di riserva; al secondo giro l'LLM ha chiesto due esecuzioni di `explore` senza nome e la correzione ripeteva la stessa risposta (report di riserva con i moduli predefiniti). Corretto: la seconda esecuzione senza nome prende da sola il nome `explore2`. Al terzo giro scelta attesa e impaginazione accettata.
- Domanda 20 (chi chiamare per vendere un sito): `leads`, non `explore`, come atteso.
- Domanda 18 (almeno 1.000 recensioni e voto sotto 4,5): **ancora aperta**. Il modello di scelta mette il "sotto 4,5" in `reviewsBelow` (rifiutato) oppure lo omette; nella correzione perde il filtro. Corretti lungo la strada: messaggi di rifiuto con le due scale, descrizioni delle soglie, lista come raggruppamento predefinito quando si ordina per voto o recensioni (prima l'ordinamento per recensioni senza raggruppamento veniva rifiutato). Dopo cinque giri la scelta non contiene ancora `ratingBelow`: il report mostra i ristoranti con almeno 1.000 recensioni, senza il filtro sul voto.

## Correzioni (PR dopo la 009)

1. Log `Selection rejected` con codici e messaggi nostri dei rifiuti (mai le categorie scritte dall'LLM); `parse-error@Componente` per gli errori sul numero di argomenti.
2. Le tabelle e gli aggregati vuoti per scelta (es. `explore.places` in una run raggruppata) non sono più offerti all'impaginazione.
3. Seconda esecuzione di un modulo senza nome: nome automatico (`explore2`).
4. Rifiuti delle soglie con il promemoria delle due scale; descrizioni brevi di `ratingBelow` e `reviewsBelow`.
5. `groupBy` non dato: lista se `sortBy` è `rating` o `reviews`, altrimenti categoria.

## Giro 1 (codice di `main`)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #11 | Which neighborhood has the fewest restaurants? | density (spec 007) or explore by neighborhood (spec 009) | ✅ | explore {"categories":["Restaurant"],"groupBy":"neighborhood","sortBy":"count","order":"asc","minGroupSize":1,"topK":10}; density {"categories":["Restaurant"],"topK":5} | llm | 2 | 13662/446 | 0.0017 $ | 0.0006 $ | 0.0000 $ | 8 s | 78 MB |
| #17 | quante farmacie ci sono per CAP? | explore, Farmacia, groupBy postalCode | ✅ | explore {"categories":["Farmacia"],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":10} | llm | 2 | 12361/716 | 0.0012 $ | 0.0006 $ | 0.0000 $ | 9 s | 75 MB |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviewsAtLeast 1000, ratingBelow 4.5 | ❌ | explore {"categories":["Restaurant"],"reviewsAtLeast":1000,"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10} | fallback | 4 | 22602/1407 | 0.0025 $ | 0.0009 $ | 0.0000 $ | 13 s | 147 MB |
| #19 | farmacie senza sito web, e quante farmacie ci sono per CAP | leads (Farmacia, noWebsite) + explore (Farmacia, postalCode) | ✅ | leads {"categories":["Farmacia"],"gaps":["noWebsite"],"minReviews":0,"topK":25}; explore {"categories":["Farmacia"],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":10} | fallback | 3 | 25413/2217 | 0.0037 $ | 0.0008 $ | 0.0000 $ | 12 s | 71 MB |
| #20 | Who should I call first to sell a website? | leads, not explore | ✅ | leads {"categories":[],"gaps":["noWebsite"],"minReviews":0,"topK":15} | llm | 2 | 12220/739 | 0.0012 $ | 0.0004 $ | 0.0000 $ | 6 s | 71 MB |

## Giro 2 (log diagnostici, tabelle vuote nascoste)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviewsAtLeast 1000, ratingBelow 4.5 | ❌ | explore {"categories":["Restaurant"],"reviewsAtLeast":1000,"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10} | llm | 3 | 16525/814 | 0.0014 $ | 0.0011 $ | 0.0000 $ | 16 s | 72 MB |
| #19 | farmacie senza sito web, e quante farmacie ci sono per CAP | leads (Farmacia, noWebsite) + explore (Farmacia, postalCode) | ❌ | leads {"categories":[],"gaps":["noWebsite","unclaimed","noPhone","noHours","lowRating"],"minReviews":0,"topK":10}; density {"categories":[],"topK":5}; hours {"categories":[],"days":[],"fromHour":0,"toHour":24,"topK":5} | llm | 3 | 20185/763 | 0.0019 $ | 0.0005 $ | 0.0000 $ | 8 s | 69 MB |

## Giro 3 (seconda esecuzione nominata da sola, scale nei rifiuti)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviewsAtLeast 1000, ratingBelow 4.5 | ❌ | explore {"categories":["Restaurant"],"reviewsAtLeast":1000,"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10} | llm | 3 | 16514/834 | 0.0014 $ | 0.0009 $ | 0.0000 $ | 13 s | 67 MB |
| #19 | farmacie senza sito web, e quante farmacie ci sono per CAP | leads (Farmacia, noWebsite) + explore (Farmacia, postalCode) | ✅ | leads {"categories":["Farmacia"],"gaps":["noWebsite"],"minReviews":0,"topK":25}; explore {"categories":["Farmacia"],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":25} | llm | 2 | 15065/611 | 0.0028 $ | 0.0004 $ | 0.0000 $ | 5 s | 75 MB |

## Giro 4 (descrizioni delle soglie)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviewsAtLeast 1000, ratingBelow 4.5 | ❌ | explore {"categories":["Restaurant"],"reviewsAtLeast":1000,"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10} | llm | 3 | 14341/774 | 0.0015 $ | 0.0007 $ | 0.0000 $ | 10 s | 77 MB |

## Giro 5 (lista come raggruppamento predefinito quando si ordina per voto o recensioni)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviewsAtLeast 1000, ratingBelow 4.5 | ❌ | explore {"categories":["Restaurant"],"reviewsAtLeast":1000,"reviewsBelow":100000,"sortBy":"reviews","order":"desc","minGroupSize":1,"topK":25,"groupBy":"none"} | llm | 2 | 10763/703 | 0.0013 $ | 0.0006 $ | 0.0000 $ | 8 s | 70 MB |
