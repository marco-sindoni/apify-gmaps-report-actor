# Research: Report sull'andamento dell'actor a richiesta

Verifiche fatte il 2026-12-20 dal container cloud con il token dell'operatore e sul repository `apify/apify-docs` (OpenAPI e pagine della piattaforma).

## R1. Fonti disponibili

- **Decisione**: tre fonti automatiche (actor, consumi, telemetria) e una manuale facoltativa (export di Insights).
- **Motivi**: l'OpenAPI di Apify non ha endpoint per Insights (nessun risultato per "analytics", "insight", "payout", "revenue" fuori dai prezzi). La documentazione (`platform/actors/monetizing/index.mdx`, "Actor analytics") dice che le metriche di Analytics "can be exported as JSON" dalla console. Sono disponibili:
  - `GET /v2/acts/appgrove~google-maps-market-report`: `stats` (totalUsers, totalUsers7Days/30Days/90Days, totalRuns, totalBuilds, lastRunStartedAt, actorReviewCount, actorReviewRating, bookmarkCount, `publicActorRunStats30Days` con SUCCEEDED/FAILED/ABORTED/TIMED-OUT/TOTAL, solo per actor pubblici ed escluse le run del proprietario) e `pricingInfos` (prezzi per evento e per fascia, `apifyMarginPercentage`);
  - `GET /v2/users/me/usage/monthly`: ciclo di fatturazione, totale e consumi per servizio e per giorno; `GET /v2/users/me/limits`: limite mensile;
  - i dataset della telemetria (spec 013).
- **Alternative scartate**: l'API interna della console usata dalla pagina Insights (richiede la sessione di login, non è documentata, può cambiare senza preavviso); estensioni del browser e actor di terzi che stimano i ricavi (stesse stime, più un terzo con accesso ai dati).

## R2. Costo

- **Decisione**: dichiarato come "sotto 0,001 $ per report", non "0 $".
- **Motivi**: le chiamate all'API non costano, ma le letture dei dataset sì: nei consumi di dicembre `DATASET_READS` costa circa 0,0004 $ ogni 1.000 elementi letti. Un report legge i record di due periodi; con 2.000 run al mese sono circa 4.000 letture, cioè 0,0016 $, e con i volumi attuali (decine di record) meno di un millesimo di centesimo. SC-002 della spec si legge in questo senso (spesa trascurabile, nessun LLM); la nota è riportata in `docs/sviluppo.md`.

## R3. Stima dei ricavi

- **Decisione**: `ricavo lordo = Σ eventi × prezzo`, calcolato per la fascia più economica e per la più cara tra quelle di `pricingInfos`; quota dell'operatore = lordo × (1 − `apifyMarginPercentage`). Gli eventi vengono dal campo `charged` dei record dei clienti, giorni esclusi tolti.
- **Motivi**: la telemetria non registra la fascia del cliente (scelta di privacy della 013). Con i prezzi di oggi: report 0,03–0,05 $, place-analyzed 0,0016–0,002 $. Esempio della spec: 3 report e 139 attività danno 0,3124–0,428 $ lordi, 0,2499–0,3424 $ per Marco.
- **Limiti dichiarati nella pagina**: prezzi attuali anche per eventi passati; i costi della piattaforma per le run dei clienti paganti, che con il pay per event paga il creatore, non sono nella stima; le run senza record (telemetria fallita) mancano.

## R4. Export di Insights

- **Decisione**: lettore con schema Zod ricavato da un export vero, scaricato da Marco; finché non c'è, la fase resta bloccata e il report usa la stima.
- **Motivi**: il formato non è documentato. Inventarlo produrrebbe un lettore che non riconosce i file veri. Il controllo del periodo (FR-007) confronta le date dell'export con il periodo del report.

## R5. Pagina

- **Decisione**: HTML statico con CSS incluso, senza JavaScript; tabelle dentro contenitori con scorrimento proprio; barre in CSS; tema chiaro con `prefers-color-scheme` per il tema scuro; numeri in formato italiano (`Intl.NumberFormat('it-IT')`).
- **Motivi**: Marco legge dal telefono Android, dove i file .html allegati si vedono come codice: la pagina va pubblicata come artifact (memoria del progetto). Senza script non ci sono problemi di CSP e la pagina pesa poco. L'escape riusa la stessa regola di `src/render/document.ts` (funzione locale, per non trascinare il renderer negli script).
- **Alternative scartate**: riusare il renderer OpenUI dei report (troppo pesante, pensato per dati delle attività); grafici con una libreria JS (inutile per poche barre).

## R6. Richiesta in chat

- **Decisione**: procedura in `docs/sviluppo.md`: `NODE_USE_ENV_PROXY=1 npx tsx scripts/business-report.ts --from AAAA-MM`, poi pubblicazione di `report.html` come artifact privato e risposta con il link e le righe del riepilogo markdown.
- **Motivi**: è il modo in cui Marco lavora già con i thread; il cloud raggiunge `api.apify.com` con `APIFY_TOKEN` (verificato: telemetria di dicembre letta, 16 record). Un report automatico mensile resta fuori (Assumptions della spec).
