# Ricerca: meno impaginazioni standard (spec 012)

Fonti: log delle 97 run reali dell'actor su Apify (18–19 dicembre, letti con l'API dei log, gratis), codice di `src/compose/layout/`, prompt generato da `@openuidev/lang-core` (`src/compose/openui/library.json`), prove locali del parser senza rete.

## R1. Il prompt di OpenUI insegna proprio le espressioni che vietiamo

**Scoperta**: il messaggio di sistema dell'impaginazione è `RULES` (nostro, 8 regole) seguito da `OPENUI_SPEC.prompt`, il prompt generico di lang-core (circa 11.800 caratteri, quasi 3.000 token). Anche con `bindings: false` e `builtinFunctions: false` quel prompt contiene ancora:

- regole di sintassi su concatenazione di stringhe con `+`, accesso con indice, operatori aritmetici, confronti, logica e condizioni `? :` (regole 8 e 10–15);
- una sezione `Mutation` e i pulsanti di aggiornamento con `@Run`;
- una sezione "Data Workflow" con l'esempio **RIGHT** che usa `@Count`, `@Filter`, `@Each`, `Mutation` e `$title`, e la regola "usa i dati reali come valori predefiniti delle Query (3–5 righe)";
- la frase "se manca uno strumento, usa dati finti realistici".

Le nostre regole 1 e 3 dicono il contrario. Il modello riceve due istruzioni opposte e a volte segue quella di OpenUI: è la spiegazione più probabile della prima causa di rifiuto (espressione vietata, 22 prime risposte su 41 rifiutate).

Le opzioni di `library.prompt()` (`preamble`, `additionalRules`, `toolExamples`, `toolCalls`) aggiungono testo ma **non tolgono** quelle sezioni (verificato: con `toolExamples` l'esempio con `@Count` e `Mutation` resta).

**Decisione**: `scripts/build-openui-spec.ts` genera il prompt di lang-core e poi lo **ripulisce** in modo deterministico: toglie le regole di sintassi 8 e 10–15, le righe su aggiornamento e `@Run`, le sezioni "Mutation" e "Data Workflow", la frase sui dati finti e i riferimenti a `Mutation()` e `$binding`; passa i nostri esempi con `toolExamples`. Un test controlla che il prompt generato non contenga `@Count`, `@Each`, `@Filter`, `Mutation`, `$var`, `refreshInterval`, "mock data", "Ternary", "Arithmetic". Il prompt si accorcia di circa 3.500 caratteri (circa 900 token in meno), più degli esempi che aggiungiamo (R5).

**Alternative**: scrivere da zero la parte sui componenti (perderemmo l'allineamento automatico con la libreria, che un test oggi garantisce); lasciare il prompt e rafforzare solo le nostre regole (il conflitto resta).

## R2. Il costrutto ricorrente "espressione vietata + nome non definito"

**Dati**: in 14 prime risposte rifiutate l'espressione vietata arriva insieme a un riferimento non definito, sempre su `Col.data`, `HorizontalBarChart.labels` e `Series.values` (a volte `ZoneMap.rows`). Il log non dice quale costrutto.

**Prove del parser** (locali, gratis): `@Each(q, "item", item.name)`, `@Filter(...)`, `@Sort(...)` producono un'espressione vietata **senza** riferimento non definito. La firma "vietata + non definita" esce quando il modello usa come identificatore un nome mai definito, per esempio una chiave dei dati scritta direttamente (`density.zones.label` invece di `q = Query(..., {key: "density.zones"}, [])` e poi `q.label`): il parser segnala `density` come non definito e il validatore rifiuta l'accesso a un campo che non viene da una Query. Anche le virgolette non chiuse dentro un testo danno un nome non definito.

**Decisione**: ipotesi principale "chiave dei dati usata come identificatore", da confermare con la prova diagnostica (R3) prima di scrivere la sua riparazione.

**Esito della prova diagnostica (T015, `docs/run-reali-012.md`)**: confermata. Delle 8 risposte rifiutate, 6 usano la chiave come nome (`leads.all.name`, `leads.byGap.label`, `density.ranking.label`, `PlaceMap(leads.all)`; in una la Query si chiama `leads` e legge `leads.all`, poi il modello scrive `leads.all.name`), una scrive la Query dentro la colonna (`Col("Rank", Query(...).rank)`), una mette una frase prima del programma (gli errori "programma incompleto, senza radice" dei giri precedenti). Nessuna funzione `@...`, nessun operatore in questo giro: il prompt di prima della pulizia li suggeriva, ma qui non sono comparsi. La riparazione prevista (R6, `data-key-reference`) aggiunge la Query mancante e riscrive il riferimento, solo se il percorso corrisponde esattamente a una chiave offerta più un campo esistente.

## R3. Diagnosi: tipo dell'espressione nel log e opzione dell'operatore

**Decisione**:

- Il log `Layout rejected` aggiunge `kinds`: per ogni espressione vietata il tipo da un elenco chiuso (`operator:+`, `ternary`, `function:Each`, `variable`, `index`, `number`, `member-of-non-query`, `reference`, `mutation`, `query-defaults`, `query-refresh`), più `repairs` (R6) e `dropped` (R7). Mai testo generato: il nome della funzione è accettato solo se è un nome di funzione di lang-core noto, altrimenti `function:other`.
- Variabile d'ambiente dell'actor `REPORT_LAYOUT_DIAGNOSTICS=on` (spenta per impostazione). La imposta solo il proprietario dell'actor nella versione: gli utenti dell'actor pubblico possono dare solo l'input, non le variabili d'ambiente. Con l'opzione accesa, ogni risposta rifiutata viene salvata nello store della run sotto `LAYOUT_REJECTED` (JSON: tentativo, programma, errori), e il log avverte che la diagnostica è accesa.
- `scripts/real-runs.ts --layout-diagnostics` imposta la variabile sulla versione dell'actor privato prima della build, scarica `LAYOUT_REJECTED` da ogni run in `test/fixtures/layout-rejected/` insieme a domanda, fixture e impostazioni dei moduli (dal riepilogo), e alla fine toglie la variabile. Se togliere la variabile richiede una nuova build, lo script la lancia. La checklist di lancio della 010 controlla che la variabile non ci sia.

I programmi salvati contengono testi scritti dal modello sulle **nostre** fixture (già nel repository): nessun dato di clienti.

**Alternative**: campo nascosto dell'input (lo potrebbe accendere chiunque); registrare il programma nel log normale (vietato dal principio III e dalla 006).

## R4. Costo e tempo di una correzione

Dalle ultime 30 run: prima chiamata d'impaginazione in media 7.660 token in entrata, 740 in uscita, 0,0011 $, 3,2 s; correzione in media 8.570 token, 0,0012 $, 2,7 s. Ogni correzione evitata risparmia circa 0,0012 $ e 3 s. Riparazioni e ripiego parziale sono codice, senza chiamate (FR-009, FR-015). `MAX_LLM_CALLS`, `LAYOUT_RESERVE` e `LAYOUT_INPUT_CAP` non cambiano.

## R5. Regole ed esempi nel prompt e nella correzione

**Decisione**:

- `RULES` in `src/compose/layout/prompt.ts` riscritte con coppie **SBAGLIATO / GIUSTO** (in inglese, come il resto del prompt), senza chiavi reali dei dati (chiavi d'esempio come `<run>.zones`):
  - titolo con numero: `CardHeader("Top 5 zones")` → `CardHeader("Top {{<run>.params.topK}} zones")` o `CardHeader("Most underserved zones")`;
  - ora nel testo: `"open after 22"` → `"open from {{<run>.metrics.windowStart}}"` o `"open late in the evening"`;
  - chiave usata come nome: `Col("Zone", density.zones.label)` → `zones = Query("get_report_data", {key: "density.zones"}, [])` e `Col("Zone", zones.label)`;
  - funzioni e operatori: `@Count(q)`, `"Found " + q.count`, `q.count > 5 ? ... : ...` → un segnaposto `{{<run>.metrics.count}}` nel testo;
  - inizio: niente testo prima o dopo il programma, prima riga `root = Stack([...])`.
- Un esempio completo e corto (KPI con segnaposto, tabella e grafico da Query) passato a lang-core con `toolExamples`, al posto dell'esempio con `@Count`.
- `correctionMessages` per l'impaginazione: dopo l'elenco degli errori, un **suggerimento fisso per codice** (e per tipo di espressione, R3) con la forma ammessa; mai testo della risposta. I messaggi del validatore restano come oggi (non citano i testi).

Misura prevista: prompt di sistema da circa 15.000 a circa 13.000 caratteri; la richiesta resta sotto `LAYOUT_INPUT_CAP` (16.000 token) con tutti i moduli (test esistente sulle due fixture).

## R6. Riparazioni nel codice

Nuovo `src/compose/layout/repair.ts`: `repairLayout(program, errors, context)` restituisce il programma riparato e l'elenco delle riparazioni. Lavora sui token e sulle istruzioni di lang-core (`tokenize`, divisione in istruzioni con le posizioni, `mergeStatements`, che toglie anche le istruzioni non più raggiungibili), mai con espressioni regolari sul programma intero. Dopo la riparazione il programma passa da `validateLayout` completo (FR-008); se non passa, la riparazione si scarta.

| Riparazione | Quando | Cosa fa |
|---|---|---|
| `outside-text` | testo prima o dopo il programma (oltre al recinto di codice, già tolto oggi) | tiene solo le righe `identificatore = ...` dalla riga `root` in poi |
| `digits-to-placeholder` | `digits-in-text` | ogni numero del testo (riconosciuto con i separatori della lingua del report, con `%` e ora `22:00`) viene confrontato con i segnaposto **offerti** all'LLM (`describeKeys`): valore grezzo uguale, o testo uguale al numero formattato come lo formatterà il renderer. Se corrisponde esattamente **un** segnaposto, il numero diventa `{{chiave}}` |
| `text-dropped` | cifre non riparabili in `TextContent.text`, `CardHeader.subtitle`, `Callout` (titolo o descrizione), didascalie e `xLabel`/`yLabel` | toglie l'elemento `TextContent` o `Callout` dall'array che lo contiene, o l'argomento facoltativo (sottotitolo, didascalia, etichetta d'asse) |
| `standard-title` | cifre non riparabili in `CardHeader.title`, `TabItem.trigger` o `Col.label` | titolo standard del modulo (se tutte le Query della scheda appartengono alla stessa run), etichetta standard della colonna (se `Col.data` è `q.campo`); solo se `fallbackTexts` ha la lingua del report (oggi italiano e inglese), altrimenti nessuna riparazione |
| `query-defaults` | valori predefiniti di Query diversi da vuoto | li sostituisce con `[]` (tabelle e aggregati) o `{}` (oggetti) |
| `data-key-reference` | R2, se confermato dalla diagnosi | aggiunge `q<N> = Query("get_report_data", {key: "<chiave>"}, [])` e riscrive `chiave.campo` in `q<N>.campo`, solo per chiavi offerte e campi esistenti |
| `inline-query` | Query scritta dentro un'espressione (trovata con la prova diagnostica) | la sposta in una istruzione propria, riusando quella che legge la stessa chiave, e scrive il nome al suo posto |

Elenco definitivo dopo la Fase A: le sette riparazioni sopra. `data-key-reference` copre anche il caso "Query con il nome del modulo + chiave ripetuta" (19-1). Le funzioni `@...` e gli operatori restano solo nel prompt e nei suggerimenti della correzione: non hanno una forma ammessa con lo stesso significato.

Nota di implementazione: le riparazioni lavorano su una vista del programma che separa i testi tra virgolette dal codice (`program-text.ts`); i confronti avvengono solo sul codice, mai dentro i testi. `tokenize` di lang-core non dà le posizioni dei testi, quindi non basta per riscrivere.

Regole comuni: nessun numero o testo inventato; nessun testo preso dai dati; un nome di attività con cifre copiato in un testo non diventa mai un segnaposto (non è un numero della run) e cade in `text-dropped` o `standard-title`.

**Ordine nel compositore**: prima risposta → controllo → se fallisce, riparazione → controllo (esito `llm-repaired`) → altrimenti correzione con il programma riparato e gli errori che restano (meno da correggere) → controllo → riparazione → controllo (`llm-corrected-repaired`) → ripiego parziale (R7) → impaginazione standard.

**Alternative**: correggere le cifre con una terza chiamata (più costi, FR-015); togliere le cifre dal testo lasciando il resto ("Top zone" da "Top 5 zone": testi rotti o fuorvianti).

## R7. Ripiego parziale

Nuovo `src/compose/layout/salvage.ts`, usato solo dopo la correzione:

- possibile solo se ogni errore che resta ha un `statementId`, nessuno riguarda `root`, e non ci sono errori di programma intero (`truncated`, `missing-root`, `too-large`, `parse-error` senza istruzione);
- toglie le istruzioni con errori e i loro riferimenti negli array (`mergeStatements` toglie quelle rimaste irraggiungibili); al più `MAX_DROPPED_STATEMENTS = 2` istruzioni, nuova costante in `COMPOSE_CONFIG`;
- per ogni run controlla che resti almeno una vista dei suoi dati (tabella, grafico, mappa o griglia che legge una Query di quella run); se manca, aggiunge in fondo la sezione standard di quella run, presa da `buildFallbackLayout` con un prefisso di identificatori proprio (`fb…`) per non scontrarsi con quelli dell'LLM;
- il risultato passa da `validateLayout`; se non passa, impaginazione standard come oggi.

Esito `llm-partial`, con il numero di istruzioni tolte nel log e nel riepilogo. Nessuna nota all'utente (FR-013): il report resta coerente e non mostra errori.

**Alternativa**: soglia più alta (più report diversi da come li ha pensati l'LLM, con il rischio di togliere la parte che risponde alla domanda).

## R8. Esito nel riepilogo

`LayoutOrigin` aggiunge `llm-repaired`, `llm-corrected-repaired`, `llm-partial`. Il riepilogo v1 aggiunge i valori all'enum `layout` (`src/output/summary.ts`, `.actor/dataset_schema.json`) e un campo facoltativo `layoutRepairs: { kinds: string[], droppedStatements: number }`. Solo aggiunte: i programmi che leggono il riepilogo continuano a funzionare. `scripts/real-runs.ts` conta i nuovi esiti come "senza riserva" e calcola SC-002 come `llm` + `llm-repaired`.

## R9. Prove reali

- **Fase A** (diagnostica): `real-runs.ts --layout-diagnostics --confirm-paid-run`, 20 domande, circa 0,06 $ (come il giro completo della 011). Se escono meno di 8 risposte rifiutate, un secondo giro solo con un nuovo ok.
- **Fase D** (finale): 20 domande senza diagnostica, circa 0,06 $, esito in `docs/run-reali-012.md` con il conteggio degli esiti (SC-001, SC-002, SC-004).
- SC-003 si misura **gratis**: le risposte rifiutate della Fase A ripassano dal nuovo validatore in un test, con lo stesso store ricostruito dalla fixture e dalle impostazioni salvate.
