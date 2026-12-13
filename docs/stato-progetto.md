# Stato del progetto

Documento di passaggio: chi riprende il lavoro (anche una nuova sessione di Claude) parte da qui, dopo `CLAUDE.md`.

Ultimo aggiornamento: 2026-12-13

## Il prodotto

Actor Apify "Google Maps Market Report": dai dati del Google Maps Scraper (compass) genera un report interattivo con UI generativa (OpenUI) su zone poco servite, priorità dei lead e fasce orarie scoperte. Modalità batch; un server MCP proprio (MCP App su AWS) solo dopo la validazione del mercato.

## Regole di lavoro

- spec-kit: specifica → piano → task → implementazione, una specifica per volta, un branch per specifica.
- Marco approva esplicitamente ogni artefatto prima della fase successiva; i documenti da approvare gli vanno mostrati in chat.
- Implementazione solo dopo l'approvazione dei task; a fine implementazione una pull request verso `main`, che va su `main` solo con la sua approvazione.
- Codice in inglese, documenti in italiano.
- Principi vincolanti: `.specify/memory/constitution.md`. Requisiti e decisioni: `docs/requisiti.md`.

## Decisioni prese

- TypeScript, Node 22, SDK Apify 4, Zod 4, Vitest. LLM tramite il proxy OpenRouter di Apify.
- Fonte dati: Google Maps Scraper (compass); in modalità autonoma lanciato in inglese.
- Output: report HTML autosufficiente nel key-value store, riepilogo JSON per gli agenti, output schema per la console.
- OpenUI adottato (spike in `docs/spikes/001-openui.md`): dati per riferimento con `Query("get_report_data", {key})`, libreria ridotta, bundle esbuild nostro.
- Moduli MVP: `leads`, `density`, `hours`, più il modulo generico. L'analisi della concorrenza sulle recensioni non è prioritaria: la offre già lo scraper di compass.

## Specifiche

| # | Specifica | Stato |
|---|---|---|
| 001 | Validazione e normalizzazione | Implementata sul branch `001-data-validation`; PR verso `main` da aprire e approvare |
| 002 | Acquisizione dati (modalità autonoma e da dataset) | Da fare |
| 003 | Catalogo moduli + modulo `leads` | Da fare |
| 004 | Composizione con LLM | Da fare |
| 005 | Rendering del report | Da fare |
| 006 | Output e pipeline completa | Da fare |
| 007 | Modulo `density` | Da fare |
| 008 | Modulo `hours` | Da fare |
| 009 | Modulo generico | Da fare |
| 010 | Monetizzazione e lancio | Da fare |

Dopo il lancio: 011 registrazione domande, 012 modulo `quality`, 013 esportazione CSV, 014 traduzioni e dati ISTAT, 015 Change Radar, 016 MCP App.

## In sospeso

- Approvazione della PR della 001 e delle 10 deviazioni elencate in `specs/001-data-validation/tasks.md`.
- Run di prova del Google Maps Scraper in inglese fatto (100 posti a New York, `restaurant` e `steakhouse`): è la fixture reale `test/fixtures/new-york-restaurants.json`, che sostituisce la sintetica `english-places.json`. La 001 la accetta senza modifiche (98 posti, 2 chiusi temporaneamente, nessun orario sconosciuto). PR verso `main` in attesa di approvazione.
- Il token GitHub dell'ambiente cloud usato finora non permette di aprire PR con `gh`: le PR vanno aperte da GitHub o da un ambiente con accesso valido.
