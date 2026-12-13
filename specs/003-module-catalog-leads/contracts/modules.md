# Contratto – `modules`

Interfaccia pubblica di `src/modules/index.ts`, usata dalla pipeline (`main.ts`) e poi dalle spec 004 (compositore), 005 (renderer) e 006 (output).

```ts
export function createCatalog(definitions?: readonly ModuleDefinition[]): Catalog; // default: MVP modules (leads)

export interface Catalog {
    /** Compact, data-free view for the composer (FR-004, FR-005). */
    describe(quality: QualityReport): CatalogDescription;
    /** Checks a request without running it (FR-006). */
    check(request: RunRequest, quality: QualityReport, store: ResultStore): RunRefusal | undefined;
    /** Checks, runs, validates the result against the module schema and adds it to the store (FR-007, FR-009). */
    run(request: RunRequest, places: readonly Place[], quality: QualityReport, store: ResultStore):
        { status: 'ok'; runId: string } | RunRefusal;
}

export function createResultStore(): ResultStore;

export interface ResultStore {
    has(key: string): boolean;          // FR-008, O9
    get(key: string): unknown;          // what get_report_data(key) will serve (O8)
    keys(): string[];
    composerPackage(runId: string): ComposerPackage; // selection + aggregates + metrics + notes, no tables
}

/** Runs every registered, available module with default params (FR-023). */
export function runDefaultModules(catalog: Catalog, places: readonly Place[], quality: QualityReport):
    { store: ResultStore; summary: { runId: string; module: string; metrics: Record<string, number>; notes: string[] }[] };

export function estimateTokens(value: unknown): number; // ceil(JSON length / 3), research R4
export { CATALOG_TOKEN_CAP };
```

Garanzie:

1. **Pure e sincrone**: niente rete, LLM, Apify o addebiti. Gli stessi ingressi danno uscite identiche, profondamente uguali (FR-013).
2. **Nessuna eccezione per richieste sbagliate**: modulo sconosciuto, non eseguibile, impostazioni non valide o nome di esecuzione ripetuto diventano un `RunRefusal`, con un messaggio inglese che dice cosa è ammesso. Le eccezioni restano ai bug, per esempio un risultato che non rispetta lo schema del modulo.
3. **Disponibilità dalla 001**: `module-unavailable` riporta il `reason` di `quality.modules[id]` (FR-003).
4. **Niente dati nella descrizione**: `describe` non contiene nomi, categorie o altri testi estratti, e la sua stima resta sotto `CATALOG_TOKEN_CAP` (1.500).
5. **Pacchetto per il compositore limitato**: `composerPackage` non contiene tabelle, i testi estratti sono `UntrustedText` e la stima resta sotto `COMPOSER_TOKEN_CAP` (2.000) con `topK` = 25 e 1.000 attività.
6. **Chiavi stabili**: `<runId>.<tabella>`, `<runId>.byGap`, `<runId>.byCategory`, `<runId>.metrics`, `<runId>.metrics.<nome>`.

## Esempio di descrizione (abbreviato)

```json
{
  "dataset": { "language": "en", "placeCount": 98, "coverage": { "website": 0.93, "unclaimed": 1, "...": 0 } },
  "modules": [{
    "id": "leads", "title": "Lead priorities", "available": true,
    "description": "Ranks places with weak online presence by demand (reviews) and gaps, with reasons.",
    "questions": ["Who should I contact first?", "Which businesses have no website?"],
    "params": {
      "categories": { "type": "string[]", "default": [], "description": "Only these categories (case-insensitive)" },
      "gaps": { "type": "string[]", "enum": ["noWebsite", "unclaimed", "noPhone", "noHours", "lowRating"], "default": "all" },
      "minReviews": { "type": "integer", "min": 0, "max": 100000, "default": 0 },
      "topK": { "type": "integer", "min": 1, "max": 25, "default": 10 }
    },
    "tables": [{ "key": "leads.all", "columns": ["rank", "name", "category", "score", "gaps", "contact", "..."] }],
    "aggregates": ["leads.byGap", "leads.byCategory"],
    "metrics": ["placesAnalyzed", "leadCount", "withoutWebsiteShare", "..."]
  }]
}
```
