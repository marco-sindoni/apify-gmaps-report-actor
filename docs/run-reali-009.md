# Run reali della 009 (modulo `explore`)

Data: 2026-12-19, con l'ok di Marco. Actor privato sull'account del gestore, scritto con `scripts/real-runs.ts`. Spesa totale circa 0,095 $ (LLM e calcolo), in quattordici giri.

## Esito

- Domanda 11 (quartiere con meno ristoranti): scelti `explore` per quartiere e `density`, impaginazione accettata.
- Domanda 17 (farmacie per CAP): `explore` per CAP, impaginazione accettata al primo colpo.
- Domanda 19 (farmacie senza sito e quante per CAP): al primo giro `leads` + `explore` ma impaginazione di riserva; al secondo giro l'LLM ha chiesto due esecuzioni di `explore` senza nome e la correzione ripeteva la stessa risposta (report di riserva con i moduli predefiniti). Corretto: la seconda esecuzione senza nome prende da sola il nome `explore2`. Al terzo giro scelta attesa e impaginazione accettata.
- Domanda 20 (chi chiamare per vendere un sito): `leads`, non `explore`, come atteso.
- Domanda 18 (almeno 1.000 recensioni e voto sotto 4,5): **ancora aperta**. Il modello di scelta prima metteva il "sotto 4,5" in `reviewsBelow` (rifiutato) e nella correzione perdeva il filtro; con le soglie raggruppate (`rating: { below }`, scelta di Marco) lo metteva fra le parti non coperte, scrivendo che le soglie accettano solo numeri interi; detto che il voto accetta decimali, lo omette senza dirlo. Il report mostra i ristoranti con almeno 1.000 recensioni, ordinati per recensioni, senza il filtro sul voto.
- **Aggiornamento (giri 9 e 10, dopo il controllo dei numeri e i filtri nel report)**: domanda 18 corretta in entrambi i giri, con `rating.below` 4,5. Il motivo del modello di riserva è stato trovato: il fornitore di Haiku rifiuta lo schema dell'uscita strutturata perché ha 25 parametri facoltativi (limite 24), superato con i parametri di `explore`. Correzione: ogni impostazione è obbligatoria e `null` vale "predefinito"; da verificare con una run.
- (Prima dei giri 9 e 10) La scelta dei moduli risponde sempre il modello di riserva (`deepseek/deepseek-v4.1-flash`), mai quello principale (`anthropic/claude-haiku-5.5`), che invece fa l'impaginazione. Togliere i limiti numerici dallo schema dell'uscita strutturata non cambia nulla (provato e tolto). Da capire a parte.

## Correzioni (PR dopo la 009)

1. Log `Selection rejected` con codici e messaggi nostri dei rifiuti (mai le categorie scritte dall'LLM); `parse-error@Componente` per gli errori sul numero di argomenti.
2. Le tabelle e gli aggregati vuoti per scelta (es. `explore.places` in una run raggruppata) non sono più offerti all'impaginazione.
3. Seconda esecuzione di un modulo senza nome: nome automatico (`explore2`).
4. Rifiuti delle soglie con il promemoria delle due scale; descrizioni brevi di `ratingBelow` e `reviewsBelow`.
5. `groupBy` non dato: lista se `sortBy` è `rating` o `reviews`, altrimenti categoria.
6. Soglie raggruppate per campo: `rating: { atLeast, below }` e `reviews: { atLeast, below }` (scelta di Marco), con segnaposto `explore.params.rating.below`; il voto dice che accetta decimali.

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

## Giro 6 (soglie raggruppate)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ❌ | explore {"categories":["Restaurant"],"reviews":{"atLeast":1000},"sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10,"groupBy":"none"} | llm | 2 | 10666/689 | 0.0018 $ | 0.0006 $ | 0.0000 $ | 9 s | 69 MB |

## Giro 7 (voto con decimali)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ❌ | explore {"categories":["Restaurant"],"reviews":{"atLeast":1000},"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10} | fallback | 3 | 20030/1746 | 0.0026 $ | 0.0010 $ | 0.0000 $ | 15 s | 71 MB |

## Giro 8 (schema dell'uscita strutturata senza limiti numerici, poi tolto)

| #18 | stesso esito: scelta senza filtro sul voto, risposta ancora dal modello di riserva | 0,0017 $ |

## Giro 9 (Haiku da solo per primo, controllo dei numeri, filtri nel report)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ✅ | explore {"categories":["Restaurant"],"rating":{"below":4.5},"reviews":{"atLeast":1000},"sortBy":"reviews","order":"desc","minGroupSize":1,"topK":25,"groupBy":"none"} | llm | 2 | 10437/866 | 0.0018 $ | 0.0006 $ | 0.0000 $ | 9 s | 74 MB |

## Giro 10 (motivo completo del rifiuto di Haiku)

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ✅ | explore {"categories":["Restaurant"],"rating":{"below":4.5},"reviews":{"atLeast":1000},"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":10} | llm | 2 | 10402/806 | 0.0014 $ | 0.0001 $ | 0.0000 $ | 10 s | 69 MB |

## Giro 11 (tutte le impostazioni obbligatorie, null = predefinito)

Peggiorato: il fornitore di Haiku rifiuta ancora lo schema (un `enum` non può stare con un tipo `["string","null"]`), e DeepSeek, costretto a scrivere ogni impostazione, scrive anche quelle degli altri moduli, testi vuoti e liste vuote, che il catalogo rifiuta. Corretto dopo il giro: `null` accanto agli `enum` in un `anyOf`; impostazioni di altri moduli, testi vuoti e liste vuote tolti prima del controllo.

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #11 | Which neighborhood has the fewest restaurants? | density (spec 007) or explore by neighborhood (spec 009) | ✅ | leads {"categories":[],"gaps":["noWebsite","unclaimed","noPhone","noHours","lowRating"],"minReviews":0,"topK":10}; density {"categories":[],"topK":5}; hours {"categories":[],"days":[],"fromHour":0,"toHour":24,"topK":5} | llm-corrected | 4 | 34101/1258 | 0.0039 $ | 0.0015 $ | 0.0000 $ | 25 s | 80 MB |
| #17 | quante farmacie ci sono per CAP? | explore, Farmacia, groupBy postalCode | ✅ | explore {"categories":["Farmacia"],"excludeCategories":[],"has":[],"lacks":[],"postalCodes":[],"neighborhoods":[],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":25} | llm-corrected | 4 | 26247/1671 | 0.0035 $ | 0.0010 $ | 0.0000 $ | 15 s | 69 MB |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ❌ | leads {"categories":[],"gaps":["noWebsite","unclaimed","noPhone","noHours","lowRating"],"minReviews":0,"topK":10}; density {"categories":[],"topK":5}; hours {"categories":[],"days":[],"fromHour":0,"toHour":24,"topK":5} | fallback | 4 | 34338/1447 | 0.0035 $ | 0.0001 $ | 0.0000 $ | 11 s | 70 MB |
| #19 | farmacie senza sito web, e quante farmacie ci sono per CAP | leads (Farmacia, noWebsite) + explore (Farmacia, postalCode) | ✅ | leads {"categories":["Farmacia"],"gaps":["noWebsite"],"minReviews":0,"topK":25}; explore {"categories":["Farmacia"],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":25} | llm-corrected | 4 | 30942/2582 | 0.0040 $ | 0.0009 $ | 0.0000 $ | 13 s | 69 MB |
| #20 | Who should I call first to sell a website? | leads, not explore | ✅ | leads {"categories":[],"gaps":["noWebsite"],"minReviews":0,"topK":25} | llm-corrected | 3 | 20703/1219 | 0.0028 $ | 0.0006 $ | 0.0000 $ | 7 s | 75 MB |
- Scelte attese: 4 su 5 (soglia 5) ❌
- Impaginazioni senza riserva: 4 su 5 (soglia 5) ❌
- Costo medio della composizione: 0.0035 $ per report (soglia 0,05 $) ✅
- Modalità dataset (100 attività): costo medio della run 0.0008 $, di cui LLM 0.0035 $.

## Giro 12 (null accanto agli enum in anyOf, impostazioni estranee tolte)

DeepSeek di nuovo affidabile (18 giusta al primo colpo, 5 impaginazioni su 5), ma il fornitore di Haiku rifiuta ancora: al massimo 16 campi con tipi alternativi (`null` o `anyOf`), lo schema ne aveva 21. Limiti del fornitore trovati: 24 campi facoltativi e 16 campi con tipi alternativi. Corretto dopo il giro: impostazioni di nuovo facoltative e senza `null`, tolto `as` (il nome della seconda esecuzione lo dà il codice), `categories` e `topK` obbligatori: 22 campi facoltativi, nessun tipo alternativo. Un test controlla i due limiti: un nuovo modulo con troppe impostazioni fa fallire i test invece di passare in silenzio a DeepSeek.

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #11 | Which neighborhood has the fewest restaurants? | density (spec 007) or explore by neighborhood (spec 009) | ✅ | explore {"categories":["Restaurant"],"groupBy":"neighborhood","sortBy":"count","order":"asc","minGroupSize":1,"topK":25} | llm | 2 | 12509/711 | 0.0020 $ | 0.0001 $ | 0.0000 $ | 9 s | 75 MB |
| #17 | quante farmacie ci sono per CAP? | explore, Farmacia, groupBy postalCode | ✅ | explore {"categories":["Farmacia"],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":10} | llm | 2 | 12361/671 | 0.0022 $ | 0.0005 $ | 0.0000 $ | 7 s | 188 MB |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ✅ | explore {"categories":["Restaurant"],"rating":{"below":4.5},"reviews":{"atLeast":1000},"groupBy":"none","sortBy":"reviews","order":"desc","minGroupSize":1,"topK":25} | llm | 2 | 11657/888 | 0.0016 $ | 0.0005 $ | 0.0000 $ | 5 s | 74 MB |
| #19 | farmacie senza sito web, e quante farmacie ci sono per CAP | leads (Farmacia, noWebsite) + explore (Farmacia, postalCode) | ❌ | explore {"categories":["Farmacia"],"has":["phone","hours","claimed"],"lacks":["website"],"groupBy":"none","sortBy":"rating","order":"desc","minGroupSize":1,"topK":25}; explore {"categories":["Farmacia"],"groupBy":"category","sortBy":"count","order":"desc","minGroupSize":1,"topK":25} | llm | 2 | 11951/1187 | 0.0015 $ | 0.0005 $ | 0.0000 $ | 7 s | 67 MB |
| #20 | Who should I call first to sell a website? | leads, not explore | ✅ | leads {"categories":[],"gaps":["noWebsite"],"minReviews":0,"topK":10} | llm-corrected | 3 | 21043/1018 | 0.0028 $ | 0.0006 $ | 0.0000 $ | 8 s | 71 MB |
- Scelte attese: 4 su 5 (soglia 5) ❌
- Impaginazioni senza riserva: 5 su 5 (soglia 5) ✅
- Costo medio della composizione: 0.0020 $ per report (soglia 0,05 $) ✅
- Modalità dataset (100 attività): costo medio della run 0.0004 $, di cui LLM 0.0020 $.

## Giro 13 (schema nei limiti dichiarati del fornitore)

Il fornitore di Haiku rifiuta ancora: "Schema is too complex", anche dentro i limiti dichiarati. DeepSeek, senza i limiti numerici e senza `as`, sceglie peggio (2 su 5). **Decisione**: lo schema torna com'era al giro 10 (quello con cui la domanda 18 è giusta), Haiku resta escluso dalla scelta dei moduli e il rifiuto resta nel log. Per riportare Haiku serve uno schema per modulo (lavoro a parte). Restano: Haiku provato per primo con il motivo del rifiuto nel log, nome automatico della seconda esecuzione, impostazioni di altri moduli e valori vuoti tolti dalle risposte, controllo dei numeri, impostazioni usate nel report.

| Run | Domanda | Attesa | Esito | Moduli | Impaginazione | Chiamate LLM | Token (in/out) | Costo LLM | Costo run | Costo scraper | Durata | Memoria max |
| #11 | Which neighborhood has the fewest restaurants? | density (spec 007) or explore by neighborhood (spec 009) | ❌ | explore {"categories":["Restaurant"],"order":"desc","minGroupSize":1,"topK":3,"groupBy":"category"}; explore {"categories":["Restaurant"],"order":"desc","minGroupSize":1,"topK":3,"groupBy":"category"} | llm-corrected | 3 | 22408/960 | 0.0028 $ | 0.0007 $ | 0.0000 $ | 11 s | 69 MB |
| #17 | quante farmacie ci sono per CAP? | explore, Farmacia, groupBy postalCode | ❌ | explore {"categories":["Farmacia"],"sortBy":"count","order":"desc","minGroupSize":1,"topK":25,"groupBy":"category"}; explore {"categories":["Farmacia omeopatica","Farmacia veterinaria","Parafarmacia"],"sortBy":"count","order":"desc","minGroupSize":1,"topK":25,"groupBy":"category"} | llm-corrected | 3 | 20658/1472 | 0.0028 $ | 0.0010 $ | 0.0000 $ | 15 s | 147 MB |
| #18 | Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first | explore, list, reviews.atLeast 1000, rating.below 4.5 | ❌ | explore {"categories":["Restaurant"],"order":"desc","minGroupSize":1,"topK":25,"groupBy":"category"} | llm-corrected | 4 | 24615/1775 | 0.0039 $ | 0.0008 $ | 0.0000 $ | 12 s | 68 MB |
| #19 | farmacie senza sito web, e quante farmacie ci sono per CAP | leads (Farmacia, noWebsite) + explore (Farmacia, postalCode) | ✅ | leads {"categories":["Farmacia"],"gaps":["noWebsite"],"minReviews":0,"topK":25}; explore {"categories":["Farmacia"],"groupBy":"postalCode","sortBy":"count","order":"desc","minGroupSize":1,"topK":25} | fallback | 3 | 26117/2149 | 0.0035 $ | 0.0008 $ | 0.0000 $ | 12 s | 147 MB |
| #20 | Who should I call first to sell a website? | leads, not explore | ✅ | leads {"categories":[],"gaps":["noWebsite","unclaimed","noPhone","noHours","lowRating"],"minReviews":0,"topK":25} | llm | 2 | 12769/472 | 0.0018 $ | 0.0004 $ | 0.0000 $ | 6 s | 69 MB |
- Scelte attese: 2 su 5 (soglia 5) ❌
- Impaginazioni senza riserva: 4 su 5 (soglia 5) ❌
- Costo medio della composizione: 0.0030 $ per report (soglia 0,05 $) ✅
- Modalità dataset (100 attività): costo medio della run 0.0008 $, di cui LLM 0.0030 $.
