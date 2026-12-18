# Stato del progetto

Documento di passaggio: chi riprende il lavoro (anche una nuova sessione di Claude) parte da qui, dopo `CLAUDE.md`.

Ultimo aggiornamento: 2026-12-18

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
- Fonte dati: Google Maps Scraper (compass); in modalità autonoma lanciato in inglese come run figlia, senza pagina di dettaglio, add-on né filtri a pagamento (spec 002; il filtro sulle chiuse costa il 20% e la 001 le esclude comunque). Modalità da ID di dataset nell'MVP.
- Output: report HTML autosufficiente nel key-value store, riepilogo JSON per gli agenti, output schema per la console.
- OpenUI adottato (spike in `docs/spikes/001-openui.md`): dati per riferimento con `Query("get_report_data", {key})`, libreria ridotta, bundle esbuild nostro.
- Composizione (spec 004): due chiamate all'LLM (scelta dei moduli con output strutturato, impaginazione in OpenUI Lang), ciascuna con una correzione; poi scelta predefinita o impaginazione di riserva costruita dal codice. Al massimo quattro chiamate per run. Modelli `anthropic/claude-haiku-5.5` e riserva `deepseek/deepseek-v4.1-flash` tramite il proxy OpenRouter di Apify. A runtime solo `@openuidev/lang-core`; la libreria dei componenti è generata in `src/compose/openui/library.json`. Telemetria di OpenUI spenta (`DO_NOT_TRACK`, `OPENUI_TELEMETRY_DISABLED`).
- Catalogo dei moduli (spec 003): moduli con impostazioni e risultati in Zod, descrizione per l'LLM senza dati estratti, risultati sotto chiavi stabili (`leads.all`, `leads.metrics.<nome>`). Modulo `leads`: punteggio 0–100, metà domanda (recensioni in scala logaritmica) e metà lacune (sito, scheda, voto basso, orari, telefono), catene −15; pesi in `src/modules/leads/config.ts`.
- Rendering (spec 005): `renderReport` produce un HTML autosufficiente (bundle esbuild con React e il renderer di OpenUI, dati e programma incorporati, CSP senza rete). Numeri formattati nel codice con `Intl` secondo la lingua del report; testi fissi in italiano o inglese. Se l'impaginazione dell'LLM non si visualizza, impaginazione di riserva con nota.
- Mappa: tessere Geoapify (stile `positron`, dati OSM) scaricate durante la run e incorporate, al massimo 24 tessere (6 crediti). Spenta per impostazione. Variabili d'ambiente dell'actor: `REPORT_MAP_TILES=on|off`, `GEOAPIFY_API_KEY`, `REPORT_MAP_USAGE_TOKEN` (token Apify del gestore per il contatore), `REPORT_MAP_DAILY_CREDITS` (tetto giornaliero, 2.500). Contatore nello store `gmaps-report-usage`, prenotazione prima del download; se il contatore non risponde o il tetto è raggiunto, sfondo neutro.
- Output (spec 006): `report.html` e `places.json` nello store della run, riepilogo v1 (inglese, solo dati) come unico elemento del dataset, link firmati se gli storage sono privati. Eventi `report` + `place-analyzed`, addebitati solo dopo il salvataggio dei tre output; con nessun modulo eseguito solo `report`. Il limite di spesa dell'utente riduce `maxPlaces` o ferma la run prima dell'acquisizione. Nei prezzi (010) non vanno gli eventi automatici `apify-actor-start` e `apify-default-dataset-item`.
- Moduli MVP: `leads`, `density`, `hours`, più il modulo generico. L'analisi della concorrenza sulle recensioni non è prioritaria: la offre già lo scraper di compass.

## Specifiche

| # | Specifica | Stato |
|---|---|---|
| 001 | Validazione e normalizzazione | Fatta, su `main` (PR 1) |
| 002 | Acquisizione dati (modalità autonoma e da dataset) | Fatta, su `main` (PR 3) |
| 003 | Catalogo moduli + modulo `leads` | Fatta, su `main` (PR 4) |
| 004 | Composizione con LLM | Fatta, su `main` (PR 5) |
| 005 | Rendering del report | Fatta, su main (PR 6) |
| 006 | Output e pipeline completa | Codice fatto (branch `claude/project-thread-9u7lt5`); run reali in attesa |
| 007 | Modulo `density` | Da fare |
| 008 | Modulo `hours` | Da fare |
| 009 | Modulo generico | Da fare |
| 010 | Monetizzazione e lancio | Da fare |

Dopo il lancio: 011 registrazione domande, 012 modulo `quality`, 013 esportazione CSV, 014 traduzioni e dati ISTAT, 015 Change Radar, 016 MCP App.

## In sospeso

- Prova reale della composizione (SC-005): `npx tsx scripts/compose-eval.ts --confirm-paid-run`, a pagamento, solo con l'ok di Marco, al più tardi nella 006. Marco va avvisato a ogni merge di PR finché non è fatta.
  - 2026-12-18, tentativo dal cloud (ambiente "Apify", con `APIFY_TOKEN` ad accesso completo): non riuscito, costo zero. Il proxy OpenRouter di Apify risponde `HTTP 403 access_denied` ("This request is not permitted in your current context") a ogni chiamata, anche a `GET /models`: accetta solo chiamate da dentro una run sulla piattaforma Apify (secondo i listing di terzi dello Store; la documentazione ufficiale non è stata verificata). Nel cloud serve anche `NODE_USE_ENV_PROXY=1`, perché il `fetch` di Node non usa da solo il proxy di rete.
  - Decisione di Marco (2026-12-18): la prova si fa nella 006, alla prima run reale su Apify, con `scripts/real-runs.ts` (12 run in modalità dataset sulle fixture caricate come dataset, più una ricerca da 20 attività; stima 0,30 $). Serve `api.apify.com` permesso nell'ambiente cloud.
- **Calcolo del prezzo di vendita** (richiesta di Marco, 2026-12-13): stabilire a quanto vendere il servizio partendo dai costi reali misurati di scraper, LLM e calcolo. Dati già raccolti: scraper 0,50 $ per 100 attività (prova della 002); LLM ≈ 0,0014 $ per report tipico e ≈ 0,0055 $ nel caso peggiore, ×10 per gli account Free (stima in `specs/004-llm-composition/research.md`, R3). Da completare con i costi di calcolo misurati e da fissare nella 010 (requisiti M1–M3).
- Dati reali in inglese (fixture `test/fixtures/new-york-restaurants.json`, su `main` con la PR 2): nessun testo delle recensioni (il modulo sui temi delle recensioni non è eseguibile), lo stato compare sia come "New York" sia come "NY", il campo città contiene il quartiere o il distretto. Da tenere presente per la 007 (`density`).
- **Mappa Geoapify**: prima di accenderla in produzione, chiedere a Geoapify conferma che le tessere incorporate in file consegnati ai clienti siano permesse dal piano gratuito; creare l'account (gratuito, senza metodo di pagamento) e provare `npx tsx scripts/render-preview.ts --real-tiles milano` (gratis, 6 crediti) con l'ok di Marco.
- Il lavoro si fa nell'ambiente cloud (richiesta di Marco, 2026-12-14); le PR si aprono da lì con `gh api`.
