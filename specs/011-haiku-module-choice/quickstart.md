# Quickstart: Scelta dei moduli con Haiku, in due passi

## 1. Prova degli schemi (Fase A, a pagamento, solo con l'ok di Marco)

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/schema-probe.ts --confirm-paid-run
```

Atteso: passo 1 e i 4 schemi del passo 2 accettati da Haiku (stato 200, JSON valido); lo schema unico di oggi rifiutato (controllo). L'actor temporaneo è cancellato alla fine. Esito in `docs/run-reali-011.md`. Se uno schema nuovo è rifiutato: fermarsi e proporre la riduzione (research R7).

## 2. Test con LLM simulato

```bash
npm run check
```

Da verificare in particolare:
- `test/compose/schema.test.ts`: limiti del fornitore per ogni schema.
- `test/compose/select.test.ts`: domanda a un modulo (2 chiamate), a due moduli (3 chiamate), stesso modulo due volte (`explore2`), errore al passo 1, errore su una sola esecuzione, esecuzione saltata con nota, nessuna esecuzione valida, riserva per l'impaginazione, numeri non usati con correzione mirata, tetti di token su entrambe le fixture con 40 categorie.
- `test/compose/compose.test.ts`: le 20 domande di prova con risposte simulate dei due passi.
- test di pagina: le note `run-params-invalid` e `run-params-default` in italiano e in inglese.

## 3. Prova reale (Fase C, a pagamento, solo con l'ok di Marco)

```bash
NODE_USE_ENV_PROXY=1 npx tsx scripts/real-runs.ts --confirm-paid-run
```

Atteso (spec SC-001–SC-005): almeno il 95% delle chiamate `select` e `params` risposte da Haiku; almeno 17 scelte attese su 20; composizione sotto 0,05 $ per report; tempo medio della composizione al più +5 s rispetto all'ultimo giro completo; nessun filtro o numero perso. Esito aggiunto a `docs/run-reali-011.md`.
