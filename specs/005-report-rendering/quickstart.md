# Quickstart: verificare il rendering del report

Prerequisiti: `npm ci` con `DO_NOT_TRACK=1 OPENUI_TELEMETRY_DISABLED=1`; Chromium di Playwright (nell'ambiente cloud è già installato; altrove `npx playwright install chromium`).

## 1. Controlli automatici

```bash
npm run check          # typecheck, lint, test in Node e nel browser
npm run build          # bundle della pagina + tsc
```

Atteso: tutto verde; `dist/report-app.js` sotto 1 MB.

## 2. Anteprima a occhio

```bash
npx tsx scripts/render-preview.ts
```

Genera in `out/`, con LLM simulato, senza rete e senza costi:

| File | Contenuto |
|---|---|
| `preview-milano-it.html` | Milano, impaginazione di prova in italiano con indicatori, grafico, tabella e `PlaceMap` |
| `preview-newyork-en.html` | New York, senza domanda, impaginazione di prova in inglese |
| `preview-newyork-fallback.html` | New York, impaginazione di riserva |
| `preview-hostile.html` | Dataset con nomi, categorie e siti ostili |

Atteso: aprendo i file con la rete staccata, ogni pagina si vede per intero; numeri `1.250` / `4,3` nell'italiano e `1,250` / `4.3` nell'inglese; grafico per categoria con al massimo 15 barre più "Altre"; mappa su sfondo neutro (l'anteprima non scarica tessere); nella pagina ostile nessun avviso o finestra, il markup si legge come testo e `javascript:` non è cliccabile.

## 3. Scenari della specifica e test che li coprono

| Scenario | Test |
|---|---|
| US1: pagina autosufficiente, senza rete, nell'iframe, con la riserva | `test/render/browser/offline.test.ts`, `test/render/document.test.ts` |
| US2: segnaposto e formati per lingua e tipo, ordinamento sul valore | `test/render/program.test.ts`, `test/render/format.test.ts`, `test/render/browser/table.test.ts` |
| US3: testi ostili, `</script>`, collegamenti, CSP | `test/render/embed.test.ts`, `test/render/browser/hostile.test.ts` |
| US4: 38 categorie, 1.000 righe, 360 px, vuoti | `test/render/browser/layout.test.ts` |
| US5: mappa, tessere simulate, attribuzione, ripiego | `test/render/map/*.test.ts`, `test/render/browser/map.test.ts` |
| US6: intestazione, note, testi fissi it/en | `test/render/texts.test.ts`, `test/render/browser/notes.test.ts` |
| Campi inesistenti, potatura (punti aperti della 004) | `test/compose/layout-validate.test.ts`, `test/render/program.test.ts` |
| Interruttore e tetto dei crediti (SC-009) | `test/render/map/usage.test.ts`, `test/render/map/config.test.ts` |
| Peso e tempi (SC-004, SC-005) | `test/render/performance.test.ts` |

## 4. Mappa con sfondo vero (manuale, non in CI)

Solo con l'ok di Marco e un account Geoapify gratuito: impostare `REPORT_MAP_TILES=on`, `GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN` e lanciare `npx tsx scripts/render-preview.ts --real-tiles milano`. Costo: al massimo 6 crediti del piano gratuito, nessun addebito. Atteso: strade e nomi dei quartieri sotto i punti, attribuzione visibile, nessuna richiesta all'apertura del file. La prova nella console Apify è della 006.
