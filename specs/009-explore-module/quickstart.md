# Quickstart: verifica del modulo `explore`

## Prerequisiti

`npm ci`; nessuna rete, nessun costo (LLM simulato).

## Verifiche automatiche

1. `npm run check`: typecheck, lint, test Node e test di pagina in Chromium.
2. Test del modulo (`test/modules/explore/`): ogni filtro, raggruppamento e ordinamento su casi costruiti con risposta nota; dati mancanti, gruppi sotto il minimo, oltre il tetto, risultato vuoto (SC-001); somma dei gruppi uguale alle attività trovate sulle due fixture e risultati identici in due esecuzioni (SC-002); impostazioni non valide rifiutate con messaggio (SC-003); 2.000 attività sotto 1 s (SC-004).
3. Test di catalogo e composizione: descrizione ≤ 3.300 token e chiamata di scelta ≤ 6.000 sulle due fixture; `explore` escluso senza domanda; domande 17–20 con l'LLM simulato portano a report senza riserva; riserva con grafico e tabella (con gruppi) o tabella e mappa (senza) (SC-005); testi estratti solo dentro la marcatura non fidata (SC-006).
4. Test di pagina: report italiano con etichette delle fasce, "Sì/No" e note in italiano; report inglese in inglese.

## Anteprime

`npx tsx scripts/render-preview.ts` produce in `out/` anche un'anteprima per domanda `explore` (Milano "quante farmacie ci sono per CAP?", New York elenco filtrato). Le anteprime si pubblicano come artifact per Marco.

## Prova con l'LLM vero (facoltativa)

Solo con l'ok di Marco: `NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run 11 17 18 19 20` (circa 0,01 $). Risultato atteso: almeno tre domande su quattro fra la 17 e la 20 con la scelta attesa (SC-005).
