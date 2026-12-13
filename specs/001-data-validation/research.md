# Ricerca – 001 Validazione e normalizzazione

## R1. Formati degli orari nei dati reali

- **Decisione**: il parser riconosce intervalli `H[:MM] to H[:MM]` e `H[:MM]–H[:MM]` (trattino normale `-`, en dash `–`, em dash `—`), più intervalli separati da virgola; stati speciali "Chiuso"/"Closed" e "Aperto 24 ore su 24"/"Open 24 hours"; in inglese anche orari con `AM`/`PM` (es. `11 AM to 9:30 PM`).
- **Motivazione**: la fixture di Milano ha 106 stringhe distinte che si riducono a **21 forme**, tutte combinazioni di 1–2 intervalli `N[:N] to N[:N]` più "Chiuso" e "Aperto 24 ore su 24". Gli orari alternativi (`additionalOpeningHours`) usano il trattino tipografico (`12–14`). La documentazione dello scraper mostra per l'inglese il formato `11 AM to 9:30 PM` e `Closed`.
- **Alternative considerate**: una libreria esterna di parsing degli orari (es. formato `opening_hours` di OpenStreetMap). Scartata: il formato è diverso, e una grammatica piccola scritta da noi è più semplice da testare sui casi reali.
- **Rischio residuo**: non abbiamo ancora una fixture reale in inglese. Il formato AM/PM è preso dalla documentazione; serve una run di prova con lingua inglese (task del piano) per confermarlo prima della spec 002.

## R2. Rappresentazione del tempo

- **Decisione**: minuti dalla mezzanotte, da 0 a 1440 (1440 = fine giornata). Un intervallo è `{ start, end }` con `start < end`.
- **Motivazione**: confronti e sovrapposizioni diventano aritmetica intera; nessun fuso orario da gestire (gli orari sono locali).
- **Regole**: `00` come fine ⇒ 1440; inizio uguale alla fine ⇒ aperto tutto il giorno; fine minore dell'inizio ⇒ intervallo che supera la mezzanotte, diviso fra il giorno (`start–1440`) e il giorno successivo (`0–end`); domenica passa a lunedì.

## R3. Giorni della settimana

- **Decisione**: tabella di nomi italiani (con e senza accento: `lunedì`/`lunedi`) e inglesi (`Monday`…), confronto senza maiuscole; indice interno 0 = lunedì … 6 = domenica.
- **Motivazione**: nella fixture i giorni sono `lunedì`…`domenica`, nell'ordine domenica → sabato; l'ordine di arrivo non è affidabile, quindi si usa il nome.

## R4. Rilevamento della lingua

- **Decisione**: si usa il campo `language` della riga (`it`, `en`); se manca, si deduce dai nomi dei giorni degli orari. Lingua del dataset = lingua prevalente nel campione.
- **Motivazione**: nella fixture `language` è presente in tutte le 100 righe.

## R5. Validità di una riga e campi dello scraper

- **Decisione**: riga valida se ha `placeId` (stringa non vuota), `title` (stringa non vuota), `categoryName` (stringa), `location.lat` e `location.lng` numerici nei limiti, `permanentlyClosed` e `temporarilyClosed` booleani. Gli altri campi sono facoltativi e validati con tipi permissivi (es. `totalScore` numero intero o decimale, `website` assente o stringa).
- **Motivazione**: nella fixture questi campi sono presenti nel 100% delle righe; sono il minimo per qualunque modulo. `placeId` è unico per riga (100 su 100), quindi adatto alla deduplicazione.
- **Fatti osservati utili ai test**: `website` manca del tutto (chiave assente) nel 10% delle righe; `additionalInfo` manca nel 2%; `totalScore` è intero in 7 righe; `claimThisBusiness` è vero in 2 righe; nessuna attività chiusa; `reviewsDistribution` ha sempre le 5 chiavi `oneStar`…`fiveStar`.

## R6. Schema e validazione

- **Decisione**: Zod 4 per lo schema delle righe grezze, con `safeParse` riga per riga; i tipi TypeScript derivano dagli schemi.
- **Motivazione**: già dipendenza del progetto (costituzione, vincoli tecnici); errori strutturati utili per il riepilogo.
- **Alternative**: validazione manuale (più codice, meno uniforme); JSON Schema con Ajv (dipendenza in più).

## R7. Testi provenienti dal dataset

- **Decisione**: i testi (nomi, categorie, informazioni aggiuntive, testo degli orari non interpretati) vengono copiati come stringhe senza alcuna trasformazione o interpretazione; l'escape avviene al momento del rendering (spec 005).
- **Motivazione**: principio III. In questa fase non si genera HTML né si chiama l'LLM.

## R8. Dataset di prova aggiuntivi (requisito T6)

- **Decisione**: oltre alla fixture di Milano, fixture sintetiche piccole e scritte a mano: dataset in inglese (orari AM/PM), dataset non Google Maps (post di un social), righe malformate, attività chiuse, duplicati, orari oltre la mezzanotte.
- **Motivazione**: casi rari o assenti nei dati reali; fixture piccole rendono i test leggibili.
