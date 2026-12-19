# Research: Scelta dei moduli con Haiku, in due passi

Misure fatte sul codice di `main` (1b76388) con la fixture di Milano e 40 categorie; token stimati con `estimateTokens` (caratteri / 3).

| Pezzo | Token |
|---|---|
| Chiamata di scelta di oggi (catalogo completo + categorie + domanda) | 5.082 |
| Descrizione completa del catalogo | 3.531 |
| Descrizione compatta (senza impostazioni, tabelle, aggregati, metriche) | 725 |
| Lista di 40 categorie | 915 |
| Descrizione di un modulo: leads / density / hours / explore | 701 / 823 / 908 / 1.035 |

| Schema delle impostazioni | Campi (con quelli annidati) | Tipi alternativi |
|---|---|---|
| leads | 4 | 0 |
| density | 3 | 0 |
| hours | 5 | 0 |
| explore | 18 | 0 |
| schema unico di oggi | 30 | 0 (fino a 21 nelle varianti provate) |

## R1. Due passi, non una richiesta con un'alternativa per modulo

- **Decision**: passo 1 sceglie i moduli senza impostazioni, passo 2 chiede le impostazioni di ogni esecuzione con lo schema del suo modulo.
- **Rationale**: una sola richiesta con `runs.items: anyOf[leads, density, hours, explore]` porterebbe comunque tutti i 30 campi facoltativi più 4 alternative, sopra il limite di 24. Ogni schema dei due passi sta molto sotto i limiti (passo 1: 0 facoltativi; passo 2: al più 18).
- **Alternatives considered**: schema unico ridotto (giri 11–13 della 009: rifiutato o scelte peggiori); un passo 2 unico con gli schemi dei soli moduli scelti (`explore` + `hours` = 23, `explore` + `hours` + `leads` = 27: a volte sopra il limite, comportamento irregolare); tutte le impostazioni obbligatorie con `null` (giro 11: rifiutato, e DeepSeek scrive impostazioni inutili).

## R2. Che cosa vede il passo 1

- **Decision**: catalogo compatto (id, titolo, descrizione, domande tipiche, `available` e `reason`), profilo del dataset, lista delle categorie, domanda. Schema: `runs` (al più `MAX_RUNS`) di `{ module: enum, part: string }`, `language`, `uncovered`, tutti obbligatori.
- **Rationale**: per scegliere il modulo bastano descrizione e domande tipiche; le categorie servono a dichiarare non coperta una categoria assente e a non scegliere un modulo per una categoria che non c'è. Circa 2.300 token invece di 5.082.
- **Alternatives considered**: catalogo completo anche al passo 1 (il doppio dei token, e il modello è tentato di scrivere impostazioni che lo schema non accetta); niente categorie al passo 1 (perde la regola "categoria non presente → parte non coperta" prima di spendere il passo 2).

## R3. Il testo `part`

- **Decision**: ogni esecuzione del passo 1 ha `part`, la parte della domanda che deve coprire, in parole del modello (troncata a `MAX_GENERATED_CHARS`). Il passo 2 la riceve insieme alla domanda intera e alle altre esecuzioni (modulo e `part`).
- **Rationale**: nella domanda 19 ("farmacie senza sito web, e quante farmacie per CAP") le due esecuzioni devono dividersi i filtri; senza `part` ognuna tenderebbe a prendere tutto (visto nel giro 12: `explore` con `lacks: website` invece di `leads`). Il testo resta interno, non va nel report né nel riepilogo.
- **Alternatives considered**: nessun testo, solo la domanda (rischio di filtri duplicati); un elenco chiuso di "intenzioni" (troppo rigido per le domande libere).

## R4. Che cosa vede il passo 2

- **Decision**: regole brevi (solo impostazioni del modulo, categorie copiate dalla lista, numeri della domanda espressi con un'impostazione, testo non fidato), descrizione completa del solo modulo, lista delle categorie, domanda, `part` e altre esecuzioni. Schema: l'oggetto delle impostazioni del modulo, nessuna impostazione obbligatoria, `additionalProperties: false`, non strict.
- **Rationale**: stesso contenuto che oggi il modello usa per quel modulo, meno tutto il resto. Al più circa 2.500 token (`explore` con 40 categorie).
- **Alternatives considered**: impostazioni avvolte in `{ params: {...} }` (un livello in più senza vantaggi); impostazioni obbligatorie (giro 11: peggio).

## R5. Controlli e correzioni

- **Decision**: `checkSelection` si divide in `checkChoice` (formato, `no-runs`, `too-many-runs`, modulo sconosciuto, modulo non disponibile) e `checkRunParams` (categorie riscritte con la grafia dei dati, impostazioni controllate da `catalog.check`). Il nome della seconda esecuzione dello stesso modulo lo dà il codice dopo il passo 2, come oggi. Correzione del passo 1: al più una, prima del passo 2. Correzione del passo 2: al più una per esecuzione, con gli errori di quella sola esecuzione. Se resta un errore, l'esecuzione salta con la nota `run-params-invalid` (o `category-not-found` quando la causa è una categoria, come oggi); se non resta nessuna esecuzione, report predefinito con `selection-fallback`.
- **Rationale**: un errore su un modulo non deve costare la risposta degli altri (scelta 3 della spec, approvata).
- **Alternatives considered**: correggere tutto insieme (più token, e un'esecuzione buona può peggiorare); ripiego sul report predefinito al primo errore (perde risposte buone).

## R6. Controllo dei numeri

- **Decision**: `unusedNumbers` gira sull'insieme delle impostazioni scelte, come oggi. Se mancano numeri, al più **una** tornata di correzione: va alle esecuzioni il cui `part` contiene il numero mancante; se nessun `part` lo contiene, a tutte le esecuzioni, nei limiti delle chiamate rimaste oltre la riserva. Si accetta la tornata solo se i numeri mancanti calano, come oggi; altrimenti nota `question-number-unused`.
- **Rationale**: il passo 1 sa già a quale parte appartiene un numero ("almeno 1.000 recensioni" sta nel `part` di `explore`); così la correzione costa di solito una sola chiamata.
- **Alternatives considered**: correggere sempre tutte le esecuzioni (più chiamate); correggere il passo 1 (non ha impostazioni).

## R7. Tetti

- **Decision**: `MAX_LLM_CALLS` 4 → 10; `LAYOUT_RESERVE` 2 (una impaginazione più la sua correzione); `SELECT_INPUT_CAP` resta 6.000 (passo 1 circa 2.300); nuovo `PARAMS_INPUT_CAP` 4.000 (passo 2 al più circa 2.500 più lo schema); `SELECT_MAX_OUTPUT` 800 → 400 (niente impostazioni); nuovo `PARAMS_MAX_OUTPUT` 500. Prima di ogni chiamata del passo 2 (prima richiesta, correzione, numeri) il piano controlla `budget.remaining() > LAYOUT_RESERVE`; se le prime richieste del passo 2 non ci stanno tutte, le esecuzioni rimaste girano con le impostazioni predefinite e la nota `run-params-default`.
- **Caso peggiore**: 2 (passo 1 e correzione) + 4 (passo 2) + 2 (correzioni o numeri, fermate dalla riserva) + 2 (impaginazione) = 10.
- **Se la prova degli schemi (Fase A) rifiuta lo schema di `explore`**: si propone di dividere le sue impostazioni in due richieste (filtri; raggruppamento e ordinamento) o di togliere gli intervalli annidati `rating`/`reviews` a favore di campi piatti; nessuna delle due si fa senza l'ok di Marco.

## R8. Parallelo e registrazione

- **Decision**: le richieste del passo 2 partono con `Promise.all`. `CallBudget.call` conta la chiamata prima dell'`await` (già oggi), quindi il tetto vale anche in parallelo; l'indice della chiamata si riserva all'avvio, così log e riepilogo hanno un ordine stabile. `LlmStep` aggiunge `params`; `LlmCall` aggiunge `module` per il passo 2. Il riepilogo JSON (schema v1) non elenca le chiamate, quindi non cambia; cambia solo la riga di log `LLM call` (campo aggiunto).
- **Alternatives considered**: in sequenza (più lento, vedi Complexity Tracking del piano).

## R9. Prova degli schemi (FR-006)

- **Decision**: `scripts/schema-probe.ts --confirm-paid-run` costruisce gli schemi e i messaggi veri (fixture di Milano, domanda "Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first", `part` fisso per il passo 2), crea con `apify-client` un actor privato temporaneo `gmaps-report-schema-probe` con un solo `main.js` (fetch verso `openrouter.apify.actor`, modello `PRIMARY_MODEL`, nessuna riserva, `reasoning` spento come nel client), lo esegue con 256 MB, legge il risultato dal dataset della run e cancella l'actor. Sei richieste: passo 1, i 4 passo 2, schema unico di oggi (controllo: atteso il rifiuto). Stima: circa 15.000 token di Haiku (0,002 $) più il calcolo (sotto 0,005 $).
- **Rationale**: il proxy LLM di Apify risponde solo dentro una run (memoria `real-llm-test.md`); un actor temporaneo evita di toccare l'actor del prodotto.
- **Alternatives considered**: provare direttamente con `real-runs.ts` dopo l'implementazione (si scopre un rifiuto solo a lavoro finito); una chiave OpenRouter diretta (non c'è nell'MVP).

## R10. Limiti numerici fuori dallo schema (dopo la prova reale)

- **Decision**: gli schemi delle impostazioni portano solo tipo, valori ammessi e descrizione; niente `minimum`, `maximum`, `minItems`, `maxItems`.
- **Rationale**: nella prova reale la prima richiesta di `explore` in ogni run impiegava circa 15 s; la prova dei tempi ha mostrato che sono i limiti a rallentare la compilazione (5–16 s contro 1,5 s). Il catalogo controlla ogni limite dopo la risposta, quindi nessuna garanzia si perde.
- **Alternatives considered**: soglie piatte (schema rifiutato, "Schema is too complex"); accettare i 15 s (scelta scartata da Marco).
