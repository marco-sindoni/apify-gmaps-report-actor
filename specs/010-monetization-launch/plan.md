# Implementation Plan: Monetizzazione e lancio

**Branch**: `claude/project-thread-xzoc83` (cartella `specs/010-monetization-launch`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: Bozza, in attesa dell'ok di Marco

## Summary

Poco codice, molti documenti e passi guidati. Le parti:

1. **Limite di spesa che copre lo scraper** (unica modifica sostanziale al codice). Oggi lo scraper parte senza limite. La fase 1b riserverà la quota dello scraper, leggendo il suo listino pubblico con riserva prudente, e lo lancerà con `maxTotalChargeUsd`. Il caso "lo scraper rifiuta limiti sotto 0,50 $" si verifica con una run reale prima della pubblicazione.
2. **Prezzi in un solo file** (`scripts/pricing/prices.ts`). Uno script genera le tabelle di costo totale e margine in `docs/prezzi.md` e nel README. Un test le tiene allineate e controlla il margine in tutte le combinazioni.
3. **README pubblico in inglese**: sezioni del contratto, esempi veri, costi, lingue, privacy estesa. Le istruzioni per gli sviluppatori vanno in `docs/sviluppo.md`. Nell'input schema, costi e rimando alla privacy.
4. **Documenti per i passi manuali di Marco**: `docs/lancio.md` (console, variabili, pubblicazione), `docs/verifica-addebito.md` (voci attese, poi osservate), `docs/geoapify-richiesta.md` (bozza della richiesta).
5. **Configurazione**: `maxMemoryMbytes: 1024`.

Le run a pagamento sono quattro, ognuna solo con l'ok di Marco: limite dello scraper (circa 0,10 $), esempi (circa 0,01 $), verifica dopo la pubblicazione (meno di 0,50 $, sul conto di prova), confronto con compass (al massimo 0,25 $). Anche la pubblicazione richiede il suo ok.

## Technical Context

**Language/Version**: TypeScript 5.9 strict, Node 22, ES modules

**Primary Dependencies**: nessuna nuova. SDK `apify` 4 (`Actor.call` con `maxTotalChargeUsd`, `Actor.configuration` per `userIsPaying`, `Actor.apifyClient` per il listino dello scraper).

**Storage**: nessuno nuovo nel codice dell'actor. Uno store con nome `gmaps-report-examples` sull'account di Marco per gli esempi del README, creato una volta da script.

**Testing**: Vitest. Budget e prezzo dello scraper con prezzi e limiti simulati. Tabelle generate aggiornate. Nomi nel README coerenti con input schema ed eventi. Margine in tutte le combinazioni. Nessuna rete nei test.

**Target Platform**: container Apify (`apify/actor-node:22`), pagina dello Store di Apify.

**Project Type**: modifiche a `src/output/budget.ts`, `src/acquire/` (gateway, prezzo, costanti), `src/pipeline.ts` (passaggio del limite), `.actor/` (actor.json, input schema), README e documenti, script dei prezzi.

**Performance Goals**: lettura del listino al massimo 5 s, in parallelo alla validazione dell'input. Nessun effetto sulla durata della modalità da dataset (lì il listino non si legge).

**Constraints**: il limite del cliente non si supera mai (SC-004). Nessun addebito prima della validazione (principio II). Prezzi nel codice solo come copia di riferimento per i documenti: l'actor li legge dalla piattaforma.

**Scale/Scope**: 1 modulo nuovo piccolo (`src/acquire/pricing.ts`), 1 esteso (`budget.ts`), 2 script, 5 documenti, README riscritto.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verifica | Esito |
|---|---|---|
| I. Calcolo nel codice, LLM sul minimo | Nessun cambio alla composizione. I costi del README sono calcolati da uno script | ✅ |
| II. Validare prima, addebitare dopo | Eventi automatici tolti. Con limite insufficiente la run si ferma prima dello scraper e senza addebiti. Il dataset incompatibile resta senza eventi, verificato anche sul conto di prova | ✅ |
| III. Dati estratti non fidati | Nessun nuovo punto in cui entrano dati estratti. Il listino dello scraper viene validato con uno schema e, se il formato è inatteso, si usa la riserva | ✅ |
| IV. Test sui dati reali | Test del budget con i prezzi reali del listino. Esempi del README prodotti dalle fixture reali | ✅ |
| V. Moduli piccoli, catalogo esplicito | Nessun modulo di analisi nuovo | ✅ |
| VI. Costi prevedibili | È lo scopo della spec: prezzi che coprono i costi (verificato da test), README col costo totale, limite di spesa esteso allo scraper | ✅ |

Nessuna violazione. **Ricontrollo dopo la Fase 1**: la lettura del listino è una chiamata in più verso l'API di Apify, senza dati del cliente, e fallisce in modo sicuro (prezzo più alto). Il limite passato allo scraper può solo ridurre la spesa. ✅

## Project Structure

### Documentation (this feature)

```text
specs/010-monetization-launch/
├── spec.md
├── plan.md              # questo file
├── research.md          # R1–R12
├── data-model.md        # PriceList, CostEstimate, SpendingCap esteso, ScraperPrice, BillingCheck, MapLicense
├── quickstart.md        # verifiche locali, prima e dopo la pubblicazione
├── contracts/
│   ├── budget.md        # limite di spesa con lo scraper, messaggi
│   └── store-launch.md  # identità, eventi, variabili, sezioni del README
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/
├── acquire/
│   ├── pricing.ts        # ScraperPrice: listino pubblico, livello da userIsPaying, riserva
│   ├── constants.ts      # prezzi di riserva dello scraper, riserva LLM, timeout del listino
│   └── gateway.ts        # Actor.call con maxTotalChargeUsd; getScraperListing
├── output/budget.ts      # SpendingCap con quota dello scraper e messaggi nuovi
└── pipeline.ts           # fase 1b: listino in modalità autonoma, limite passato all'acquisizione

.actor/actor.json         # maxMemoryMbytes 1024
.actor/input_schema.json  # descrizioni con costi e rimando alla privacy (src/input.ts invariato nei limiti)

scripts/pricing/prices.ts        # listino approvato, costi misurati, listino dello scraper
scripts/pricing/build-tables.ts  # genera le tabelle in docs/prezzi.md e README.md
scripts/publish-examples.ts      # carica report e immagini di esempio nello store gmaps-report-examples (con ok)

README.md                 # README dello Store, inglese
docs/sviluppo.md          # istruzioni per sviluppatori (dal README attuale), italiano
docs/prezzi.md            # calcolo dei prezzi
docs/lancio.md            # passi nella console e controlli prima e dopo la pubblicazione
docs/verifica-addebito.md # voci attese e osservate
docs/geoapify-richiesta.md # bozza della richiesta in inglese
docs/requisiti.md         # M1–M4, T4, L1, L2, O11 aggiornati

test/output/budget.test.ts, test/acquire/pricing.test.ts, test/docs/pricing-tables.test.ts, test/docs/readme.test.ts
```

**Structure Decision**: il prezzo dello scraper è un problema dell'acquisizione, quindi sta in `src/acquire/`. La regola di ripartizione del budget resta in `src/output/budget.ts`, accanto a quella della 006. Gli script dei prezzi stanno fuori da `src/` perché non girano nell'actor.

## Fasi di lavoro

1. **Fondamenta**: `prices.ts` con listino e costi misurati; generatore delle tabelle; test del margine (SC-002) e dell'allineamento (SC-001).
2. **US2, limite di spesa** (P1): `ScraperPrice` con riserva; `spendingCap` esteso; limite passato a `Actor.call`; messaggi; test delle combinazioni di SC-004; `maxMemoryMbytes`.
3. **US1, prezzi** (P1): `docs/prezzi.md` con tabelle generate, confronto con lo Store, costo della rinuncia all'evento di avvio.
4. **US4, README e Store** (P2): README in inglese secondo il contratto; `docs/sviluppo.md`; input schema; test dei nomi; `docs/lancio.md` con passi, eventi e variabili.
5. **US5, mappa** (P2): `docs/geoapify-richiesta.md`; O11 aggiornato quando arriva la risposta.
6. **Run prima della pubblicazione** (con ok): verifica del limite alla run dello scraper (R3) e, se serve, ramo "minimo 0,50 $"; esempi di report e immagini (R8).
7. **Chiusura del codice**: `docs/requisiti.md`, `docs/stato-progetto.md`, PR verso `main`.
8. **Dopo l'unione, guidato da Marco**: passi nella console su una copia privata, pubblicazione con il suo ok, verifica dell'addebito (US3) con `docs/verifica-addebito.md` aggiornato in una piccola PR, confronto con compass (US6) con ok.

## Complexity Tracking

Nessuna violazione della costituzione da giustificare.
