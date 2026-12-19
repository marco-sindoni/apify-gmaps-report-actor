# Ricerca: Monetizzazione e lancio (010)

Fonti lette il 2026-12-19: documentazione di Apify sul pay per event (`apify/apify-docs`, `sources/platform/actors/monetizing/`), API pubblica dello Store (`api.apify.com/v2/acts/...`), tipi di `apify` e `apify-client` installati, codice su `main` (fino alla 013), run reali in `docs/run-reali*.md`.

## R1. Prezzi e calcolo del margine

- **Decision**: prezzi del livello "medio" scelto da Marco (FR-002). Il calcolo del documento dei prezzi usa: incasso = 80% degli eventi; costo del gestore = calcolo della run (massimo misurato 0,0014 $ in modalità autonoma, 0,0008 $ da dataset) + registrazione anonima (< 0,0001 $), entrambi moltiplicati per tre per la verifica di FR-003; per i clienti con piano gratuito incasso e costo sono zero per il gestore (li copre Apify).
- **Rationale**: formula della documentazione (`profit = 0.8 × revenue − platform costs`, solo utenti paganti). Il caso peggiore (10 attività, GOLD, modalità autonoma) dà 0,8 × 0,036 − 3 × 0,0015 = 0,024 $: positivo.
- **Alternatives considered**: passare l'uso della piattaforma ai clienti ("Users absorb platform costs"), scartato: meno trasparente, abbassa il punteggio di qualità nello Store e i costi sono già trascurabili.

## R2. Una sola fonte per i prezzi nel repository

- **Decision**: un file `scripts/pricing/prices.ts` con il listino approvato, i costi misurati (con fonte e data) e il listino dello scraper per livello. Uno script `npx tsx scripts/pricing/build-tables.ts` genera le tabelle di costo totale e margine e le scrive fra due marcatori in `docs/prezzi.md` (italiano) e nel README (inglese). Un test controlla che le tabelle nei due file siano aggiornate, come già si fa per `library.json`.
- **Rationale**: SC-001 e SC-006 chiedono che README e documento dei prezzi coincidano e siano ricalcolabili; generandole dallo stesso file non possono divergere. I prezzi veri stanno nella console di Apify: il codice dell'actor li legge a ogni run dal gestore degli addebiti (già così dalla 006) e non usa questo file.
- **Alternatives considered**: tabelle scritte a mano, scartate (divergono al primo cambio di prezzo); leggere i prezzi dalla console nello script, scartato (servirebbe il token di Marco e l'actor pubblicato).

## R3. Limite di spesa che copre anche lo scraper

- **Decision**: in modalità autonoma la fase "limite di spesa" (1b, `src/output/budget.ts`) riserva tre quote: eventi del report, scraper, una riserva fissa di 0,01 $ (LLM e avvio dello scraper). Attività coperte = ⌊(limite − già addebitato − `report` − riserva) / (`place-analyzed` + prezzo per attività dello scraper)⌋, tenendo conto che lo scraper cerca `⌈maxPlaces / termini⌉` attività per termine. La run dello scraper parte con `maxTotalChargeUsd` = quota dello scraper (opzione supportata da `Actor.call`, tipi di `apify-client`: "Maximum cost in USD, only for pay-per-event Actors"). In modalità da dataset la regola resta quella della 006.
- **Rationale**: oggi `createApifyGateway` lancia lo scraper senza limite, quindi il limite del cliente copre solo i nostri eventi. Il numero di attività cercate già limita la spesa dello scraper; il limite passato alla run figlia la rende garantita dalla piattaforma anche se il prezzo stimato fosse sbagliato.
- **Da verificare con una run reale prima della pubblicazione** (con l'ok di Marco, circa 0,10 $): lo scraper ha un importo minimo del limite (`minimalMaxTotalChargeUsd` = 0,50 $). Non è documentato se una chiamata con un limite più basso viene rifiutata, alzata o accettata. Il piano prevede i due esiti: se accettata, nessuna regola in più; se rifiutata, in modalità autonoma il limite minimo diventa 0,50 $ + `report` + 10 `place-analyzed` e la run si ferma prima dello scraper con il messaggio di FR-007.
- **Alternatives considered**: non passare limiti alla run figlia e fidarsi della stima, scartato (un aumento di prezzo di compass farebbe superare il limite del cliente); chiedere al cliente due limiti separati, scartato (input più complicato).

## R4. Prezzo dello scraper al momento della run

- **Decision**: la run legge il listino pubblico dello scraper (`Actor.apifyClient.actor('compass/crawler-google-places').get()`, campo `pricingInfos`, ultimo elemento, evento `place-scraped`). Livello del cliente: `APIFY_USER_IS_PAYING` (`Actor.configuration`): non pagante → prezzo FREE, pagante → prezzo BRONZE (il più alto fra i livelli a pagamento, quindi la stima è prudente per SILVER e GOLD). Se la lettura fallisce o il formato non è quello atteso: prezzi di riserva in `src/acquire/constants.ts` (0,004 $ e 0,003 $, listino del 2026-12-19) e una riga nel log. Lettura con timeout di 5 s.
- **Rationale**: la documentazione indica proprio `APIFY_USER_IS_PAYING` per conoscere il livello; leggere un actor pubblico non richiede permessi pieni (l'actor gira con permessi limitati). Sovrastimare toglie solo qualche attività ai clienti SILVER e GOLD, mai supera il limite.
- **Alternatives considered**: leggere il livello esatto con `users/me`, scartato (dati privati del cliente, permessi incerti con permessi limitati); solo prezzi fissi nel codice, scartato (compass ha già cambiato modello di prezzo una volta).

## R5. Eventi automatici e importo minimo del limite

- **Decision**: nella console si tolgono `apify-actor-start` e `apify-default-dataset-item` (requisito M1). Importo minimo del limite (`minimalMaxTotalChargeUsd`) = `report` + 10 `place-analyzed` al livello FREE = 0,06 $. Il documento dei prezzi riporta il costo della rinuncia all'evento di avvio: Apify regalerebbe i primi 5 s di calcolo, cioè circa metà del calcolo misurato (run da 5–13 s), meno di 0,0007 $ per run.
- **Rationale**: il principio II vieta addebiti prima della validazione; il guadagno sarebbe di frazioni di millesimo.
- **Alternatives considered**: tenere l'evento di avvio a 0,00005 $, scartato per il principio II.

## R6. Memoria della run

- **Decision**: `maxMemoryMbytes: 1024` in `.actor/actor.json` (minimo 512 e predefinito 1.024 invariati).
- **Rationale**: raccomandato dalla documentazione per i prezzi a evento (il calcolo lo paga il gestore); memoria massima misurata 189 MB.
- **Alternatives considered**: predefinito 512 MB, rimandato: le durate misurate sono a 1.024 MB e il risparmio è sotto 0,0005 $ per run.

## R7. README pubblico e documentazione per gli sviluppatori

- **Decision**: `README.md` diventa il README dello Store in inglese: titolo, cosa produce, per chi, esempi di report (inglese e italiano), come si usa (due modalità), input, output (report, dettaglio, riepilogo), costo totale (tabella generata, R2), lingue (FR-014a), limiti dichiarati, privacy (sezione della 013 estesa, FR-015), domande frequenti. Le istruzioni per gli sviluppatori (comandi, mappa, telemetria, variabili d'ambiente) passano in `docs/sviluppo.md` in italiano; `CLAUDE.md` vi rimanda. Le descrizioni di `maxPlaces`, `datasetId` e del campo della domanda nell'input schema riportano il costo per 100 attività e il rimando alla privacy.
- **Rationale**: Apify mostra `README.md` come pagina dello Store; la costituzione chiede documenti di progetto in italiano.
- **Alternatives considered**: README separato in `.actor/README.md`, scartato: la piattaforma usa quello alla radice e due README divergerebbero.

## R8. Esempi di report nel README

- **Decision**: due report di esempio prodotti con run reali in modalità dataset sulle fixture (Milano in italiano, New York in inglese; con l'ok di Marco, circa 0,01 $), salvati in uno store con nome sull'account di Marco (`gmaps-report-examples`) e collegati dal README con un link pubblico; più due immagini PNG della parte alta dei report, generate in Chromium dalle stesse pagine e salvate nello stesso store, mostrate nel README.
- **Rationale**: lo Store mostra immagini con URL assoluto; il repository è privato, quindi le immagini non possono stare su GitHub. Un report vero vale più di una descrizione. I dati delle fixture sono pubblici (Google Maps).
- **Alternatives considered**: solo immagini, scartato (il valore è l'interattività); anteprime con LLM simulato, scartate (testi generici, non rappresentano il prodotto).
- **Da decidere nell'implementazione**: se lo store con nome può avere accesso pubblico in lettura o servono link firmati senza scadenza; il quickstart lo verifica.

## R9. Verifica dell'addebito dopo la pubblicazione

- **Decision**: `docs/verifica-addebito.md` contiene prima della prova la tabella delle voci attese (data-model, `BillingCheck`) e dopo la prova quelle osservate. Tre run dal conto di prova (autonoma 20 attività, dataset con la fixture di Milano caricata sul conto di prova, dataset inesistente), con limite di spesa 1 $. Si leggono: nel conto di prova, Billing → utilizzo per actor (eventi del nostro actor, run dello scraper, `apify/openrouter`); nel conto del gestore, Insights → analytics dell'actor e utilizzo della piattaforma. Il record anonimo della 013 di ogni run deve avere `operatorRun: false` ed eventi uguali (FR-011a).
- **Rationale**: le run del gestore sul proprio actor non vengono addebitate; solo un altro conto mostra l'addebito vero. Un conto gratuito basta per vedere chi paga cosa (non l'incasso, che si vede col primo cliente pagante).
- **Alternatives considered**: chiedere a un amico di provare, scartato per la prima verifica (serve accesso alle due console).

## R10. Licenza Geoapify

- **Decision**: bozza della richiesta in inglese in `docs/geoapify-richiesta.md` (FR-020); Marco la invia dal proprio indirizzo al supporto di Geoapify. La risposta va nel requisito O11. Se positiva: Marco crea l'account gratuito, si prova `npx tsx scripts/render-preview.ts --real-tiles milano` (6 crediti, gratis), poi si impostano le variabili della mappa sull'actor pubblico con il suo ok. Nessun codice nuovo: interruttore, tetto e attribuzione sono già della 005.
- **Rationale**: il sito di Geoapify non è raggiungibile dal cloud e le condizioni lette nella 005 non parlano di tessere incorporate in file consegnati.
- **Alternatives considered**: cambiare fornitore, rimandato: serve solo se la risposta è negativa.

## R11. Pagina dello Store e passi nella console

- **Decision**: `docs/lancio.md` con la lista ordinata dei passi (dati di fatturazione, monetizzazione con prezzi per livello e "Store discounts" attivi, evento principale `place-analyzed`, eventi automatici tolti, importo minimo 0,06 $, variabili d'ambiente FR-015a, controllo che `REPORT_LAYOUT_DIAGNOSTICS` non ci sia, pianificazione della pulizia attiva, categorie, pubblicazione, controllo della pagina). Titolo "Google Maps Market Report: Gaps, Leads & Opening Hours", slug `google-maps-market-report`, categorie Lead generation, Business, AI. Descrizioni degli eventi in inglese nel contratto. I passi si provano prima su una copia privata dell'actor (la configurazione della monetizzazione è visibile senza pubblicare).
- **Rationale**: le operazioni nella console richiedono l'account di Marco e i suoi dati di pagamento; una lista provata riduce gli errori su cambi che, con clienti paganti, richiedono 14 giorni di preavviso.
- **Alternatives considered**: configurare via API, scartato: la monetizzazione si imposta solo dalla console.

## R12. Confronto con l'add-on di compass

- **Decision**: con l'ok di Marco, una run dello scraper con l'add-on "competitor analysis" limitata a 10 concorrenti (al massimo 0,25 $ al livello FREE), sulla stessa ricerca di una run del nostro actor; confronto in `docs/confronto-compass.md`, sintesi di tre righe nel README ("How is this different…").
- **Rationale**: requisito L2; prezzo dell'add-on dal listino (0,025 $ FREE per concorrente).
- **Alternatives considered**: confronto dalla sola descrizione dello Store, scartato: non mostra cosa produce davvero.
