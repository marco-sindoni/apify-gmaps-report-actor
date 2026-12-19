# Data model: Modulo `hours` (fasce orarie scoperte)

Tutti gli schemi sono in Zod (`src/modules/hours/schema.ts`, `params.ts`), stretti. Giorni: 0 = lunedì … 6 = domenica. Ore: 0–23 per una fascia, 0–24 per i confini. Quote fra 0 e 1, arrotondate a 3 decimali.

## HoursParams (impostazioni)

| Campo | Tipo | Predefinito | Regola |
|---|---|---|---|
| `categories` | string[] | `[]` | schema condiviso con `leads` e `density` (`CategoriesParamSchema`); vuoto = tutte le attività sono offerta |
| `days` | int[] 0–6 | `[]` | al massimo 7, senza ripetizioni; vuoto = tutti; limita solo la classifica |
| `fromHour` | int 0–23 | `0` | limita solo la classifica |
| `toHour` | int 1–24 | `24` | `fromHour < toHour`, altrimenti rifiuto del catalogo |
| `topK` | int 1–25 | `5` | descrizione condivisa (`TOP_K_DESCRIPTION`) |

`{}` è valido (regola della 003).

## WeekSlot (tabella `week`, 168 righe)

Una riga per giorno e ora, in ordine lunedì 0 … domenica 23.

| Campo | Tipo | Formato | Significato |
|---|---|---|---|
| `day` | int 0–6 | `weekday` | giorno |
| `hour` | int 0–23 | `hour` | ora di inizio |
| `offerOpen` | int ≥ 0 | `count` | attività dell'offerta aperte (≥ 30 minuti, research R1) |
| `offerBase` | int ≥ 0 | `count` | attività dell'offerta con orari leggibili quel giorno |
| `offerShare` | number \| null | `percent` | `offerOpen / offerBase`; `null` se la base è 0 |
| `contextOpen` | int ≥ 0 \| null | `count` | altre attività aperte; `null` fuori dal modo contesto |
| `contextShare` | number \| null | `percent` | quota del contesto; `null` fuori dal modo contesto |
| `active` | boolean | — | fascia attiva (research R3) |
| `score` | int 0–100 \| null | `score` | punteggio; `null` se non attiva o fuori da giorni e ore impostati |
| `uncovered` | boolean | — | punteggio ≥ 40 |

Dichiarazione: `weekValue: 'offerShare'`.

## Reason (motivo)

| Campo | Tipo | Significato |
|---|---|---|
| `code` | `'dayDrop'` \| `'contextDrop'` | lista chiusa |
| `label` | string | testo fisso inglese ("Fewer open than on other days at the same hour", "Other businesses open, few of the searched ones"); la pagina lo traduce dai testi fissi it/en |
| `values` | record di numeri | `dayDrop`: `openShare`, `bestDayShare`; `contextDrop`: `openShare`, `contextShare` |

Un motivo si applica a una fascia oraria se il suo segnale, pesato, è almeno 0,4 (la soglia della fascia scoperta); la fascia unita ha l'unione dei motivi, in ordine `dayDrop`, `contextDrop`.

## UncoveredBand (tabella `bands`, la classifica)

| Campo | Tipo | Formato | Significato |
|---|---|---|---|
| `rank` | int ≥ 1 | `count` | posizione, 1 = più scoperta |
| `band` | int | `weekband` | giorni e ore codificati (research R6) |
| `label` | string | — | stessa fascia in inglese fisso, "Mon-Fri 20-24", per il riepilogo |
| `score` | int 0–100 | `score` | media dei punteggi delle fasce orarie |
| `reasons` | Reason[] | — | motivi |
| `dayFrom`, `dayTo` | int 0–6 | `weekday` | giorni di inizio e fine |
| `fromHour`, `toHour` | int 0–24 | `hour` | ore di inizio e fine (`toHour` può superare 24 se la fascia passa la mezzanotte: in quel caso vale 24 + ore del giorno dopo, al massimo 30) |
| `slots` | int ≥ 1 | `count` | fasce orarie unite |
| `openMin` | int ≥ 0 | `count` | minimo di attività dell'offerta aperte nelle fasce |
| `base` | int ≥ 1 | `count` | massimo delle basi |
| `openShare` | number | `percent` | media delle quote dell'offerta |
| `bestDayShare` | number | `percent` | media della quota più alta alla stessa ora negli altri giorni |
| `contextShare` | number \| null | `percent` | media della quota del contesto; `null` fuori dal modo contesto |

`summaryColumns`: `rank`, `label`, `score`, `reasons`, `openShare`, `bestDayShare`, `contextShare`.

## Coverer (tabella `coverers`)

Attività dell'offerta aperte in almeno una fascia scoperta, al massimo 50 (research R8).

| Campo | Tipo | Formato |
|---|---|---|
| `name` | string (estratto, escapato nella pagina) | — |
| `category` | string | — |
| `bandsCovered` | int ≥ 1 | `count` |
| `weeklyHours` | number \| null | `decimal` |
| `sunday`, `late`, `allDay` | boolean | — |
| `rating` | number \| null | `rating` |
| `reviewsCount` | number \| null | `count` |
| `lat`, `lng` | number | `coordinate` |
| `id` | string | — |

## PlaceHours (tabella interna `placeHours`)

Una riga per ogni attività analizzata; `placeKey: 'id'`, `internal: true`, solo per `places.json`.

| Campo | Tipo |
|---|---|
| `id` | string |
| `weeklyHours` | number \| null |
| `hoursComplete` | boolean |
| `sunday`, `late`, `allDay` | boolean \| null (`null` senza orari) |
| `bandsCovered` | int ≥ 0 |

## Selezione per il compositore

Le prime `topK` righe di `bands`: `rank`, `band`, `label`, `score`, `reasons` (soli codici), `openShare`, `bestDayShare`, `contextShare`. Nessuna attività, nessun testo estratto.

## Aggregato

`byDay`: per ogni giorno (`key` "0"…"6", `label` nome inglese del giorno), `count` = ore della settimana in cui almeno metà dell'offerta è aperta. Serve al grafico a barre dell'impaginazione di riserva.

## Metriche

| Nome | Formato | Significato |
|---|---|---|
| `placesAnalyzed` | `count` | attività analizzate |
| `offerPlaces` | `count` | attività dell'offerta |
| `placesWithHours` | `count` | attività dell'offerta con almeno un giorno leggibile |
| `hoursMissing` | `count` | attività (offerta e contesto) senza orari o con giorni non leggibili |
| `activeSlots` | `count` | fasce attive |
| `uncoveredBands` | `count` | fasce scoperte in classifica |
| `topBand` | `weekband` | fascia più scoperta (0 se nessuna; la pagina mostra "—" se non ci sono fasce) |
| `topScore` | `score` | punteggio della fascia più scoperta |
| `sundayShare` | `percent` | quota dell'offerta aperta la domenica |
| `lateShare` | `percent` | quota dell'offerta aperta alle 22 in almeno un giorno |
| `open24hPlaces` | `count` | attività dell'offerta aperte 24 ore in almeno un giorno |
| `windowStart`, `windowEnd` | `hour` | ore analizzate (`fromHour`, `toHour`), segnaposto per i testi (aggiunte dopo le run reali) |

Metriche di testata: `uncoveredBands` ("Uncovered time bands"), `sundayShare` ("Open on Sunday"), `lateShare` ("Open late"), `open24hPlaces` ("Open around the clock").

## Note (codici)

| Codice | Quando |
|---|---|
| `no-matching-category` | categorie indicate e nessuna attività le possiede: nessuna classifica |
| `too-few-places` | meno di `MIN_PLACES` = 10 attività dell'offerta con orari: nessuna classifica |
| `no-context` | classifica presente e modo contesto non attivo |
| `hours-missing` | almeno un'attività senza orari o con giorni non leggibili, con il numero |
| `no-uncovered` | analisi fatta e nessuna fascia scoperta |
| `declared-hours` | ogni volta che c'è una classifica (FR-014): orari dichiarati su Google Maps, abituali, senza festività né affluenza |
| `filtered` | giorni o ore impostati: la classifica considera solo quelli |

## Configurazione (`src/modules/hours/config.ts`)

`OPEN_MINUTES` 30, `ACTIVE_SHARE` 0,25, `MIN_CONTEXT_SHARE` 0,1, `WEIGHTS` `{ day: 1, context: 1 }`, `UNCOVERED_MIN` 40, `LATE_HOUR` 22, `MIN_PLACES` 10, `MAX_COVERERS` 50, `DEFAULT_TOP_K` 5, `HALF_OPEN_SHARE` 0,5 (aggregato `byDay`).
