# Contratto: rendering del report

API pubblica di `src/render/index.ts`, usata dalla pipeline (fase 7) e dalla 006.

```ts
renderReport(
  composition: Composition,          // spec 004, validata
  meta: RunMetadata,
  deps: {
    catalog: Catalog;                // per formati e riserva
    map?: MapDeps;                   // assente = sfondo neutro senza chiamate
    logger: Logger;
  },
): Promise<RenderedReport>

interface MapDeps {
  config: MapConfig;
  fetchTile(z: number, x: number, y: number, signal: AbortSignal): Promise<Uint8Array>;   // simulato nei test
  usage: { reserve(day: string, credits: number, cap: number): Promise<'reserved' | 'over-cap' | 'unavailable'> }; // simulato nei test
}
```

Garanzie:

- Nessun addebito, nessuna scrittura tranne la prenotazione dei crediti della mappa.
- Errore lanciato solo se fallisce anche l'impaginazione di riserva; ogni altro problema diventa nota o avviso.
- Stessi argomenti e stesse risposte simulate → stesso `html` byte per byte.

## Documento

```html
<!DOCTYPE html>
<html lang="{language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-{hash}'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <meta name="referrer" content="no-referrer">
  <title>{titolo, testo escapato}</title>
  <style>{report-app.css}</style>
</head>
<body>
  <noscript>{testo fisso: serve JavaScript}</noscript>
  <div id="report"></div>
  <script type="application/json" id="report-config">{lingua, locale, testi fissi, intestazione, note, sfondo}</script>
  <script type="application/json" id="report-program">{programma come stringa JSON}</script>
  <script type="application/json" id="report-data">{EmbeddedData}</script>
  <script>{report-app.js}</script>
</body>
</html>
```

Ogni blocco JSON è codificato secondo research R5.

## Componente `PlaceMap` (nuovo nel contratto del compositore)

`PlaceMap(rows, caption?)`: `rows` è il risultato di una `Query` di una tabella con colonne `lat` e `lng` (e facoltativamente `name`). Le prime 10 righe, cioè le più prioritarie perché le tabelle sono ordinate, sono evidenziate. Descrizione per il prompt: "Map of places positioned by latitude/longitude, with street background when available. Pass a whole table Query (rows with lat, lng, name). The first rows are highlighted."

## Riga di log (fase 7)

`Report rendered: {bytes} bytes, layout {origin}, language {language}, basemap {kind}[ ({reason})], {n} placeholders missing, {m} statements pruned.`
