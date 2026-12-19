# Quickstart: verificare la spec 012

## Senza costi

```bash
npm ci
npx tsx scripts/build-openui-spec.ts      # rigenera il prompt ripulito
npm run check                             # typecheck, lint, test (LLM simulato) e test di pagina
npx vitest run test/compose/repair.test.ts test/compose/salvage.test.ts test/compose/layout-corpus.test.ts
npx tsx scripts/render-preview.ts         # anteprime: aggiungere un caso riparato e uno parziale
```

Cosa controllare:

- il prompt in `src/compose/openui/library.json` non contiene `@Count`, `@Each`, `Mutation`, operatori, condizioni né dati finti;
- ogni riparazione ha un caso di test, compresi i casi ambigui (stesso valore in due numeri) e una lingua senza testi standard;
- il corpus reale (`test/fixtures/layout-rejected/`) finisce in un'impaginazione dell'LLM in almeno il 70% dei casi (SC-003); il test stampa la quota;
- nessun report di prova contiene cifre fuori dai segnaposto o testi in un'altra lingua (SC-005).

## A pagamento, solo con l'ok di Marco

```bash
# Fase A: diagnosi sulle 20 domande (circa 0,06 $)
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --layout-diagnostics --confirm-paid-run

# Fase D: prova finale (circa 0,06 $), scrive docs/run-reali-012.md
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run
```

Esito atteso della Fase D: al più 1 impaginazione standard su 20 e nessuna per cifre (SC-001); almeno 16 su 20 `llm` o `llm-repaired` (SC-002); costo e tempo medi della composizione non sopra l'ultimo giro completo della 011 (SC-004).
