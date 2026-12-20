# Stato del progetto

Documento di passaggio: chi riprende il lavoro (anche una nuova sessione di Claude) parte da qui, dopo `CLAUDE.md`.

Ultimo aggiornamento: 2026-12-20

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
- Mappa (spec 014, 2026-12-20, al posto di Geoapify della 005): tessere vettoriali di OpenFreeMap (gratis, senza chiave) scaricate durante la run e disegnate in un unico SVG incorporato (stile Positron: strade, acqua, verde, nomi), al massimo 24 tessere e 4 richieste in parallelo. Accesa per impostazione, `REPORT_MAP_TILES=off` la spegne. Sfondo neutro con nota se OpenFreeMap non risponde in 20 s o il disegno supera 700 KB. Dettagli in `docs/sviluppo.md`.
- Output (spec 006): `report.html` e `places.json` nello store della run, riepilogo v1 (inglese, solo dati) come unico elemento del dataset, link firmati se gli storage sono privati. Eventi `report` + `place-analyzed`, addebitati solo dopo il salvataggio dei tre output; con nessun modulo eseguito solo `report`. Il limite di spesa dell'utente riduce `maxPlaces` o ferma la run prima dell'acquisizione. Nei prezzi (010) non vanno gli eventi automatici `apify-actor-start` e `apify-default-dataset-item`.
- Prezzi e lancio (spec 010, 2026-12-19): livello "medio" (`report` 0,05 $ e `place-analyzed` 0,002 $ al livello FREE dal 2026-12-20, sconti per SILVER e GOLD), calcolo in `docs/prezzi.md`, listino di riferimento in `scripts/pricing/prices.ts`. In modalità autonoma il limite di spesa copre anche lo scraper (listino letto alla run, riserva prudente, limite passato alla run figlia). README dello Store in inglese; note per sviluppatori in `docs/sviluppo.md`; passi nella console in `docs/lancio.md`; verifica dell'addebito in `docs/verifica-addebito.md`; email di conferma a OpenFreeMap in `docs/openfreemap-uso.md` (spec 014).
- Moduli MVP: `leads`, `density`, `hours`, più il modulo generico. L'analisi della concorrenza sulle recensioni non è prioritaria: la offre già lo scraper di compass.

## Specifiche

| # | Specifica | Stato |
|---|---|---|
| 001 | Validazione e normalizzazione | Fatta, su `main` (PR 1) |
| 002 | Acquisizione dati (modalità autonoma e da dataset) | Fatta, su `main` (PR 3) |
| 003 | Catalogo moduli + modulo `leads` | Fatta, su `main` (PR 4) |
| 004 | Composizione con LLM | Fatta, su `main` (PR 5) |
| 005 | Rendering del report | Fatta, su `main` (PR 6) |
| 006 | Output e pipeline completa | Fatta, su `main` (PR 8; run reali in `docs/run-reali.md`) |
| 007 | Modulo `density` (zone poco servite) | Fatta, su `main` (PR 9) |
| 008 | Modulo `hours` (fasce orarie scoperte) | Fatta, su `main` (PR 10) |
| 009 | Modulo generico `explore` (filtra, raggruppa, ordina) | Fatta, su `main` (PR 11; correzioni dalle run reali nella PR 12) |
| 010 | Monetizzazione e lancio | Codice e documenti su `main` (PR 17); actor pubblicato nello Store il 2026-12-20; manca la verifica dell'addebito da un secondo conto (`docs/verifica-addebito.md`) |
| 011 | Scelta dei moduli con Haiku, in due passi (requisito A12; fatta prima della 010) | Fatta, su `main` (PR 13; prove reali in `docs/run-reali-011.md`) |
| 012 | Meno impaginazioni standard: diagnosi, esempi nel prompt, riparazione nel codice (requisito A13; prima della 010) | Fatta, su `main` (PR 15) |
| 013 | Registrazione anonima delle domande e degli esiti (requisito L3; anticipata prima della 010, decisione di Marco del 2026-12-19) | Fatta, su `main` (PR 16; prova reale in `docs/run-reali-013.md`) |
| 014 | Mappa gratuita: sfondo disegnato dalle tessere vettoriali di OpenFreeMap al posto di Geoapify (decisione di Marco del 2026-12-20, prima della pubblicazione) | Fatta, su `main` (PR 19; run reale in `docs/run-reali-014.md`) |
| 015 | Report sull'andamento dell'actor a richiesta (requisito L6; decisione di Marco del 2026-12-20, dopo la pubblicazione) | In corso (PR da aprire) |

Dopo il lancio (numeri spostati per la 011, la 012, la 014 e la 015; la 013, registrazione domande, è stata anticipata prima della 010): 016 modulo `quality`, 017 esportazione CSV, 018 traduzioni e dati ISTAT, 019 Change Radar, 020 MCP App.

## In sospeso

- **Difetti di impaginazione del report dei lead** (requisito A14, 2026-12-20): grafico a torta vuoto ("No data") e report senza mappa in 2 run su 3 della domanda d'esempio di New York. Programmi in `test/fixtures/layout-defects/`. Da sistemare dopo il lancio.

- **Meno impaginazioni di riserva** (requisito A13): spec 012 fatta, su `main` (PR 15). Prova finale del 2026-12-19: 20 su 20 impaginazioni dell'LLM alla prima risposta (17 accettate, 3 riparate nel codice), nessuna correzione e nessuna riserva (prima: 12% riserva, 33% correzione). Ogni testo del report nella sua lingua (controllo nel codice); report in italiano o inglese, inglese per le altre lingue (`docs/run-reali-012.md`).
- **Prima della pubblicazione (lancio, 010)**: ricontrollare che la sezione Privacy del README corrisponda a quello che registra la telemetria (spec 013 FR-013) e che sull'actor pubblico ci siano `REPORT_TELEMETRY=on` e il token segreto. Controllare che la variabile `REPORT_LAYOUT_DIAGNOSTICS` NON sia impostata sull'actor pubblico (spec 012). Se accesa salva le risposte di impaginazione scartate nello store della run; `scripts/real-runs.ts --layout-diagnostics` la toglie da sola a fine prova.
- Prova reale della composizione (SC-005 della 004): **fatta** il 2026-12-18 con le prime run reali su Apify (spec 006): 12/12 scelte attese, 12/12 impaginazioni senza riserva, 0,0017 $ di LLM per report. Ha fatto emergere tre problemi corretti nella 006 (permessi sul dataset dell'utente, ragionamento del modello, impostazioni dei moduli nell'uscita strutturata). Dettagli in `docs/run-reali.md`. Dal cloud il proxy OpenRouter di Apify risponde solo da dentro una run; le run si lanciano con `scripts/real-runs.ts` (ambiente cloud con `api.apify.com` permesso).
- Scheda Output della console (T5): verificata a mano da Marco il 2026-12-18 su run reali; il link pubblico firmato funziona.
- **Calcolo del prezzo di vendita** (richiesta di Marco, 2026-12-13): stabilire a quanto vendere il servizio partendo dai costi reali misurati di scraper, LLM e calcolo. Costi misurati (2026-12-18, `docs/run-reali.md`): per un report da 100 attività calcolo ≈ 0,0004 $ e LLM ≈ 0,0017 $; scraper ≈ 0,38 $ per 100 attività (0,076 $ per 20; 0,50 $ nella prova della 002). Prezzi da fissare nella 010 (requisiti M1–M3).
- Dati reali in inglese (fixture `test/fixtures/new-york-restaurants.json`, su `main` con la PR 2): nessun testo delle recensioni (il modulo sui temi delle recensioni non è eseguibile), lo stato compare sia come "New York" sia come "NY", il campo città contiene il quartiere o il distretto. Usato nella 007 (`density`): il quartiere viene dal campo `neighborhood`.
- **Mappa OpenFreeMap** (spec 014): le condizioni d'uso ammettono i download offline piccoli (al massimo 3.000 tessere, 4 richieste in parallelo, User-Agent dell'app); ogni run ne è uno. Prima della pubblicazione Marco manda l'email di conferma (`docs/openfreemap-uso.md`).
- Decisioni della 007 (2026-12-18): zone a griglia quadrata (lato automatico 250 m–10 km, Milano 1 km, New York 1 km), nome della zona dal CAP più frequente e dal quartiere (con il riferimento di griglia se due zone hanno lo stesso nome); punteggio 0–100 = 50% domanda (recensioni per attività rispetto alla mediana) + 50% scarsità (quota della categoria rispetto all'area, solo se il dataset ha altre categorie); zona poco servita da 60; zone vuote mai in classifica, quelle circondate elencate come "possibili vuoti" (possono essere parchi o acqua); nuovo componente `ZoneMap` (celle colorate). Mancano dati di popolazione (D9): la misura è relativa e il report lo dice.
- Prova reale delle 3 domande sulle zone: **fatta** il 2026-12-18 con l'ok di Marco. 3 su 3 corrette, circa 0,013 $ in tutto (`docs/run-reali-007.md`).
- Decisioni della 008 (2026-12-19): settimana in 168 fasce di un'ora; un'attività è aperta in un'ora se è aperta almeno 30 minuti; si considerano solo le ore in cui almeno un quarto dell'offerta (nel giorno migliore) o del contesto è aperto; punteggio 0–100 = il più forte fra calo rispetto agli altri giorni alla stessa ora e calo rispetto alle altre categorie; fascia scoperta da 40; ore consecutive e stesse ore in giorni consecutivi unite ("lun–sab 20–24"). Nuovi formati dei numeri `weekday`, `hour`, `weekband` (fascia codificata come intero, scritta nella lingua del report anche nei segnaposto); nuovo componente `WeekGrid` (griglia 7×24, girata su telefono). Orari di consegna e asporto esclusi (requisito A9, "Dopo").
- Costo della descrizione dei moduli (2026-12-19, per la 010): con tre moduli la chiamata di scelta pesa circa 3.970 token stimati (prima 3.130) su un tetto di 5.000, l'impaginazione circa 7.250 su 16.000; il tetto della descrizione del catalogo è salito da 1.500 a 2.400. In più per report: meno di 0,0001 $.
- Decisioni della 009 (2026-12-19): modulo `explore` sempre disponibile, mai nel report senza domanda, un solo raggruppamento per run; filtri a lista chiusa (categorie dentro/fuori, voto e recensioni minimo/massimo, sito, telefono, orari, rivendicata presenti o assenti, CAP, quartieri, nome che contiene); al massimo 30 gruppi più "Altri" e "Non indicato"; indicatori fissi per gruppo; i valori mancanti non passano mai un filtro e sono contati. Tetti: descrizione del catalogo da 2.400 a 3.300 token (misurata 3.118 con quattro moduli), chiamata di scelta da 5.000 a 6.000. Domande di prova 17–20; la domanda 11 accetta `density` o `explore` per quartiere.
- Il lavoro si fa nell'ambiente cloud (richiesta di Marco, 2026-12-14); le PR si aprono da lì con `gh api`.
