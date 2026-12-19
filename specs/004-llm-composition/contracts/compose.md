> **Spec 011**: la scelta dei moduli (`select`) ora avviene in due passi (`select` e `params`), con al massimo 10 chiamate per `compose` e 2 riservate all'impaginazione. Il contratto aggiornato della scelta è in `specs/011-haiku-module-choice/contracts/select.md`; le garanzie sotto sul passo `select` valgono per entrambi i passi, con i tetti della 011.

# Contratto – `compose`

Interfaccia pubblica di `src/compose/index.ts`, usata da `main.ts` e poi dalle spec 005 (renderer: `layout`, `store`, `language`, `notes`) e 006 (output: `notes`, `usage`, `origin`).

```ts
export interface ComposeInput {
    question?: string;
    places: readonly Place[];
    quality: QualityReport;
    catalog?: Catalog;   // default: createCatalog()
    llm: LlmClient;
}

/** Never throws for LLM or validation problems: they end in a default selection or the fallback layout. */
export function compose(input: ComposeInput): Promise<Composition>;

export interface LlmClient {
    complete(request: LlmRequest): Promise<LlmResult>;
}
export interface LlmRequest {
    step: 'select' | 'layout';
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
    maxOutputTokens: number;
    jsonSchema?: object;          // structured output for `select`
    timeoutMs: number;
}
export type LlmResult =
    | { ok: true; content: string; model: string; inputTokens: number; outputTokens: number; cost?: number }
    | { ok: false; errorKind: 'network' | 'http' | 'timeout' | 'empty' | 'credit'; message: string };

/** Apify OpenRouter proxy with APIFY_TOKEN; OPENROUTER_API_KEY switches to openrouter.ai for local development. */
export function createOpenRouterClient(env?: NodeJS.ProcessEnv): LlmClient;

/** Pure checks, exported for tests and for spec 005. */
export function validateLayout(program: string, store: ResultStore): LayoutValidation;
export function buildFallbackLayout(runs: Composition['runs'], store: ResultStore, catalog: Catalog): string;
export function buildCategoryList(places: readonly Place[], limit?: number): CategoryList;
```

Garanzie:

1. **Nessuna eccezione per l'LLM**: errori di rete, HTTP, tempo, credito e risposte non valide finiscono nella `Composition` (`origin`, `notes`, `usage`). Le eccezioni restano ai bug.
2. **Al massimo quattro chiamate** a `llm.complete` per `compose`, due per passo; nessuna chiamata senza domanda per `select`, nessuna se nessun modulo è eseguibile.
3. **Ingressi limitati**: ogni `LlmRequest` inviata ha `estimateTokens(messages)` sotto il tetto del passo (5.000 `select`, 16.000 `layout`); nessuna contiene righe del dataset; ogni testo estratto vi compare solo come valore di una chiave `untrusted` (R5).
4. **Impaginazione sempre valida**: `composition.layout.program`, quando presente, supera `validateLayout` sullo store della composizione; ogni `Query` usa una chiave esistente e ogni segnaposto una chiave numerica esistente.
5. **Riserva valida per costruzione**: `buildFallbackLayout` supera `validateLayout` per ogni insieme di esecuzioni, anche con risultati vuoti.
6. **Determinismo senza LLM**: con le stesse risposte del client, `compose` produce una `Composition` profondamente uguale (esclusi i `durationMs`).
7. **Niente addebiti né salvataggi**: nessuna chiamata ad Apify oltre al proxy dell'LLM.

## Esempio di scelta (`select`)

```json
{ "runs": [{ "module": "leads", "params": { "categories": ["Farmacia"], "gaps": ["noWebsite"] } }],
  "language": "it", "uncovered": [] }
```

## Esempio di impaginazione (`layout`)

```
root = Stack([header, kpis, table])
header = CardHeader("Farmacie senza sito web", "Chi contattare per primo")
m = Query("get_report_data", {key: "leads.metrics"}, {})
kpis = Stack([k1, k2], "row", "m")
k1 = Card([TextContent("Farmacie senza sito", "small"), TextContent("{{leads.metrics.leadCount}}", "large-heavy")])
k2 = Card([TextContent("Attività analizzate", "small"), TextContent("{{leads.metrics.placesAnalyzed}}", "large-heavy")])
leads = Query("get_report_data", {key: "leads.all"}, [])
table = Card([CardHeader("Lead in ordine di priorità"), Table([Col("Attività", leads.name), Col("Punteggio", leads.score, "number"), Col("Recensioni", leads.reviews, "number")])])
```

`m` non è usato nei testi: i numeri passano dai segnaposto. Il programma è valido se `leads.metrics.leadCount` e `leads.metrics.placesAnalyzed` sono numeri nello store e `leads.all` esiste.
