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

## Esito

_Da compilare dopo la prova: data, conto di prova usato, scostamenti e decisioni. Poi aggiornare M3 e T4 in `docs/requisiti.md`._
