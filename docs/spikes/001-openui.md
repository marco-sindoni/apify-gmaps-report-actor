# Spike 001 – OpenUI per il report autosufficiente

Data: 2026-12-13 · Codice: `spike/openui/` · Esito: **positivo, OpenUI è adatto**

## Domanda

OpenUI può produrre il report come **un solo file HTML autosufficiente** (nessun server, nessuna risorsa da CDN), rispettando i principi della costituzione: dati calcolati nel codice e passati per riferimento, validazione lato server, nessuna esecuzione di contenuti estratti?

## Cosa è stato costruito

1. Dati calcolati in Node dalla fixture reale (100 attività a Milano): KPI, lead con punteggio, attività per categoria, coordinate.
2. Una risposta OpenUI Lang scritta a mano, come la produrrebbe l'LLM (`src/mock-response.openui`, 16 istruzioni, ~430 token).
3. Un componente personalizzato `ClusterMap` aggiunto alla libreria standard.
4. Un bundle esbuild (React + renderer + libreria + CSS) inserito inline in un unico HTML, con dati e UI incorporati come JSON.
5. Verifica in Chrome headless: rendering, richieste di rete, errori, sicurezza.

## Risultati

| Verifica | Esito |
|---|---|
| Report HTML in un solo file | Sì: 3,7 MB (974 KB compresso con gzip) |
| Richieste di rete all'apertura | **Nessuna** (con Content-Security-Policy che vieta tutto tranne inline e `data:`) |
| Dati per riferimento (A1.4) | Sì, nativo: `leads = Query("get_report_data", {key: "leads"})`, poi `leads.rows.title` nelle colonne. La pagina risponde con un `toolProvider` dai dati incorporati |
| Numeri nei testi dai dati (A1.5) | Sì, nativo: `TextContent("" + kpi.avgRating)`. L'LLM non scrive mai il numero |
| Componenti personalizzati | Sì: `library.extend({ components: { add: [{ component, slots: ['Card.children'] }] } })` |
| Validazione lato server (A8) | Sì: `createParser(library.toJSONSchema(), library.root)` in Node restituisce errori strutturati (`unknown-component`, `missing-required`, `type-mismatch`) |
| Escape dei dati estratti (O6) | Sì: un titolo con `<img onerror>` e `</script>` viene mostrato come testo, nessun elemento iniettato, nessuno script eseguito |
| Prompt di sistema | 9.800 token con la libreria completa (83 componenti), **4.700 con una libreria ridotta** a 17 componenti (`extend({ components: { remove } })`) |
| Tabelle | Paginazione automatica a 10 righe |

## Problemi trovati

1. **Peso del bundle.** Importare la libreria standard porta con sé tutti gli 83 componenti e le librerie dei grafici: 3,3 MB di JavaScript. Accettabile per l'MVP, da ridurre in seguito costruendo la libreria solo con i componenti usati.
2. **Chiavi di dati inesistenti.** Il parser non sa quali chiavi esistono nei dati: `Query(..., {key: "leadz"})` passa la validazione. Serve un controllo nostro sulle chiavi richieste dalle `Query`.
3. **Formato dei numeri.** I decimali escono come `4.1`, non `4,1`. Serve formattazione localizzata, probabilmente con funzioni di libreria (`defineFunction`) o valori già formattati nei dati.
4. **Grafico a barre orizzontali.** Con molte categorie scorre dentro un riquadro di altezza fissa: va limitato il numero di barre o regolata l'altezza.
5. **Stile delle card.** Con il CSS di default le card sono poco distinguibili dallo sfondo: serve un tema.

## Decisioni per le specifiche

- **Si adotta OpenUI** (`@openuidev/react-lang` + `@openuidev/react-ui`, bundle costruito da noi con esbuild, non il bundle precompilato, che non permette componenti personalizzati).
- **Protocollo dati:** un solo strumento `get_report_data(key)` che serve i risultati dei moduli incorporati nella pagina. È anche il meccanismo per i dati per riferimento.
- **Validazione in due passi:** parser OpenUI per la sintassi, più controllo nostro sulle chiavi delle `Query` rispetto ai risultati dei moduli disponibili.
- **Libreria ridotta** per contenere il prompt (≈4.700 token).
- I punti 1, 3, 4 e 5 diventano requisiti della specifica sul rendering (005).
