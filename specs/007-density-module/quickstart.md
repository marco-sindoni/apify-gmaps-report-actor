# Quickstart: verifica della 007

## In locale, senza rete né costi

```bash
npm ci
npm run check          # typecheck, lint, test (compresi i test di pagina in Chromium)
```

Verifiche coperte dai test (LLM sempre simulato):

- **Modulo sulle fixture** (SC-001): Milano e New York, ogni attività non isolata in esattamente una zona, somme per zona uguali al totale, due esecuzioni identiche; lato automatico atteso Milano 1 km, New York 2 km (research R2).
- **Casi costruiti** (SC-002, SC-003): zona senza la categoria cercata fra zone che ce l'hanno (`noOffer` in testa), zona con domanda quadrupla (`highDemand`), zona vuota circondata (possibile vuoto, mai in classifica), zone d'acqua fra gruppi lontani (non segnalate), attività in un'altra città (esclusa, nota), campione troncato (nota `possibly-incomplete`), meno di 10 attività o una sola zona (nessuna classifica).
- **Catalogo e composizione** (SC-005): `density` eseguibile e descritto entro il tetto; le domande sulle zone con l'LLM simulato scelgono `density`; impaginazione con `ZoneMap` valida; riserva con `ZoneMap`.
- **Output** (006): riepilogo con le metriche di testata e `topRows` di `density.ranking`; `places.json` con `results.density.zone`, `postalCode`, `neighborhood`.
- **Prestazioni** (SC-004): 2.000 attività sotto 1 s.

## Anteprime dei report

```bash
npx tsx scripts/render-preview.ts      # anteprime in out/, LLM finto, nessuna rete
```

Le anteprime aggiornate includono una domanda sulle zone per ciascuna fixture. Si guardano su telefono e computer: celle colorate, legenda leggibile, nomi delle zone al tocco, sfondo neutro (SC-006). Per Marco si pubblicano come artifact, non come file `.html`.

## Facoltativo, a pagamento (solo con l'ok di Marco)

Prova con l'LLM vero delle due domande nuove e di quella cambiata (circa 0,005 $ di LLM più il calcolo):

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run <numeri delle tre domande>
```

I numeri delle domande si leggono nello script dopo l'aggiunta. Senza `--skip-push` lo script ricostruisce prima l'actor privato con il codice della 007.
