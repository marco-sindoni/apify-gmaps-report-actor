# Run reali della spec 011 (scelta dei moduli con Haiku)

## Prova degli schemi (Fase A, FR-006), 2026-12-19

`scripts/schema-probe.ts --confirm-paid-run`, actor temporaneo `gmaps-report-schema-probe` (cancellato a fine prova), run `edS2vboYWKzk7HJ9w`. Solo modello principale (`anthropic/claude-haiku-5.5`), nessuna riserva. Fixture di Milano, 40 categorie, domanda "Restaurants with at least 1,000 reviews and a rating below 4.5, most reviewed first".

| Richiesta | Esito | Token in/out | Costo LLM | Tempo | Risposta |
|---|---|---|---|---|---|
| Passo 1 (scelta dei moduli) | ✅ accettato | 2.569 / — | 0,00029 $ | 3,9 s | `explore`, parte = domanda intera, `en`, nessuna parte non coperta |
| Passo 2 `leads` | ✅ accettato | 2.549 / — | 0,00043 $ | 1,7 s | categorie dei ristoranti (risposta valida per lo schema) |
| Passo 2 `density` | ✅ accettato | 2.519 / — | 0,00031 $ | 1,2 s | categorie dei ristoranti, `topK` 25 |
| Passo 2 `hours` | ✅ accettato | 2.741 / — | 0,00030 $ | 0,9 s | categorie dei ristoranti, `topK` 5 |
| Passo 2 `explore` | ✅ accettato | 3.591 / 375 | 0,00055 $ | 16,5 s | `rating.below` 4,5, `reviews.atLeast` 1.000, `groupBy` none, `sortBy` reviews desc: **filtri giusti** |
| Controllo: schema unico di oggi | ❌ rifiutato (atteso) | — | — | 0,6 s | "Schemas contains too many optional parameters (25) … (limit: 24)" |

Costo: LLM circa 0,0019 $, calcolo della run 0,0005 $.

Osservazioni per l'implementazione:
- I limiti dichiarati valgono per richiesta: con lo schema del solo modulo anche `explore` (18 campi) passa.
- Il passo 2 di `explore` ha impiegato 16,5 s: probabilmente la prima compilazione della grammatica dello schema dal fornitore. Da misurare nella prova reale (SC-004); il tetto di 45 s per chiamata basta.
- Per "Restaurants" Haiku elenca tutte le categorie di ristoranti invece della sola "Ristorante": è un filtro corretto (più ampio). Il prompt del passo 2 può dire di preferire la categoria generica quando la domanda è generica; da valutare sulle 20 domande.
- I token veri del passo 2 di `explore` (3.591 con lo schema) superano la stima di `estimateTokens` senza schema (circa 2.500): `PARAMS_INPUT_CAP` si controlla sulla stima dei messaggi, come gli altri tetti, e 4.000 resta sopra.
