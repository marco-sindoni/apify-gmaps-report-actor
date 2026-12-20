# Prezzi del servizio

Calcolo del prezzo di vendita dai costi misurati (spec 010, requisiti M1–M3). Le tabelle fra i marcatori sono generate da `npx tsx scripts/pricing/build-tables.ts` a partire da `scripts/pricing/prices.ts`; un test controlla che siano aggiornate. Per cambiare un prezzo: prima la console di Apify, poi `prices.ts`, poi lo script.

## Chi paga cosa

- **Eventi dell'actor** (`report`, `place-analyzed`): li paga il cliente. Il gestore riceve l'80%, Apify trattiene il 20%.
- **Calcolo e storage della nostra run**: li paga il gestore, sottratti dall'incasso. Contano solo i clienti con piano a pagamento. Per i clienti con piano gratuito il gestore non incassa e Apify copre l'uso della piattaforma.
- **Registrazione anonima della run** (spec 013): la paga il gestore, meno di 0,0001 $ per run.
- **Scraper compass** (solo modalità autonoma) e **LLM** (proxy OpenRouter di Apify): li paga il cliente, sul suo conto: **verificato il 2026-12-20** da un secondo conto (`docs/verifica-addebito.md`). L'LLM passa dall'actor `apify/openrouter`, che conta il costo reale dei token in unità da 0,00001 $ ma sul piano gratuito fa pagare 0,0001 $ per unità (10 volte), più 0,001 $ di avvio: per un cliente gratuito l'LLM costa circa 0,02–0,034 $ a report, per un cliente pagante circa 0,003 $. Le tabelle usano la tariffa gratuita per il livello FREE.

Fonti: documentazione di Apify sul pay per event (`apify/apify-docs`, `sources/platform/actors/monetizing/`), letta il 2026-12-19; listino pubblico dello scraper dall'API dello Store, letto lo stesso giorno; costi delle run reali in `docs/run-reali*.md`.

## Costi misurati (massimi, per report)

| Voce                                                             | Costo                            | Fonte                                       |
| ---------------------------------------------------------------- | -------------------------------- | ------------------------------------------- |
| Calcolo della run, modalità dataset (100 attività)               | 0,0008 $                         | `docs/run-reali-008.md`                     |
| Calcolo della run, modalità autonoma (la run attende lo scraper) | 0,0014 $                         | `docs/run-reali-2026-12-19-domande-1-21.md` |
| LLM, composizione intera (scelta in due passi dalla 011)         | 0,0033 $                         | `docs/run-reali-011.md`                     |
| Registrazione anonima                                            | < 0,0001 $                       | `docs/run-reali-013.md`                     |
| Scraper, per attività                                            | 0,004 $ (FREE) – 0,0015 $ (GOLD) | listino compass, 2026-12-19                 |

Memoria massima misurata: 189 MB; durata 5–13 s.

## Prezzi e tabelle

Livello "medio", scelto da Marco il 2026-12-19; il 2026-12-20, configurando la console, Marco ha alzato `place-analyzed` a 0,002/0,002/0,0018/0,0016 $. "Netto gestore" = 80% degli eventi meno calcolo e registrazione anonima. Sul livello FREE il gestore non incassa e non paga nulla.

<!-- pricing:start -->

Listino approvato il 2026-12-20; prezzi dello scraper letti il 2026-12-19.

| Livello | `report` | `place-analyzed` | Scraper per attività |
| ------- | -------- | ---------------- | -------------------- |
| FREE    | 0,05 $   | 0,0020 $         | 0,0040 $             |
| BRONZE  | 0,05 $   | 0,0020 $         | 0,0030 $             |
| SILVER  | 0,04 $   | 0,0018 $         | 0,0020 $             |
| GOLD    | 0,03 $   | 0,0016 $         | 0,0015 $             |

| Livello | Attività | Eventi  | Scraper | LLM     | Totale cliente (ricerca) | Totale cliente (dataset) | Netto gestore (ricerca) | Netto gestore (dataset) |
| ------- | -------- | ------- | ------- | ------- | ------------------------ | ------------------------ | ----------------------- | ----------------------- |
| FREE    | 10       | 0,070 $ | 0,040 $ | 0,034 $ | 0,144 $                  | 0,104 $                  | — (piano gratuito)      | — (piano gratuito)      |
| FREE    | 100      | 0,250 $ | 0,400 $ | 0,034 $ | 0,684 $                  | 0,284 $                  | — (piano gratuito)      | — (piano gratuito)      |
| FREE    | 1000     | 2,050 $ | 4,000 $ | 0,034 $ | 6,084 $                  | 2,084 $                  | — (piano gratuito)      | — (piano gratuito)      |
| BRONZE  | 10       | 0,070 $ | 0,030 $ | 0,003 $ | 0,103 $                  | 0,073 $                  | 0,055 $                 | 0,055 $                 |
| BRONZE  | 100      | 0,250 $ | 0,300 $ | 0,003 $ | 0,553 $                  | 0,253 $                  | 0,199 $                 | 0,199 $                 |
| BRONZE  | 1000     | 2,050 $ | 3,000 $ | 0,003 $ | 5,053 $                  | 2,053 $                  | 1,638 $                 | 1,639 $                 |
| SILVER  | 10       | 0,058 $ | 0,020 $ | 0,003 $ | 0,081 $                  | 0,061 $                  | 0,045 $                 | 0,046 $                 |
| SILVER  | 100      | 0,220 $ | 0,200 $ | 0,003 $ | 0,423 $                  | 0,223 $                  | 0,175 $                 | 0,175 $                 |
| SILVER  | 1000     | 1,840 $ | 2,000 $ | 0,003 $ | 3,843 $                  | 1,843 $                  | 1,471 $                 | 1,471 $                 |
| GOLD    | 10       | 0,046 $ | 0,015 $ | 0,003 $ | 0,064 $                  | 0,049 $                  | 0,035 $                 | 0,036 $                 |
| GOLD    | 100      | 0,190 $ | 0,150 $ | 0,003 $ | 0,343 $                  | 0,193 $                  | 0,151 $                 | 0,151 $                 |
| GOLD    | 1000     | 1,630 $ | 1,500 $ | 0,003 $ | 3,133 $                  | 1,633 $                  | 1,303 $                 | 1,303 $                 |

<!-- pricing:end -->

Verifica del margine (FR-003, test `test/scripts/pricing.test.ts`): con il costo di calcolo misurato moltiplicato per tre il netto resta positivo in tutte le combinazioni; il caso peggiore è GOLD con 10 attività in modalità autonoma (0,8 × 0,046 − 3 × 0,0014 − 0,0001 = circa 0,032 $).

## Scelte

- **Eventi automatici tolti** (`apify-actor-start`, `apify-default-dataset-item`): scatterebbero prima della validazione o per il riepilogo, contro il principio II. L'evento di avvio regalerebbe i primi 5 secondi di calcolo, cioè circa metà del calcolo misurato: meno di 0,0007 $ per run a cui si rinuncia.
- **Importo minimo del limite di spesa**: 0,07 $, cioè un report da 10 attività al livello FREE. In modalità autonoma il limite deve coprire anche lo scraper, che rifiuta di partire con un limite sotto 0,50 $ (`minimalMaxTotalChargeUsd`, provato il 2026-12-19): il minimo per una ricerca nuova è quindi circa 0,58 $ (0,05 + 10 × 0,002 + 0,50 + 0,005 per l'LLM), e il messaggio di errore lo dice.
- **Costi della piattaforma a carico del gestore**, non passati ai clienti: passarli sarebbe meno trasparente e abbasserebbe il punteggio di qualità nello Store, e sono già trascurabili.
- **Sconti dello Store attivi**: prezzi più bassi per SILVER e GOLD, come fa lo scraper.

## Cambiare i prezzi

Ridurre un prezzo o togliere un evento ha effetto subito. Aumentare un prezzo, aggiungere un evento a pagamento o cambiare modello è un "cambio significativo": con clienti paganti entra in vigore dopo 14 giorni di preavviso, una volta al mese, e non si annulla senza il supporto di Apify. Prima del primo cliente pagante ogni cambio ha effetto subito: conviene correggere i prezzi subito dopo la verifica dell'addebito, prima di promuovere l'actor.

## Confronto con lo Store (2026-12-19, API pubblica dello Store, prezzi del livello FREE)

| Actor                                                        | Cosa fa                                | Prezzo per 100 attività          | Rispetto al nostro report                                                                                  |
| ------------------------------------------------------------ | -------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `compass/crawler-google-places` (Google Maps Scraper)        | dati grezzi delle attività             | 0,40 $                           | è la nostra fonte: noi aggiungiamo analisi, report e risposte alla domanda, a 0,25 $                       |
| Add-on "competitor analysis" dello stesso scraper            | analisi dei concorrenti di un'attività | 2,50 $ (0,025 $ per concorrente) | analisi più profonda per attività (recensioni); il nostro report guarda l'area e i lead, non le recensioni |
| `lukaskrivka/google-maps-with-contact-details`               | attività con contatti                  | 0,50 $                           | dati per il contatto, nessuna analisi né priorità                                                          |
| `blackfalcondata/google-maps-no-website-leads-scraper`       | attività senza sito                    | 0,36 $                           | una sola lacuna, senza punteggio; il modulo `leads` ne combina cinque con la domanda                       |
| `memo23/immobilienscout24-scraper`, evento "market-analysis" | analisi di mercato immobiliare         | 0,15 $ per analisi               | stesso ordine di prezzo per un'analisi, in un altro settore                                                |

Il nostro prezzo (0,25 $ per 100 attività al livello FREE) costa poco più della metà dello scraper che il cliente paga già in modalità autonoma, e un decimo dell'add-on di analisi dei concorrenti.
