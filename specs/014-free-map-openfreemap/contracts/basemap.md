# Contract: sfondo della mappa (sostituisce MapDeps e Basemap del contratto 005 `render.md`)

## `readMapConfig(env) → { config: MapConfig; problems: string[] }`

- `REPORT_MAP_TILES` assente, vuota o `on` → `enabled: true`.
- `off` → `enabled: false`.
- Altro valore → `enabled: false` e un problema `REPORT_MAP_TILES must be "on" or "off"`.
- `GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN`, `REPORT_MAP_DAILY_CREDITS` presenti → un problema `<NOME> is no longer used and is ignored` ciascuna. Mai valori nei messaggi.

## `createMapDeps(config) → MapDeps | undefined`

`undefined` se `enabled` è falso. Altrimenti `fetch` reale con `User-Agent: gmaps-market-report/<versione> (Apify Actor)`, nessun altro header identificativo, errori senza URL completi.

## `prepareBasemap(maps, store, deps) → Promise<Basemap | undefined>`

1. Nessuna mappa → `undefined`.
2. `deps` assente → `neutral('disabled')`, **zero richieste**.
3. Punti dalle righe delle mappe (come oggi) → `planTiles`; nessun punto → `no-points`; area troppo grande → `area-too-large`.
4. Entro 20 s in totale: TileJSON → `TileSource` valida; tessere al livello `min(zoom, 14)` che coprono il riquadro, ≤ 24, ≤ 4 in parallelo, ≤ 1 MB l'una, ≤ 8 MB in tutto. Qualsiasi errore, tempo scaduto o risposta non valida → `neutral('provider-error')`.
5. Disegno con dettaglio 1, poi 2, poi 3 finché l'SVG sta in 700 KB; altrimenti `neutral('too-heavy')`.
6. → `{ kind: 'tiles', zoom, origin, width, height, image, attribution: 'openfreemap' }`.

Mai un'eccezione verso il chiamante: la run prosegue sempre.

## `drawBasemap(tiles, frame, detail) → BasemapDrawing` (pura)

- Input: tessere decodificate con il loro `z/x/y`, riquadro (`zoom`, `origin`, `width`, `height`), livello di dettaglio.
- Output: SVG valido (`<svg xmlns=... viewBox="0 0 width height">`), senza `<script>`, `<foreignObject>`, attributi `on*`, `href` esterni, `style` con `url(`; ogni nome con escape XML (`& < > " '`), caratteri di controllo tolti, al più 60 caratteri.
- Deterministica: stesse tessere e riquadro → stesso SVG (test con snapshot del peso e degli elementi).

## Pagina (`MapStage.tsx`)

- `basemap.kind === 'tiles'` → un solo `<image href={basemap.image} x=0 y=0 width height>` sotto punti e celle; riquadro da `basemap.origin/width/height`.
- Attribuzione: `texts.mapAttribution` nella lingua del report, sotto ogni mappa con sfondo vero.
- `neutral` → come oggi; con `provider-error` o `too-heavy` la nota `map-basemap-unavailable`.
