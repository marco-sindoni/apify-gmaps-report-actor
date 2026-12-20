# Quickstart: Mappa del report gratuita con OpenFreeMap

## Test (nessuna rete)

```bash
npm run check                      # tutto, compresi i test nel browser
npx vitest run test/render/map     # solo la mappa
```

I test leggono le tessere vere salvate in `test/fixtures/map-tiles/` (Milano, New York) e tessere ostili o corrotte generate nei test.

## Anteprime con lo sfondo vero (gratis, senza rete)

```bash
npx tsx scripts/render-preview.ts --map-fixtures   # report di Milano e New York in out/, sfondo dalle tessere salvate
```

## Rigenerare le tessere dei test (solo con rete verso tiles.openfreemap.org)

```bash
npx tsx scripts/fetch-map-fixtures.ts              # riscrive test/fixtures/map-tiles/
```

Dal cloud OpenFreeMap non è raggiungibile: si esegue in una run temporanea su Apify (`--on-apify`, < 0,01 $, solo con l'ok di Marco) o sul computer di Marco.

## Sull'actor

- Niente da configurare: la mappa è accesa.
- Per spegnerla: variabile d'ambiente `REPORT_MAP_TILES=off` nella console Apify, poi nuova build.
- Si possono togliere dall'actor `GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN`, `REPORT_MAP_DAILY_CREDITS` (se presenti vengono ignorate).

## Prova reale (a pagamento, solo con l'ok di Marco)

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run 1 13
```

Controllo: nel log della run `basemap tiles`, e nel report la mappa con strade e nomi.
