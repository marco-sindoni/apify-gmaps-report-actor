# Research: Output e pipeline completa

Fonti: il codice dell'SDK `apify` 4.0.0 e di `apify-client` 3.0.0 installati nel progetto (`node_modules/apify/dist/charging.*`, `actor.d.ts`, `apify-client/dist/resource_clients/key_value_store.js`), la documentazione dell'SDK sul pay-per-event (docs.apify.com, non raggiungibile dall'ambiente cloud: letta tramite i risultati di ricerca), le note della 002 e della 004.

## R1. Salvataggio dei record

**Decisione**: `Actor.setValue('report.html', html, { contentType: 'text/html; charset=utf-8' })` e `Actor.setValue('places.json', detail)` (JSON). Il report si salva per primo, poi `places.json`, poi il riepilogo con `Actor.pushData(summary)` senza nome di evento.

**Motivo**: l'output schema già presente punta a `records/report.html` e `records/places.json` dello store predefinito; il tipo di contenuto esplicito fa aprire il record come pagina nel browser e nell'iframe della console. L'SDK riprova da solo le scritture fallite; se una fallisce comunque, l'eccezione arriva a `main.ts`, che chiude con `Actor.fail` prima di qualsiasi addebito.

**Alternative**: store con nome (sopravvive alla conservazione della run, ma i dati di un utente finirebbero sull'account del gestore); report compresso (l'iframe della console non lo apre).

## R2. Link pubblici anche con storage privati

**Decisione**: i link nel riepilogo e nel messaggio di stato si ottengono con `(await KeyValueStore.open()).getPublicUrl(key)`. Sulla piattaforma l'SDK passa a `getRecordPublicUrl` di `apify-client`, che aggiunge `?signature=` (HMAC sulla chiave) quando lo store ha una chiave di firma, cioè quando l'utente ha reso privati gli storage. La firma vale solo per quel record. In locale il metodo restituisce un percorso di file, che va bene per i test.

**Motivo**: FR-004 senza codice nostro di firma. L'output schema della console usa invece i suoi modelli (`{{links.apiDefaultKeyValueStoreUrl}}`), con cui la console gestisce l'accesso da sola.

**Alternative**: costruire l'URL a mano (si rompe con gli storage privati).

## R3. Eventi e addebito

**Decisione**: due eventi, `report` e `place-analyzed`. Dopo il salvataggio dei tre output:

1. obiettivo: `report` = 1; `place-analyzed` = attività analizzate, oppure 0 se nessun modulo ha girato (FR-013);
2. da addebitare = obiettivo − `getChargingManager().getChargedEventCount(evento)` (mai sotto zero);
3. `Actor.charge({ eventName: 'report', count: 1, idempotencyKey: '<runId>-report' })`, poi `Actor.charge({ eventName: 'place-analyzed', count: n, idempotencyKey: '<runId>-places' })`;
4. se `chargedCount` < richiesto (limite raggiunto) o la chiamata lancia un'eccezione, avviso nel log con gli eventi non addebitati; la run resta riuscita (FR-015).

**Motivo**: l'SDK conserva i conteggi degli eventi addebitati nel record `APIFY_ACTOR_CHARGING_STATE` dello store predefinito e li ricarica dopo una migrazione o un riavvio; sottrarli evita il doppio addebito anche quando la run ripete tutte le fasi (FR-014). La chiave di idempotenza copre solo le ripetizioni entro tre minuti, quindi serve in più, non al posto del conteggio. L'evento `report` va per primo perché è quello che conta di più se il limite si esaurisce.

Nelle run non pay-per-event (il gestore, o l'actor non ancora monetizzato) `Actor.charge` non addebita nulla; con `ACTOR_TEST_PAY_PER_EVENT=true` e i prezzi in `APIFY_ACTOR_PRICING_INFO` l'SDK simula l'addebito in locale e registra ogni evento nel dataset `charging-log` (vietato sulla piattaforma). Questo è il test di integrazione di FR-016; i test unitari usano un `Charger` simulato.

**Alternative**: un evento per attività alla volta (1.000 chiamate API); addebito all'inizio con rimborso (non esiste rimborso); `Actor.pushData` con nome di evento (lega l'addebito al riepilogo, ma noi addebitiamo per attività, non per elemento).

**Vincolo per la 010**: gli eventi automatici `apify-actor-start` e `apify-default-dataset-item` non vanno messi nei prezzi, o vanno a zero: il primo scatta prima della validazione, il secondo scatterebbe a ogni riepilogo. Se la piattaforma li rendesse obbligatori, deviazione da dichiarare.

## R4. Controllo del limite di spesa (fase 1b)

**Decisione**: dopo la lettura dell'input e prima dell'acquisizione:

- se la run non è pay-per-event o non ha limite (`getMaxTotalChargeUsd()` infinito), nessun tetto;
- altrimenti, con `p_r` e `p_a` i prezzi di `report` e `place-analyzed` dalla configurazione della run e `L` il limite meno quanto già addebitato: `coperte = floor((L − p_r) / p_a)` (se `p_a` = 0, nessun tetto);
- `coperte` < 10 → `failed` con il messaggio "Your maximum cost per run (X $) does not cover a report with at least 10 places: set it to at least Y $.", nessun evento, nessuna run dello scraper;
- `coperte` < `maxPlaces` → `maxPlaces = coperte` per acquisizione e validazione, avviso nel log, campo `limitReduced` nel riepilogo.

**Motivo**: FR-012 e SC-003. Il calcolo è una funzione pura (`spendingCap`) testata con prezzi e limiti diversi; la lettura di prezzi e limite passa dal `Charger`.

**Nota**: il costo della run figlia dello scraper non è un evento nostro e non entra nel calcolo; se la piattaforma lo addebita all'utente lo vedrà nella sua run dello scraper (verifica T4 nella 010).

## R5. Riepilogo per gli agenti

**Decisione**: un oggetto Zod chiuso con `formatVersion: 1`, sempre in inglese (è per macchine; la lingua del report sta nel campo `language`). Contenuto in [data-model.md](./data-model.md#runsummary) e [contracts/output.md](./contracts/output.md). Scelte principali:

- `keyFindings`: per ogni run di modulo, le metriche di testata già dichiarate (`headline` della 004) come `{ runId, metric, label, value }`, `value` numero non formattato;
- `topRows`: per ogni tabella principale le prime 5 righe con i soli campi elencati in `summaryColumns` della dichiarazione della tabella (per `leads.all`: `rank`, `name`, `category`, `score`, `gaps` come codici, `contact`, `rating`, `reviewsCount`);
- testi estratti troncati a 120 caratteri; `notes` solo `{ code, message }`, senza `details` (testi dell'LLM);
- verifica con lo schema e del peso (< 20 KB) prima della scrittura: se supera, si tolgono le righe da `topRows` dalla fine fino a starci.

La vista `summary` di `dataset_schema.json` mantiene `query`, `keyFindings`, `reportUrl`, `detailsUrl` e aggiunge `placesAnalyzed`.

**Alternative**: `keyFindings` come frasi (sarebbero testo da tradurre e potenziale veicolo di istruzioni); riepilogo nella lingua del report (gli agenti leggono meglio un formato fisso).

## R6. Dettaglio `places.json`

**Decisione**: `{ formatVersion: 1, generatedAt, source, counts, places: [...] }`. Ogni voce: i campi di `Place` più `address` e `mapsUrl` (nuovi, nullable, presi da `address` e `url` della riga dello scraper in `normalize.ts`), e `results: { [runId]: { ...campi } }` per ogni tabella con `placeKey` (per `leads.all`, chiave `id`: `rank`, `score`, `gaps` come codici, `possibleChain`). `counts` riprende `QualityReport`: righe lette, valide, non valide, chiuse, duplicate, oltre il limite.

Con 2.000 righe la stima è ~1,5 KB per voce, circa 3 MB. Tetto 8 MB: oltre, si tolgono `serviceHours` e `attributes` e lo si dichiara nel log (caso non atteso).

**Alternative**: le righe grezze dello scraper (già nel dataset dello scraper, e conterrebbero testi delle recensioni); un CSV (O7, dopo il lancio).

## R7. Messaggio di stato, log e memoria

**Decisione**: a fine run riuscita `Actor.setStatusMessage('Report ready: 87 places analyzed. <link>', { isStatusMessageTerminal: true })`; a fine run fallita il messaggio di `Actor.fail`. Il log di fine run aggiunge pesi dei tre output, eventi addebitati per tipo e durata di ogni fase (misurata nella pipeline).

Memoria: `actor.json` fissa `minMemoryMbytes: 512` e `defaultMemoryMbytes: 1024`; il tempo massimo predefinito (1.800 s) si imposta nelle impostazioni dell'actor sulla console e nello script delle run reali. I valori si confermano con le misure delle run reali (picco di memoria nelle statistiche della run).

## R8. Dove lanciare le run reali

**Decisione proposta**: dal cloud, dopo che Marco aggiunge `api.apify.com` agli host permessi dell'ambiente cloud "Apify" (Project settings > ambiente). L'ambiente ha già `APIFY_TOKEN`. Nel cloud serve `NODE_USE_ENV_PROXY=1` (nota della prova del 18 dicembre).

Passi dello script `scripts/real-runs.ts --confirm-paid-run`:

1. carica le due fixture come dataset con nome sull'account di Marco (una volta; se esistono, le riusa);
2. costruisce l'actor privato con `npx apify-cli push` (build sulla piattaforma dal sorgente);
3. lancia 12 run in modalità dataset, una per domanda di `scripts/compose-eval.ts` (`QUESTIONS`, riusate), e una ricerca da 20 attività (`"pizza"`, `"Bergamo, Italy"`), una alla volta;
4. per ogni run legge riepilogo, statistiche (costo, durata, memoria) e la riga `Composition summary` del log (chiamate, token, costo dell'LLM); confronta la scelta con quella attesa;
5. scrive `docs/run-reali.md` con la tabella degli esiti, SC-005 della 004 e il costo medio per report.

**Alternativa**: lanciare tutto dal computer di Marco tramite Remote Control, dove la CLI di Apify è già collegata. Funziona, ma richiede che il computer sia acceso e va contro la preferenza per il cloud.

**Perché non `compose-eval.ts` così com'è**: il proxy OpenRouter di Apify risponde solo da dentro una run. Le 12 run vere dell'actor fanno la stessa prova sul prodotto completo, compreso salvataggio e scheda Output.

## R9. Stima del costo delle run reali

| Voce | Stima |
|---|---|
| Build dell'actor sulla piattaforma | ~0,02 $ |
| 12 run in modalità dataset, 1 GB, ~1 min ciascuna (calcolo) | ~0,10 $ |
| LLM delle 12 run (stima della 004) | ~0,02 $ |
| Run autonoma da 20 attività: scraper + calcolo + LLM | ~0,15 $ |
| Caricamento delle fixture e letture | trascurabile |
| **Totale** | **~0,30 $**, sotto 1 $ |

Le run del gestore sul proprio actor non generano eventi a pagamento: si paga solo l'uso della piattaforma. Le run si lanciano solo dopo l'ok di Marco su questa stima.
