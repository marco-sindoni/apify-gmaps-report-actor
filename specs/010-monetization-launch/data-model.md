# Modello dei dati: Monetizzazione e lancio (010)

Entità nuove o estese. I nomi in inglese sono quelli del codice; i documenti restano in italiano.

## PriceList (`scripts/pricing/prices.ts`, solo per documenti e test)

| Campo | Tipo | Regole |
|---|---|---|
| `listedAt` | data ISO | data del listino approvato (2026-12-19) |
| `events.report` | `Record<Tier, number>` | FREE 0,05 · BRONZE 0,05 · SILVER 0,04 · GOLD 0,03 $ |
| `events.placeAnalyzed` | `Record<Tier, number>` | FREE 0,001 · BRONZE 0,001 · SILVER 0,0008 · GOLD 0,0006 $ |
| `minimalMaxTotalChargeUsd` | number | `report` FREE + 10 × `placeAnalyzed` FREE, arrotondato per eccesso al centesimo (0,06 $) |
| `scraper.placeScraped` | `Record<Tier, number>` + `readAt` | listino compass: 0,004 · 0,003 · 0,002 · 0,0015 $ (2026-12-19) |
| `measured` | oggetto | `computeDatasetUsd` 0,0008, `computeSearchUsd` 0,0014, `llmUsd` 0,0033, `telemetryUsd` 0,0001, ciascuno con il file di origine |

`Tier` = `FREE | BRONZE | SILVER | GOLD`. I prezzi veri stanno nella console; questo file è la copia di riferimento da cui si generano le tabelle. Un test verifica che i prezzi rispettino FR-003 (margine positivo con calcolo × 3).

## CostEstimate (generato, righe delle tabelle)

| Campo | Regole |
|---|---|
| `places` | 10, 100, 1.000 |
| `mode` | `search` (autonoma) o `dataset` |
| `tier` | uno dei quattro |
| `eventsUsd` | `report` + `places` × `placeAnalyzed` |
| `scraperUsd` | `places` × `placeScraped` del livello, 0 in modalità dataset |
| `llmUsd` | `measured.llmUsd` |
| `customerTotalUsd` | somma delle tre voci |
| `operatorNetUsd` | 0,8 × `eventsUsd` − (calcolo della modalità + telemetria); 0 per FREE (cliente gratuito: Apify copre i costi, nessun incasso) con nota |

## SpendingCap (esteso, `src/output/budget.ts`)

Varianti invariate (`none`, `reduced`, `insufficient`); nuovi campi:

| Campo | Quando | Regole |
|---|---|---|
| `scraperPricePerPlace` | modalità autonoma | da `ScraperPrice` |
| `scraperBudgetUsd` | modalità autonoma, `reduced` e `none` con limite | `termini × ⌈applicate / termini⌉ × scraperPricePerPlace` + riserva; passato alla run figlia come limite |
| `reserveUsd` | modalità autonoma | 0,01 $ (LLM e avvio dello scraper) |

Regole: attività coperte = ⌊(limite − addebitato − `report` − riserva) / (`placeAnalyzed` + `scraperPricePerPlace`)⌋, poi ridotte finché `termini × ⌈n / termini⌉` sta nel budget; `insufficient` sotto 10 attività; senza limite (`maxTotalChargeUsd` infinito) nessuna riduzione e nessun limite alla run figlia. Se la verifica di R3 mostra che lo scraper rifiuta limiti sotto il suo minimo: `scraperBudgetUsd` minimo = 0,50 $ e `insufficient` se non entra.

## ScraperPrice (nuovo, `src/acquire/pricing.ts`)

| Campo | Regole |
|---|---|
| `pricePerPlace` | `place-scraped` del livello FREE (cliente non pagante) o BRONZE (pagante), dal listino pubblico |
| `source` | `listing` o `fallback` (lettura fallita, timeout 5 s, formato inatteso) |

Il prezzo di riserva è il più alto noto per quel tipo di cliente. Nessun dato del cliente lascia la run.

## BillingCheck (`docs/verifica-addebito.md`)

Per ogni run di prova: `run` (autonoma 20, dataset, dataset inesistente), `account` (prova o gestore), `item` (evento `report`, evento `place-analyzed`, run dello scraper ed eventi `place-scraped`, uso di `apify/openrouter`, uso della piattaforma, record anonimo), `expected` (quantità e conto), `observed`, `runId`, `ok`. Le voci attese si scrivono prima della prova.

## MapLicense (requisito O11 in `docs/requisiti.md`)

`askedAt`, `answeredAt`, `answer` (testo rilevante), `decision` (`on` con data dell'ok di Marco, `off`).
