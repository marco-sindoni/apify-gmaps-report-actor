# Quickstart: verifica della 008

## In locale, senza rete né costi

```bash
npm ci
npm run check          # typecheck, lint, test (compresi i test di pagina in Chromium)
```

Verifiche coperte dai test (LLM sempre simulato):

- **Griglia sulle fixture** (SC-001): Milano e New York, ogni cella di `hours.week` uguale a un conteggio indipendente fatto nel test dagli orari normalizzati; attività senza orari fuori dalla base; due esecuzioni identiche.
- **Classifica sulle fixture** (SC-003): Milano con "Farmacia": sera dei feriali e domenica mattina fra le prime fasce, nessuna fascia fra l'1 e le 7; New York senza categoria: domenica e feriali dopo le 22 (research R5).
- **Casi costruiti** (SC-002): categoria chiusa la domenica (`dayDrop`), categoria chiusa la sera con il contesto aperto (`contextDrop`), tutte aperte 24 ore (`no-uncovered`), metà degli orari mancanti (`hours-missing`, nessuna fascia finta), meno di 10 attività (`too-few-places`), fascia a cavallo della mezzanotte unita, stesse ore in giorni consecutivi unite.
- **Impostazioni** (US4): filtro di categoria, `days`, `fromHour`/`toHour` (griglia intera, classifica filtrata), rifiuto di `toHour` ≤ `fromHour` e di ore fuori intervallo.
- **Formati**: `weekday`, `hour`, `weekband` in italiano e inglese, in Node e nella pagina; valori non validi mostrati come "—".
- **Catalogo e composizione** (SC-005): `hours` eseguibile e descritto, catalogo sotto 2.400 token, chiamata di scelta sotto 5.000; le domande sugli orari con l'LLM simulato scelgono `hours`; impaginazione con `WeekGrid` valida; riserva con `WeekGrid`.
- **Output** (006): riepilogo con le metriche di testata e `topRows` di `hours.bands`; `places.json` con `results.hours`.
- **Prestazioni** (SC-004): 2.000 attività sotto 1 s.

## Anteprime dei report

```bash
npx tsx scripts/render-preview.ts      # anteprime in out/, LLM finto, nessuna rete
```

Le anteprime aggiornate includono una domanda sugli orari per ciascuna fixture. Si guardano su telefono e computer: griglia girata su telefono, legenda leggibile, fasce scoperte bordate, giorni e ore nella lingua giusta (SC-006). Per Marco si pubblicano come artifact, non come file `.html`.

## Facoltativo, a pagamento (solo con l'ok di Marco)

Prova con l'LLM vero delle due domande nuove (circa 0,01 $ fra LLM e calcolo):

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run 15 16
```

Senza `--skip-push` lo script ricostruisce prima l'actor privato con il codice della 008.
