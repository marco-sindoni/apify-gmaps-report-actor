# Quickstart: Report sull'andamento dell'actor a richiesta

## Prova locale senza rete

```bash
npm ci
npx vitest run test/scripts/business-report     # calcoli, stima, HTML, markdown
npm run test:browser                            # pagina in viewport da telefono
```

Atteso: tutti verdi; il test della stima riproduce l'esempio della spec (3 report, 139 attività → 0,3124–0,428 $ lordi).

## Report vero (gratuito, solo letture)

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/business-report.ts --from 2026-12 --exclude-days 2026-12-20
```

Atteso: `out/business-report/2026-12_2026-12/report.html` e `riepilogo.md`; nella pagina utenti dello Store, run dei clienti (zero, perché il 20 è escluso), "nessun confronto" per novembre, spesa del ciclo dell'account con il limite.

## Con l'export di Insights

Da Development > Insights > Analytics esportare il JSON del periodo e lanciare con `--insights <file>`. Atteso: sezione ricavi con i valori esatti, stima come confronto; con un file di un altro periodo, stima e nota "export ignorato".

## Su richiesta in chat

Claude esegue il comando, pubblica `report.html` come artifact privato e risponde con il link e il riepilogo (procedura in `docs/sviluppo.md`).
