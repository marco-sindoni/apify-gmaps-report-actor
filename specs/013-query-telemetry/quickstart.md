# Quickstart: telemetria (spec 013)

## Test locali (senza rete)

```bash
npm ci
npm run check                                  # tutti i test, compresi quelli nuovi in test/telemetry/
npx vitest run test/telemetry                  # solo la telemetria
npx tsx scripts/telemetry-report.ts --from 2027-01 --file test/fixtures/telemetry-records.json
# → out/telemetry/2027-01_2027-01/records.json e riepilogo.md
```

Cosa controllare: un record per ciascuna delle 8 uscite della tabella in `data-model.md`; nessun ID, link o dato delle attività nel JSON; scrittura che fallisce o resta appesa senza cambi a report e addebiti; telemetria spenta senza variabili.

## Configurazione su Apify (una volta, con Marco)

1. **Marco** crea nella console un token con permessi limitati: Settings → API & Integrations → Create a new token → Limit token permissions → a livello di account solo **Create** sui dataset. Nome suggerito `gmaps-report-telemetry`.
2. Nelle variabili d'ambiente dell'actor (Source → Environment variables): `REPORT_TELEMETRY=on`, `REPORT_TELEMETRY_TOKEN` (segreta), `REPORT_TELEMETRY_OPERATOR_USER_ID` (lo user id di Marco, in Settings → Account). Si possono impostare anche dal cloud con l'API e il token di Marco, ma il token limitato lo crea solo lui.
3. Pubblicare l'actor di pulizia: `cd actors/telemetry-cleanup && npx -y apify-cli@latest push` (privato), variabile segreta `REPORT_TELEMETRY_TOKEN` (lo stesso token), poi una pianificazione `0 3 1 * *` Europe/Rome che lo avvia (console → Schedules, o API). Fatto il 2026-12-19 (`docs/run-reali-013.md`).

## Prova reale (a pagamento, solo con l'ok di Marco)

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run <numeri>   # poche domande, una con ricerca piccola
NODE_USE_ENV_PROXY=1 npx tsx scripts/telemetry-report.ts --from 2026-12
```

Atteso: due record nel dataset `gmaps-report-telemetry-2026-12`, `operatorRun: true`, esiti giusti. Una run lanciata con dati incompatibili (fixture di rifiuto) dà un record `rejected`/`validate`. Poi si avvia a mano una volta l'actor di pulizia: non cancella niente (nessun mese scaduto) e finisce verde. Costo stimato: circa 0,05 $ (le run, non la telemetria).
