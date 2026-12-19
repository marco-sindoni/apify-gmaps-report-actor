# Quickstart: verifica della 010

## Locale, gratis

```bash
npm ci
npx tsx scripts/pricing/build-tables.ts   # aggiorna le tabelle in docs/prezzi.md e README.md
npm run check                             # comprende i test su budget, prezzo dello scraper, tabelle e README
```

Atteso: tabelle invariate dopo una seconda esecuzione; test del limite di spesa verdi per le 10 combinazioni di SC-004 (limite, termini, livello, prezzo letto o di riserva); margine positivo nelle 24 combinazioni di SC-002.

## Prima della pubblicazione (con l'ok di Marco)

1. **Limite alla run dello scraper** (R3, circa 0,10 $ sul conto di Marco: la run figlia dello scraper è addebitata anche al gestore): una run autonoma da 20 attività con limite 0,30 $ tramite `scripts/real-runs.ts`. Atteso: la run dello scraper riporta il limite passato (o la piattaforma lo rifiuta: si applica il ramo "minimo 0,50 $" di R3) e la spesa dello scraper non lo supera.
2. **Esempi di report** (R8, circa 0,01 $): due run in modalità dataset sulle fixture, una domanda in italiano e una in inglese; report e immagini nello store `gmaps-report-examples`; i link del README si aprono da una finestra anonima.
3. **Passi nella console** (R11) su una copia privata: monetizzazione con i prezzi del contratto, eventi automatici tolti, minimo 0,06 $, variabili d'ambiente.

## Dopo la pubblicazione (con l'ok di Marco)

4. **Verifica dell'addebito** (US3, R9, sotto 0,50 $ sul conto di prova): tre run dal conto di prova; si compila `docs/verifica-addebito.md`; si leggono i record anonimi con `npx tsx scripts/telemetry-report.ts --from 2027-01` (o il mese della prova).
5. **Mappa** (US5): solo con la risposta positiva di Geoapify e l'ok di Marco, `npx tsx scripts/render-preview.ts --real-tiles milano`, poi variabili della mappa sull'actor pubblico.
6. **Confronto con compass** (US6, al massimo 0,25 $): run dell'add-on e confronto in `docs/confronto-compass.md`.
