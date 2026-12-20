# Email a OpenFreeMap sull'uso delle tessere

Bozza da mandare da Marco, dal suo indirizzo, a info@openfreemap.org prima della pubblicazione dell'actor (spec 014, research R1). Non blocca nulla: se rispondessero di no, sull'actor si imposta `REPORT_MAP_TILES=off` e i report tornano allo sfondo neutro, senza nuovo codice.

## Perché la mandiamo

Le condizioni d'uso di OpenFreeMap (aggiornate il 19 dicembre 2026) vietano di raccogliere dati dal servizio in modo automatico, **tranne i download offline** entro questi limiti: al massimo 3.000 tessere e 50 MB per download, al massimo 4 richieste in parallelo, uno User-Agent che identifica l'app. Ogni nostra run scarica le tessere di una zona piccola per un report che si legge offline: secondo noi rientra in quei limiti, ma è una nostra lettura e conviene avere una conferma scritta.

## Testo (in inglese)

**Oggetto**: Offline-download use of the public tiles in a report generator

> Hello,
>
> Thank you for OpenFreeMap.
>
> I run a small data-analysis tool on the Apify platform ("Google Maps Market Report"). Each run produces one self-contained HTML report that works offline, and the report includes a street map of the area it covers. To draw that map, the run downloads the vector tiles of the area from tiles.openfreemap.org once and renders them into the report (roads, water, parks and place names, with the attribution "OpenFreeMap © OpenMapTiles · Data from OpenStreetMap" under every map).
>
> I read this as an offline download under your Terms of Service, and each run stays well within its limits:
>
> - at most 24 tiles per run (usually 2 to 6), a few MB at most;
> - at most 4 parallel requests, one request per tile, no retries;
> - User-Agent "gmaps-market-report/<build> (Apify Actor)";
> - one TileJSON request per run, then the tiles of that version;
> - only the tile numbers are requested: no user data is sent.
>
> I expect at most a few hundred runs per day at first. Is this use fine with you? If you would prefer a different User-Agent, a lower volume, or self-hosting above some threshold, I will follow your guidance.
>
> Best regards,
> Marco

## Se rispondono

- **Sì**: niente da fare; annotarlo in `docs/stato-progetto.md`.
- **Sì con condizioni** (User-Agent, volume): aprire un thread per adeguare il codice (`src/render/map/openfreemap.ts`).
- **No**: impostare `REPORT_MAP_TILES=off` sull'actor e ricostruirlo; valutare l'hosting delle tessere (file del pianeta pubblicati ogni settimana) in una spec nuova.
