# Data model: Mappa del report gratuita con OpenFreeMap

Cambiano le entità della mappa definite nella 005 (`src/render/types.ts`). Il resto del report non cambia.

## MapConfig (cambia)

| Campo | Tipo | Note |
|---|---|---|
| `enabled` | boolean | `true` se `REPORT_MAP_TILES` è assente o `on`; `false` con `off` o con un valore non valido |

Tolti: `requested`, `apiKey`, `usageToken`, `dailyCredits`. `readMapConfig` restituisce anche `problems` (valore non valido, variabili Geoapify ignorate), solo nomi, mai valori.

## MapDeps (cambia)

| Campo | Tipo | Note |
|---|---|---|
| `config` | MapConfig | |
| `fetch` | `(url: string, signal: AbortSignal) => Promise<Uint8Array>` | Unico accesso alla rete; nei test legge le tessere salvate |
| `limits?` | `{ perRequestMs, totalMs }` | Solo test |

Tolti `fetchTile` (al suo posto `fetch`, perché serve anche il TileJSON), `usage`, `today`.

## TileSource (nuova, interna)

Risultato del TileJSON validato: `{ version: string; urlTemplate: string }`, con `urlTemplate` = `https://tiles.openfreemap.org/planet/<version>/{z}/{x}/{y}.pbf`. Qualunque altra forma → sfondo neutro `provider-error`.

## VectorTile decodificata (interna)

Tessera letta con `@mapbox/vector-tile`: strati `water`, `waterway`, `landcover`, `park`, `transportation`, `transportation_name`, `place`, `water_name`. I testi (`name`) sono **non fidati**.

## BasemapDrawing (nuova, interna)

| Campo | Tipo | Note |
|---|---|---|
| `svg` | string | SVG del riquadro, coordinate in pixel del riquadro |
| `bytes` | number | Peso dell'SVG |
| `detail` | `1 \| 2 \| 3` | Livello di dettaglio usato (research R6) |

## Basemap (cambia)

```ts
type Basemap =
    | {
          kind: 'tiles'; // nome invariato: sfondo vero (telemetria v1)
          zoom: number; // livello del riquadro (9–16)
          origin: { x: number; y: number }; // pixel globale dell'angolo in alto a sinistra
          width: number; // pixel del riquadro
          height: number;
          image: string; // data:image/svg+xml;base64,...
          attribution: 'openfreemap'; // il testo viene da texts.ts nella lingua del report
      }
    | { kind: 'neutral'; reason: BasemapNeutralReason };
```

Tolti `tiles[]` e `credits`. Il riquadro (`origin`, `width`, `height`) è quello che oggi la pagina ricava dalle tessere PNG: `useFrame` lo legge direttamente.

## BasemapNeutralReason (cambia)

`no-map`, `disabled`, `no-points`, `area-too-large`, `too-heavy`, `provider-error`.

Tolti `not-configured`, `daily-cap`, `usage-unavailable`. Con nota al lettore: `provider-error`, `too-heavy`.

## RenderedReport.basemap (cambia)

`{ kind: 'tiles' | 'neutral'; reason?: BasemapNeutralReason }`, senza `credits`. La telemetria (013) legge solo `kind`: nessun cambio di schema.
