# Modello dei dati – 002 Acquisizione dei dati

Tipi derivati da schemi Zod dove arrivano dall'esterno (input), interfacce TypeScript per il resto. Nomi in inglese come nel codice.

## ActorInput (esistente, `src/input.ts`, esteso)

| Campo | Tipo | Regola |
|---|---|---|
| `question` | string? | invariato (usato dalla spec 004) |
| `searchTerms` | string[]? | ripuliti: spazi tolti, vuoti scartati, duplicati scartati senza distinguere maiuscole (FR-003) |
| `location` | string? | obbligatoria se ci sono termini e non c'è `datasetId` (FR-002) |
| `maxPlaces` | int 10…1000, default 100 | invariato (FR-004) |
| `datasetId` | string? | ID o nome (`utente~nome`) di un dataset |

Errore d'input ⇒ `InputError` con messaggio leggibile (research R8); nessuna raccolta avviata.

## AcquisitionRequest

Unione discriminata, prodotta dall'input:

- `{ mode: 'search', searchTerms: string[] (≥ 1), location: string, maxPlaces: number }`
- `{ mode: 'dataset', datasetId: string, maxPlaces: number, ignoredSearch: boolean }` — `ignoredSearch` vero se c'erano anche termini (FR-001, avviso nel log)

## ScraperInput

Oggetto passato allo scraper, costruito da una funzione pura (research R1). Campi e valori fissi in `contracts/acquire.md`.

## DataProvenance (FR-016)

| Campo | Tipo | Modalità |
|---|---|---|
| `mode` | `'search'` \| `'dataset'` | entrambe |
| `searchTerms` | string[] | ricerca (dall'input); dataset (da `searchString` delle righe, se presente) |
| `location` | string | solo ricerca |
| `language` | string | ricerca (`en`); dataset (da `language` delle righe, se presente; più lingue ⇒ la più frequente) |
| `maxPlaces` | number | entrambe |
| `scraperRunId` | string | solo ricerca |
| `datasetId` | string | entrambe (in ricerca, il dataset prodotto dallo scraper) |
| `rowsReceived` | number | entrambe: righe passate alla validazione |
| `acquiredAt` | string ISO 8601 | entrambe |

Contiene testi dell'utente e del dataset: vanno mostrati con escape (principio III).

## AcquisitionResult

- `{ status: 'acquired', rows: unknown[], provenance: DataProvenance }` — righe nell'ordine ricevuto, non modificate, al massimo il tetto della modalità (FR-006, FR-010, FR-012)
- `{ status: 'failed', reason, message, details }` con `reason`:

| `reason` | Quando | `details` |
|---|---|---|
| `insufficient-time` | tempo rimasto sotto il minimo per lanciare lo scraper | secondi disponibili, minimo |
| `scraper-start-failed` | la piattaforma rifiuta l'avvio | messaggio della piattaforma |
| `scraper-failed` | la raccolta finisce in uno stato diverso da `SUCCEEDED` | `runId`, `status` |
| `no-results` | la ricerca riuscita restituisce zero righe | termini, località |
| `dataset-not-found` | il dataset non esiste o non è accessibile | `datasetId` |
| `dataset-empty` | il dataset esiste ma ha zero righe | `datasetId` |

`message` è in inglese, dice cosa è successo e cosa fare (SC-005). Nessun caso registra eventi a pagamento (FR-014).

## Transizioni (modalità ricerca)

input valido → controllo del tempo → avvio scraper → attesa fine → stato `SUCCEEDED`? → lettura righe (≤ `maxPlaces`) → zero righe? → `acquired`. Ogni freccia ha un ramo `failed` con il motivo della tabella.
