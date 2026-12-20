# Verifica dell'addebito dopo la pubblicazione

Requisito T4, spec 010 US3 (FR-010–FR-013, research R9). Le run del gestore sul proprio actor non vengono addebitate, quindi chi paga cosa si vede solo con un **conto di prova** diverso da quello di Marco. Le voci attese sono scritte prima della prova; la colonna "Osservato" si compila dopo. Ogni run solo con l'ok di Marco; costo stimato per il conto di prova sotto 0,50 $.

## Preparazione

1. Conto Apify di prova (anche con piano gratuito: le voci di spesa si vedono; l'incasso del gestore invece no, e si verifica col primo cliente pagante).
2. Sul conto di prova caricare la fixture di Milano come dataset (`test/fixtures/milano-ristoranti-farmacie.json`, nome `gmaps-report-fixture-milano`).
3. Limite di spesa per run: 1 $ in tutte e tre le run.
4. Annotare prima delle run: credito residuo del conto di prova; utilizzo della piattaforma del gestore nel giorno.

## Run

| # | Ingresso | Domanda |
|---|---|---|
| A | ricerca `pizza` @ `Bergamo, Italy`, `maxPlaces` 20 | Which pizzerias should I contact first? |
| B | `datasetId` della fixture di Milano, `maxPlaces` 100 | dove conviene aprire una farmacia? |
| C | `datasetId` inesistente (`does-not-exist`) | farmacie aperte la notte |

## Voci attese

Prezzi del livello FREE (conto di prova gratuito).

| Run | Conto | Voce | Atteso | Osservato | ID della run | Esito |
|---|---|---|---|---|---|---|
| A | prova | evento `report` del nostro actor | 1 × 0,05 $ | | | |
| A | prova | evento `place-analyzed` | = attività analizzate (≤ 20) × 0,002 $ | | | |
| A | prova | run figlia di `compass/crawler-google-places`, eventi `place-scraped` | ≈ 20 × 0,004 $, con il limite della run figlia ≤ quota calcolata | | | |
| A | prova | uso di `apify/openrouter` | ≈ 0,002–0,004 $ | | | |
| A | gestore | utilizzo della piattaforma della nostra run | ≈ 0,0014 $ (Apify lo copre per i clienti gratuiti: può non comparire) | | | |
| A | gestore | record anonimo (dataset `gmaps-report-telemetry-AAAA-MM`) | 1 record, `operatorRun: false`, `charged` uguale agli eventi del conto di prova | | | |
| B | prova | evento `report` | 1 × 0,05 $ | | | |
| B | prova | evento `place-analyzed` | = attività analizzate (≤ 100) × 0,002 $ | | | |
| B | prova | scraper | nessuna run figlia | | | |
| B | prova | uso di `apify/openrouter` | ≈ 0,002–0,004 $ | | | |
| B | gestore | record anonimo | 1 record, `operatorRun: false`, eventi uguali | | | |
| C | prova | eventi del nostro actor | **nessuno** (principio II) | | | |
| C | prova | scraper e LLM | nessuno | | | |
| C | gestore | record anonimo | 1 record `rejected` / `acquire` / `dataset-not-found`, `operatorRun: false` | | | |
| tutte | gestore | eventi o run dello scraper o dell'LLM addebitati al gestore | **nessuno** | | | |

Dove guardare: nel conto di prova, Billing → utilizzo per actor e dettaglio della run (scheda con gli eventi addebitati e le run figlie); nel conto del gestore, Insights → Analytics dell'actor, Billing → utilizzo della piattaforma, e i record con `npx tsx scripts/telemetry-report.ts --from AAAA-MM`.

## Se qualcosa non torna

Se lo scraper o l'LLM risultano addebitati al gestore, o un evento ha un prezzo diverso da quello del listino: l'actor non si promuove, si ricalcola `docs/prezzi.md` con i costi reali e Marco decide i nuovi prezzi (FR-013). Prima del primo cliente pagante i cambi di prezzo hanno effetto subito.

## Esito (2026-12-20)

Prova fatta da Marco con un conto di prova gratuito (diverso dal suo), build 0.1.38, limite di spesa 1 $ in tutte le run. Cambiamenti rispetto al piano: la run B ha usato il dataset prodotto dallo scraper nella run A (rendere leggibile la fixture di Milano dal conto del gestore è stato bloccato); una run in più (D) è partita per sbaglio come ricerca nuova da 100 luoghi.

| Run | ID | Ingresso | Eventi addebitati | Atteso | Esito |
|---|---|---|---|---|---|
| A | `M8aoaSqiMkITGhu8e` | ricerca pizza @ Bergamo, 20 luoghi | report 1 (0,05 $) + place-analyzed 20 (0,04 $) = 0,090 $ | 0,09 $ | ✅ |
| A | run figlia di Google Maps Scraper | 20 luoghi | 0,08 $ sul conto di prova | ≈ 0,08 $ | ✅ |
| B | `zzGqfy6UNgH2BobSg` | `datasetId` della run A (20 righe) | report 1 + place-analyzed 20 = 0,090 $; nessuna run dello scraper | 0,09 $ | ✅ |
| D | `xi76s1HrLpffgFhQK` | ricerca pizza @ Bergamo, 100 luoghi | report 1 + place-analyzed 99 = 0,248 $ (1 attività chiusa temporaneamente non addebitata) | 0,248 $ | ✅ |
| C | `PYYDIOEU7oOWeByuT` | `datasetId` `does-not-exist` | 0 $ (run fallita in 1 s con messaggio `Dataset "does-not-exist" was not found…`) | 0 $ | ✅ |

- **Conto di prova**: utilizzo da 0,00 $ a 1,00 $ in tutto, coerente con eventi (0,428 $), scraper (≈ 0,08 + 0,40 $) e LLM.
- **LLM** (`apify/openrouter`): addebitato al conto di prova. Una run "standby" da circa 1,5 minuti per report, circa 0,02 $ ciascuna; decine di run da 1 s a 0 $ con stato "Unexpected issue occurred" durante la run A (riavvii del server standby; la composizione della run A è durata 59 s invece di 7–9 s). **Scostamento**: sul piano gratuito l'evento `openrouter-api-usage` costa 0,0001 $ per unità invece di 0,00001 $ (10 volte la tariffa a pagamento), più 0,001 $ di avvio. L'LLM costa quindi a un cliente gratuito 0,02–0,034 $ a report, non 0,003 $: README, tabelle (`OPENROUTER` in `scripts/pricing/prices.ts`) e `docs/prezzi.md` corretti. Nessun effetto sui prezzi del gestore: lo paga il cliente.
- **Gestore**: nessuna run dello scraper o dell'LLM sul conto di Marco negli orari della prova; 4 record anonimi in `gmaps-report-telemetry-2026-12` (A, B, D `delivered`, C `rejected` / `acquire` / `dataset-not-found`), tutti `operatorRun: false`. L'incasso del gestore non si vede con un cliente gratuito: si verifica col primo cliente pagante.
- **Decisione**: prezzi confermati; requisiti M3 e T4 aggiornati.
