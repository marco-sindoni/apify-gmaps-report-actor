# Lancio nello Store: passi nella console

Passi che fa Marco nella console di Apify (spec 010, research R11). Prima si provano su una **copia privata** dell'actor: la configurazione della monetizzazione si vede senza pubblicare. La pubblicazione vera si fa solo con l'ok esplicito di Marco: rende l'actor visibile a chiunque.

## 0. Prima di cominciare

- PR della 010 unita su `main` e actor ricostruito dalla console o con `npx -y apify-cli@latest push`.
- Controllo della sezione Privacy del README rispetto al record anonimo: ogni campo di `TelemetryRecordSchema` (`src/telemetry/record.ts`) è descritto in "What is saved" o è un codice tecnico citato lì; "What is never saved" è vero (spec 013, FR-013). Fatto per la PR della 010 il 2026-12-19; da rifare se il record cambia.
- Prezzi nella console uguali a `scripts/pricing/prices.ts` (tabelle in `docs/prezzi.md`).

## 1. Dati di fatturazione

Console → Settings → Billing / Payouts: dati di fatturazione e del pagamento (necessari per monetizzare).

## 2. Monetizzazione (Actor → Publication → Monetization → Set up monetization)

1. **Pricing**: pay per event, con **Store discounts** attivi (prezzi per livello).
2. **Primary event**: `place-analyzed`.
3. **Default events**: togliere `apify-actor-start` e `apify-default-dataset-item` (requisito M1, principio II).
4. **Additional events**:

    | Evento | Titolo | Descrizione | FREE | BRONZE | SILVER | GOLD |
    |---|---|---|---|---|---|---|
    | `report` | Report generated | One interactive report saved to your key-value store, with the summary in your dataset. Charged only after the report is saved. | 0,05 | 0,05 | 0,04 | 0,03 |
    | `place-analyzed` | Place analyzed | Each place analyzed in the report. Not charged for rejected, closed or duplicate places. | 0,002 | 0,002 | 0,0018 | 0,0016 |

    `report` è un evento "una volta per run".
5. **Summary → Advanced options**: costi della piattaforma **a carico dello sviluppatore** (non "Users absorb platform costs"); importo minimo del costo massimo per run **0,07 $**.

## 3. Variabili d'ambiente dell'actor pubblico (Actor → Source → Environment variables)

| Variabile | Valore | Segreta |
|---|---|---|
| `REPORT_TELEMETRY` | `on` | no |
| `REPORT_TELEMETRY_TOKEN` | token limitato del gestore (solo "Create" sui dataset), lo stesso dell'actor di pulizia | sì |
| `REPORT_TELEMETRY_OPERATOR_USER_ID` | user id di Marco (Settings → Account) | no |

Controlli:

- `REPORT_LAYOUT_DIAGNOSTICS` **non** deve esserci (spec 012: salverebbe le risposte scartate nello store del cliente).
- Mappa (spec 014): accesa senza variabili. `REPORT_MAP_TILES` assente (o `on`); se ci sono ancora `GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN` o `REPORT_MAP_DAILY_CREDITS`, toglierle (vengono ignorate). Prima di pubblicare, mandare l'email a OpenFreeMap (`docs/openfreemap-uso.md`); se rispondessero di no, impostare `REPORT_MAP_TILES=off`.
- La pianificazione `gmaps-report-telemetry-cleanup` (mensile, 03:00 Europe/Rome) è attiva.
- Dopo aver cambiato le variabili, ricostruire l'actor.

## 4. Pagina dello Store (Actor → Publication → Display information)

- Titolo: `Google Maps Market Report: Gaps, Leads & Opening Hours`
- Slug / URL: `google-maps-market-report`
- Descrizione breve: `Turns Google Maps places into an interactive AI report: underserved areas, leads to contact first, uncovered opening hours. Ask in plain English or Italian.`
- Categorie: Lead generation, Business, AI
- Icona: da scegliere (nessuna immagine di marchi altrui).
- README: quello del repository (la console lo prende dalla build).

## 5. Pubblicazione (solo con l'ok di Marco)

Actor → Publication → Publish to Store. Poi, da una finestra anonima, controllare la pagina: titolo, descrizione, prezzi per evento, sezione dei costi del README, esempi apribili, scheda Input.

## 6. Subito dopo

1. **Verifica dell'addebito** dal conto di prova (`docs/verifica-addebito.md`), prima di promuovere l'actor.
2. Se servono correzioni di prezzo, farle **prima del primo cliente pagante**: dopo, ogni aumento richiede 14 giorni di preavviso, una volta al mese, e non si annulla.
3. Aggiornare `docs/requisiti.md` (M3, T4) e `docs/stato-progetto.md`.

## Attenzione

- Aumentare un prezzo, aggiungere un evento a pagamento o cambiare modello sono "cambi significativi" (14 giorni, una volta al mese, irrevocabili senza il supporto).
- Ridurre un prezzo, togliere un evento o cambiare le descrizioni ha effetto subito.
