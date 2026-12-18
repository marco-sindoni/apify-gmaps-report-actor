# Quickstart: verifica della 006

## In locale, senza rete né costi

```bash
npm ci
npm run check                       # include i test di src/output e della pipeline completa
```

Verifiche coperte dai test (LLM, scraper, store e addebito simulati):

- run completa sulle due fixture: `report.html` identico al documento della 005, `places.json` con una voce per attività, un solo elemento nel dataset che rispetta lo schema e pesa < 20 KB (SC-001, SC-004);
- run respinte, fallite a ogni fase o interrotte: zero eventi; run riuscite: 1 `report` + n `place-analyzed`; nessun modulo: solo `report`; run ripetuta dopo un riavvio simulato: nessun evento in più (SC-002);
- limite di spesa insufficiente: arresto senza run dello scraper; limite parziale: `maxPlaces` ridotto (SC-003).

Run locale con l'addebito simulato dell'SDK (storage in `storage/`, prezzi di prova):

```bash
ACTOR_TEST_PAY_PER_EVENT=true APIFY_CHARGED_ACTOR_EVENT_COUNTS='{}' \
APIFY_ACTOR_PRICING_INFO='{"pricingModel":"PAY_PER_EVENT","pricingPerEvent":{"actorChargeEvents":{"report":{"eventPriceUsd":0.5},"place-analyzed":{"eventPriceUsd":0.01}}}}' \
ACTOR_MAX_TOTAL_CHARGE_USD=1 \
npm run start:dev    # con INPUT.json in modalità dataset su una fixture locale
```

Atteso: `storage/key_value_stores/default/report.html`, `places.json`, un elemento in `storage/datasets/default/`, gli addebiti nel dataset `charging-log`.

## Run reali (a pagamento, solo con l'ok di Marco)

Prerequisiti: `api.apify.com` permesso nell'ambiente cloud (oppure lancio dal computer di Marco), `APIFY_TOKEN` dell'account di Marco, stima del costo approvata (research R9).

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run
```

Atteso: actor privato costruito, 13 run riuscite, `docs/run-reali.md` con esiti, SC-005 della 004 e costo medio per report. Poi a mano: aprire un report nella scheda Output della console e il suo link da una finestra anonima (T5, SC-006).
