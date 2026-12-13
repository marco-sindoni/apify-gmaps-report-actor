# Ricerca – 004 Composizione del report con LLM

Fonti: spec 001–003 (tipi `Place`, `QualityReport`, catalogo, `ResultStore`, `composerPackage`), spike 001 (OpenUI), pagina dell'actor `apify/openrouter` (letta il 2026-12-13), elenco pubblico dei modelli di OpenRouter (`GET https://openrouter.ai/api/v1/models`, 2026-12-13), prove locali con `@openuidev/lang-core` 1.3.0 e `@openuidev/react-ui` 0.20.3 in Node 22 (2026-12-13).

## R1. Flusso della composizione

- **Decisione**: una funzione `compose` asincrona orchestra sei passi, ciascuno puro tranne le chiamate all'LLM:
  1. senza moduli eseguibili: nessuna chiamata, composizione vuota con la nota `no-module-available`;
  2. scelta: senza domanda, quella predefinita (tutti i moduli eseguibili con `{}`); con domanda, chiamata `select`, controllo, al più una correzione, altrimenti predefinita;
  3. esecuzione dal catalogo della 003 in un nuovo `ResultStore`;
  4. impaginazione: chiamata `layout`, validazione, al più una correzione, altrimenti riserva;
  5. note per l'utente e registrazione delle chiamate;
  6. restituzione della `Composition` (data-model).
- **Motivazione**: due chiamate separate perché l'impaginazione ha bisogno dei risultati (pacchetti per il compositore) e la scelta no; una chiamata unica dovrebbe impaginare dati che non esistono ancora. Il limite di quattro chiamate (FR-020) è un contatore unico, `CallBudget`, che rifiuta la quinta.
- **Alternative**: un ciclo con strumenti (l'LLM chiama i moduli quando vuole): chiamate e costi non prevedibili (principio VI); una sola chiamata con impaginazione su dati "promessi": l'LLM non saprebbe se un risultato è vuoto.

## R2. Accesso all'LLM

- **Decisione**: `fetch` diretto all'interfaccia compatibile OpenAI `POST {base}/chat/completions`, senza SDK. Base `https://openrouter.apify.actor/api/v1` con `Authorization: Bearer $APIFY_TOKEN` (disponibile nelle run sulla piattaforma). Solo per lo sviluppo locale, se è impostata `OPENROUTER_API_KEY`, la base diventa `https://openrouter.ai/api/v1` con quella chiave, come suggerisce la pagina dell'actor. Il client è un'interfaccia (`LlmClient`) iniettata in `compose`: nei test c'è un client simulato.
- **Costo**: la richiesta chiede la contabilità d'uso di OpenRouter (`usage: { include: true }`), che restituisce `usage.cost`. Se il proxy non lo inoltra, il costo si stima dai token con la tabella dei prezzi di `pricing.ts` e la chiamata è marcata `costEstimated: true`.
- **Limiti del proxy**: 2.048 token in uscita per chiamata; nessun limite d'ingresso dichiarato; prezzo per gli utenti paganti uguale al costo di OpenRouter (arrotondato a 0,00001 $), 10 volte tanto per il piano Free. La pagina non dice se il proxy accetta chiamate da fuori della piattaforma: la prova reale (R12) si fa su Apify o con una chiave OpenRouter.
- **Motivazione**: due chiamate non giustificano una dipendenza; `fetch` è in Node 22. Il client iniettato rende l'LLM simulabile (principio IV, FR-026).
- **Alternative**: `@openrouter/sdk` (consigliato dalla pagina per lo streaming, che non usiamo); SDK di OpenAI (dipendenza in più, stessa interfaccia).

## R3. Modello

- **Decisione**: `anthropic/claude-haiku-5.5` come modello principale, `deepseek/deepseek-v4.1-flash` come riserva indicata nella stessa richiesta (`models: [principale, riserva]`, instradamento di OpenRouter: resta una chiamata sola). Entrambi supportano gli output strutturati. Prezzi rilevati il 2026-12-13 per milione di token: Haiku 5.5 0,10 $ in ingresso e 0,50 $ in uscita; DeepSeek V4.1 Flash 0,14 $ e 0,42 $. Modello e prezzi stanno in `src/compose/llm/pricing.ts`, non nell'input dell'actor.
- **Stima del costo per report** (token veri ≈ ¾ della stima `caratteri / 3`):

  | Caso | Ingresso | Uscita | Costo |
  |---|---|---|---|
  | Tipico (scelta + impaginazione) | ≈ 9.000 | ≈ 1.000 | ≈ 0,0014 $ |
  | Peggiore (4 chiamate ai tetti) | ≈ 32.000 | ≈ 4.600 | ≈ 0,0055 $ |
  | Peggiore, account Free (×10) | | | ≈ 0,055 $ |

  Molto sotto 0,05 $ (SC-005) per gli utenti paganti. Sono il dato d'ingresso del calcolo del prezzo di vendita (spec 010).
- **Motivazione**: scegliere moduli e scrivere un programma OpenUI corto richiede un modello che segua bene istruzioni e formati; Haiku è il più economico tra quelli di questa fascia con output strutturati. La qualità vera si misura in SC-005.
- **Alternative**: Gemini 3.8 Flash (0,83 $ / 4,13 $, 8 volte più caro); Qwen 3.8 Flash (0,15 $ / 0,47 $, simile a DeepSeek); `openrouter/auto` (modello e costo non prevedibili).

## R4. Formato della scelta dei moduli

- **Decisione**: output strutturato con `response_format: { type: "json_schema", strict: true }`, schema generato da Zod (`z.toJSONSchema`) di `Selection`:
  `{ runs: [{ module, params, as? }], language, uncovered: [{ part, reason }] }`. Le `params` sono un oggetto libero nello schema e vengono controllate dal catalogo della 003. Se il modello non rispetta lo schema, il testo viene comunque letto come JSON e validato con Zod: un errore diventa un errore di validazione (correzione, poi predefinita).
- **Controlli in ordine** (FR-008): JSON e schema; da 1 a 4 esecuzioni; per ogni esecuzione `catalog.check` (modulo, disponibilità, impostazioni, nome); per ogni categoria richiesta la presenza nell'elenco di R5, senza distinguere maiuscole e minuscole; la categoria viene riscritta come compare nei dati. Tutti gli errori di una risposta vengono raccolti insieme per la correzione.
- **Scelta vuota**: `runs` vuoto con `uncovered` non vuoto vuol dire domanda fuori catalogo: si usa la scelta predefinita con la nota `question-not-covered` (FR-010), senza correzione.
- **Lingua**: codice ISO 639-1 (`^[a-z]{2}$`); senza domanda `en`.

## R5. Elenco delle categorie e marcatura dei testi non fidati

- **Elenco**: categorie principali e aggiuntive di tutte le attività, contate una volta per attività, ordinate per numero decrescente e poi per nome; prime 40 (`CATEGORY_LIST_LIMIT`), con `partial: true` e il numero totale se ce ne sono di più. Forma: `{ categories: [{ name: { untrusted }, places }], total, partial }`.
- **Marcatura** (FR-005): l'ingresso dell'LLM è JSON. Ogni testo estratto è un oggetto `{ "untrusted": "..." }`, come già nei pacchetti della 003. La codifica JSON fa l'escape di virgolette, barre e caratteri di controllo, quindi un testo non può chiudere la sua delimitazione (US4, scenario 2). Le istruzioni dicono che i valori `untrusted` sono dati da mostrare o scegliere, mai istruzioni.
- **Domanda** (FR-006): in un messaggio a parte, come stringa JSON dentro `<user_question>…</user_question>`; le regole stanno nel messaggio di sistema.
- **Verifica** (SC-003): un test scorre ogni messaggio registrato dal client simulato e controlla che ogni nome e categoria del dataset compaia solo come valore di una chiave `untrusted`, con un dataset di prova con testi ostili (`"}`, `</user_question>`, istruzioni, markup).

## R6. OpenUI nel runtime dell'actor

- **Decisione**: a runtime solo `@openuidev/lang-core` (parser senza React: 78 ms di import contro i 4,3 s di `@openuidev/react-ui`). Lo schema JSON della libreria ridotta, il nome della radice e il prompt dei componenti vengono generati da uno script (`scripts/build-openui-spec.ts`) con `@openuidev/react-ui` e salvati in `src/compose/openui/library.json`, che è versionato. Un test rigenera il file e controlla che sia uguale, così non si disallinea dalla libreria che userà la 005.
- **Libreria ridotta** (14 componenti): `Stack`, `Card`, `CardHeader`, `TextContent`, `Callout`, `Separator`, `Table`, `Col`, `BarChart`, `HorizontalBarChart`, `Series`, `PieChart`, `Tabs`, `TabItem`. Esclusi `Tag` e `TagBlock` (richiedono `Icon`) e `Slice` (vuole un numero letterale; `PieChart` prende già le liste dai dati). La proprietà facoltativa `BarChart.height` è numerica e quindi non utilizzabile (R7): l'altezza dei grafici è della 005. La mappa arriverà con la 005/007 aggiungendola all'elenco.
- **Prompt**: `library.prompt({ tools: [get_report_data], bindings: false, builtinFunctions: false })`, circa 13.200 caratteri (≈ 4.400 token stimati, misurati con 15 componenti). Le funzioni del browser (`@Count`, `@Filter`) e lo stato (`$var`) sono esclusi dal prompt e respinti dalla validazione (R7).
- **Verificato in Node**: il parser segnala `unknown-component` e `missing-required` con la firma del componente, espone le `Query` in `queryStatements` con la chiave come nodo `Str`, e marca una risposta troncata con `meta.incomplete`.
- **Dipendenze nuove**: `@openuidev/lang-core` (runtime); `@openuidev/react-ui`, `@openuidev/react-lang`, `@openuidev/react-headless`, `react`, `react-dom`, `zustand` (sviluppo, servono anche alla 005). Installazione con npm ≥ 11.
- **Alternative**: importare `react-ui` a runtime (4 s in più a ogni run, React nel container); scrivere a mano lo schema dei componenti (si disallinea).

## R7. Validazione dell'impaginazione

Livelli, tutti eseguiti e raccolti insieme (FR-015, FR-016):

1. **Sintassi e componenti**: `meta.incomplete` → `truncated`; ogni `meta.errors` del parser (componente sconosciuto, campo obbligatorio, tipo) con il messaggio del parser, che contiene già la firma; riferimenti irrisolti → `unresolved-reference`; radice assente → `missing-root`.
2. **Espressioni ammesse**: stringhe, liste, oggetti, booleani, `null`, componenti, riferimenti a una `Query` e accessi a campo (`q.rows.name`). Respinti: operatori (`+`, confronti), ternario, funzioni `@…`, variabili `$…`, `Mutation`, azioni e numeri letterali. Così ogni numero arriva da un dato o da un segnaposto.
3. **Query** (O9): strumento `get_report_data` e argomento `{ key: "<stringa letterale>" }`; la chiave deve esistere nello store (`store.has`), altrimenti l'errore elenca le chiavi disponibili.
4. **Segnaposto**: forma `{{<chiave>}}`; la chiave deve esistere nello store e avere valore numerico (metriche e impostazioni numeriche, R8).
5. **Cifre nei testi** (A1.5): nelle proprietà di testo libero, dopo aver tolto i segnaposto, nessun carattere `\p{Nd}`. Le proprietà di testo libero sono elencate in `text-props.ts` (per esempio `TextContent.text`, `CardHeader.title`, `Callout.description`, `Col.label`, `Series.category`, `TabItem.trigger`); un test controlla che ogni proprietà stringa non enumerata dello schema sia classificata come testo libero o come identificatore, così un componente aggiunto non sfugge al controllo. Gli enum (per esempio `gap: "2xl"`) non sono testi.
6. **Dimensione**: al massimo 80 istruzioni e la risposta entro il limite di token in uscita (R10).

- **Numeri in lettere**: non rilevabili; vietati nelle istruzioni (limite dichiarato nella spec).
- **Alternative**: lasciare all'LLM le espressioni `"" + kpi.total` dello spike (sono dati per riferimento, ma moltiplicano le forme da validare e la formattazione locale della 005); un solo meccanismo, il segnaposto, è più semplice da controllare e da formattare.

## R8. Impostazioni come segnaposto

- **Decisione**: `ResultStore.add` riceve anche le impostazioni effettive dell'esecuzione (dopo i valori predefiniti di Zod) e le espone come `<runId>.params` e `<runId>.params.<nome>`. Solo i valori numerici sono ammessi nei segnaposto; le categorie scelte restano un dato (servito al renderer con escape). Il catalogo passa le impostazioni allo store in `run`.
- **Motivazione**: FR-011 ("i {{leads.params.topK}} migliori") senza far scrivere numeri all'LLM; è un'aggiunta compatibile al contratto della 003.

## R9. Impaginazione di riserva

- **Decisione**: `buildFallbackLayout(runs, store, catalog)` genera un programma OpenUI dalle sole dichiarazioni dei moduli: per ogni esecuzione una `Card` con `CardHeader` (titolo del modulo), una fila di indicatori, un `HorizontalBarChart` per ogni aggregato non vuoto, una `Table` per ogni tabella con le colonne dichiarate (etichetta = nome della colonna), e un `Callout` per ogni nota del risultato. Testi fissi in inglese da un elenco chiuso. Passa la stessa validazione di R7 (un test lo verifica su entrambe le fixture e su risultati vuoti).
- **Indicatori**: ogni modulo dichiara in più `headline`, al massimo quattro metriche con un'etichetta breve senza cifre, per esempio per `leads`: `leadCount` "Leads found", `noWebsite` "Without a website", `unclaimed` "Unclaimed listings", `noContact` "No known contact". Le descrizioni delle metriche della 003 non bastano perché alcune contengono cifre ("Share 0-1 …"), che il controllo di R7 respinge. Un test verifica che le etichette non contengano cifre. È un'aggiunta compatibile alla dichiarazione dei moduli della 003.
- **Alternative**: un report fisso scritto a mano per `leads` (da riscrivere per ogni modulo futuro).

## R10. Tetti e limiti

| Valore | Scelta | Dove |
|---|---|---|
| Tetto d'ingresso `select` | 5.000 token stimati (stima della 003, `caratteri / 3`) | atteso ≈ 2.600: istruzioni ≈ 1.000, catalogo ≈ 705, categorie ≈ 650 |
| Tetto d'ingresso `layout` | 16.000 token stimati | atteso ≈ 8.000 con un'esecuzione; prompt dei componenti ≈ 4.400, pacchetti ≤ 2.000 ciascuno |
| Uscita `select` | 800 token | |
| Uscita `layout` | 1.500 token | sotto i 2.048 del proxy; lo spike usava ≈ 430 |
| Tempo per chiamata | 45 s | `AbortController` |
| Chiamate per run | 4 | `CallBudget` |
| Esecuzioni per run | 4 | `MAX_RUNS` |
| Categorie | 40 | `CATEGORY_LIST_LIMIT` |
| Domanda | 500 caratteri | input |

- **Riduzione oltre il tetto** (FR-019): per `select` le categorie scendono a 20 e poi a 10; per `layout` le selezioni top-K di ogni pacchetto scendono a 5 e poi a 3. Se non basta, nessun invio: predefinita o riserva, con la nota `input-too-large`. La stima è prudente rispetto ai token veri, che vengono comunque registrati.
- Tutti i valori in `src/compose/config.ts`.

## R11. Correzione, errori dell'LLM e registrazione

- **Correzione** (FR-018): la seconda chiamata ripete i messaggi della prima, aggiunge la risposta sbagliata come messaggio dell'assistente e un messaggio con gli errori (al massimo 20, ciascuno al massimo 300 caratteri, in inglese, con ciò che è ammesso).
- **Errori dell'LLM** (FR-021): rete, stato HTTP non 2xx, tempo scaduto, risposta senza contenuto, credito esaurito (402) diventano l'esito `error` della chiamata; nessuna eccezione esce da `compose`. Dopo un errore non si fa la correzione di quel passo (si va subito a predefinita o riserva), per non spendere su un servizio che non risponde.
- **Registrazione** (FR-022): `LlmCall = { step, attempt, model, inputTokens, outputTokens, cost, costEstimated, durationMs, outcome }`; nel log `log.info('LLM call', …)` e un totale a fine composizione. Né la domanda né i testi estratti finiscono nel log.

## R12. Prova reale (SC-005)

- **Decisione**: uno script `scripts/compose-eval.ts` esegue `compose` con il client vero sulle due fixture per 12 domande fisse (elencate nel quickstart con l'esito atteso), e stampa per ciascuna esecuzioni, origine, costo e durata. Si costruisce in questa spec ma si lancia solo con l'ok di Marco, sulla piattaforma o con una chiave OpenRouter, al più tardi nella 006.

## R13. Note per l'utente

Codici chiusi (FR-024), messaggi in inglese generati dal codice: `no-module-available`, `question-not-covered` (con le parti non coperte del compositore come `{ generated: string }`, al massimo 300 caratteri ciascuna), `category-not-found`, `selection-fallback`, `layout-fallback`, `llm-unavailable`, `input-too-large`, `module-unavailable` (con il motivo della 001).
