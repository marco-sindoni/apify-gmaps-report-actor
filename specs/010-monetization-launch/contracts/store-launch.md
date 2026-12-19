# Contratto: pagina dello Store e configurazione dell'actor pubblico

## Identità

- Titolo: `Google Maps Market Report: Gaps, Leads & Opening Hours`
- Slug: `google-maps-market-report`
- Descrizione breve (≤ 200 caratteri): `Turns Google Maps places into an interactive AI report: underserved areas, leads to contact first, uncovered opening hours. Ask in plain English or Italian.`
- Categorie: Lead generation, Business, AI

## Eventi a pagamento (console)

| Evento | Titolo | Descrizione | FREE | BRONZE | SILVER | GOLD |
|---|---|---|---|---|---|---|
| `report` (una volta per run) | Report generated | One interactive report saved to your key-value store, with the summary in your dataset. Charged only after the report is saved. | 0,05 | 0,05 | 0,04 | 0,03 |
| `place-analyzed` (principale) | Place analyzed | Each place analyzed in the report. Not charged for rejected, closed or duplicate places. | 0,001 | 0,001 | 0,0008 | 0,0006 |

Eventi automatici `apify-actor-start` e `apify-default-dataset-item`: tolti. Store discounts: attivi. Importo minimo del limite: 0,06 $. Costi della piattaforma: a carico del gestore.

## Variabili d'ambiente dell'actor pubblico

| Variabile | Valore | Note |
|---|---|---|
| `REPORT_TELEMETRY` | `on` | spec 013 |
| `REPORT_TELEMETRY_TOKEN` | token limitato del gestore | segreta |
| `REPORT_TELEMETRY_OPERATOR_USER_ID` | user id di Marco | |
| `REPORT_LAYOUT_DIAGNOSTICS` | assente | spec 012, mai sull'actor pubblico |
| `REPORT_MAP_TILES` e altre della mappa | assenti | finché la licenza Geoapify non è confermata (FR-021) |

Pianificazione `gmaps-report-telemetry-cleanup`: attiva.

## README (inglese), sezioni in ordine

1. What you get (immagine e link ai due report di esempio)
2. Who it is for
3. How to use it (ricerca o dataset esistente; esempi di domande per i quattro moduli)
4. Input
5. Output (report, `places.json`, riepilogo per agenti)
6. How much does it cost (tabella generata fra `<!-- pricing:start -->` e `<!-- pricing:end -->`, data del listino dello scraper, nota sul limite di spesa che copre lo scraper)
7. Languages (FR-014a)
8. Limits (misure relative all'area raccolta, nessun dato di popolazione, attività chiuse escluse)
9. How is this different from the scraper's competitor analysis (dopo R12)
10. Privacy (sezione della 013 estesa, FR-015)
11. FAQ e supporto

Ogni nome di impostazione, output ed evento citato deve esistere con lo stesso nome (un test confronta i nomi dei campi dell'input schema e degli eventi con il README).
