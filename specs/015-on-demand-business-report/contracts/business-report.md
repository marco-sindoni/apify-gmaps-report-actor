# Contract: comando `business-report`

```text
npx tsx scripts/business-report.ts [--from AAAA-MM] [--to AAAA-MM] [--insights export.json]
    [--actor gmaps|meta-ads] [--file records.json] [--exclude-days AAAA-MM-GG[,AAAA-MM-GG..AAAA-MM-GG]] [--out cartella]
```

Dal cloud: `NODE_USE_ENV_PROXY=1` davanti. Serve sempre `APIFY_TOKEN` (dell'operatore): `--file` sostituisce solo la telemetria online, statistiche e consumi si leggono comunque. L'opzione `--insights` arriva con T019–T020.

## Comportamento

- Per ogni actor (tutti, o solo quello di `--actor`; `--file` vale solo con `--actor`): `GET /v2/acts/appgrove~google-maps-market-report` e `GET /v2/acts/appgrove~meta-ads-competitor-report`, dataset `gmaps-report-telemetry-AAAA-MM` e `meta-ads-report-telemetry-AAAA-MM`.
- Solo letture: `GET /v2/users/me/usage/monthly`, `GET /v2/users/me/limits`, elementi dei dataset `gmaps-report-telemetry-AAAA-MM` del periodo e del periodo precedente. Un dataset del mese assente non è un errore.
- Scrive `report.html` e `riepilogo.md` nella cartella di uscita e stampa i due percorsi.
- Codici d'uscita: 0 report scritto (anche con export ignorato o telemetria assente, con note nella pagina); 1 argomenti non validi; 2 token mancante o rifiutato, o actor non leggibile (nessun file scritto).

## Pagina `report.html`

- Documento HTML5 autonomo, `lang="it"`, `<meta name="viewport">`, CSS in `<style>`, nessun `<script>`, nessuna risorsa esterna, sotto 300 KB.
- Sezioni nell'ordine di FR-004, ciascuna con la riga "Fonte: …".
- Ogni stringa letta è passata da escape (`& < > " '`).
- Non contiene: il token, ID o link di run/dataset/storage, ID utente, dati delle attività.

## `riepilogo.md`

Titolo con il periodo, 4–6 righe con i numeri chiave e le variazioni, una riga sulle note principali. È il testo che Claude usa nella risposta in chat.
