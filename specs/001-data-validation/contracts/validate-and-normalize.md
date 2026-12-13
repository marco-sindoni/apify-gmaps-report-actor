# Contratto – `validateAndNormalize`

Interfaccia pubblica che le specifiche successive (002 acquisizione, 003 moduli, 006 pipeline) usano. Modulo: `src/data/index.ts`.

```ts
export function validateAndNormalize(rows: readonly unknown[], options?: ValidateOptions): ValidationResult;

export interface ValidateOptions {
    /** Max places to keep after exclusions (input `maxPlaces`). Default: no limit. */
    maxPlaces?: number;
}
```

Garanzie:

1. **Funzione pura e sincrona**: nessuna rete, nessun accesso ad Apify, nessun addebito, nessuna chiamata LLM. Stesso input ⇒ stesso output.
2. **Mai un'eccezione per dati sbagliati**: ogni problema dei dati diventa un `ValidationResult` con `status: 'rejected'` o un conteggio nel `QualityReport`. Le eccezioni sono riservate ai bug.
3. **Rifiuto prima del lavoro**: il campione (prime 50 righe) è controllato prima di normalizzare il resto (FR-001).
4. **Messaggi**: `message` è in inglese (lingua dell'interfaccia dello Store), comprensibile senza contesto, e riporta valore trovato e soglia (FR-004).
5. **Testi non toccati**: tutte le stringhe del dataset arrivano invariate nei `Place` (FR-019).

Esportati anche, per i test e per le specifiche successive:

```ts
export function parseWeekHours(entries: readonly { day: string; hours: string }[], language: Language): WeekHours;
export function parseDayHours(text: string, language: Language): DayHours | OvernightDayHours;
export const THRESHOLDS: Readonly<{ sampleSize: 50; minValidRatio: 0.8; minPlaces: 5; /* module thresholds */ }>;
```

Tipi: vedi [data-model.md](../data-model.md).
