# Aggiornamento degli eventi

Ogni mattina alle 6:07 il workflow `.github/workflows/aggiorna-eventi.yml` lancia `aggiorna.mjs`, che rilegge i calendari pubblici delle fonti e riscrive `eventi.json` nella radice del sito. Non usa AI né chiavi segrete: costo zero, sempre uguale.

## Cosa entra e cosa no

Entra solo quello che il programma può verificare da solo:

- l'orario viene dal calendario della fonte (se manca la fine, la stima e mette `f: "o"`, come in `data.js`);
- la sala deve essere in `luoghi.json`, dove indirizzo e posizione sono stati controllati a mano;
- il prezzo c'è solo se la fonte lo scrive;
- la fascia d'età (`eta`: `"3+"` = dai 3 anni, `"1-3"` = da 1 a 3 anni) c'è solo se la fonte la scrive nel testo o nella categoria;
- gli eventi già raccolti a mano in `data.js` (stessa sala alla stessa ora, o stesso indirizzo web) non vengono ripetuti;
- gli eventi finiti spariscono al giro dopo.

Tutto il resto (sala nuova, evento senza orario, evento di più giorni) finisce in `da-controllare.json` con il motivo. `stato.json` dice quanti eventi sono stati letti e tenuti per ogni fonte e se una fonte non ha risposto.

Se una fonte non risponde, restano i suoi eventi del giorno prima. Se manca per tre giorni di fila, o se non risponde nessuna, il workflow diventa rosso e GitHub avvisa per posta.

## File

| File | Cosa contiene |
| --- | --- |
| `aggiorna.mjs` | il programma (Node 20 o più recente, nessuna dipendenza) |
| `fonti.json` | le fonti, quanti giorni guardare avanti, come tradurre le loro categorie in quelle dell'app |
| `luoghi.json` | le sale: nome, indirizzo, posizione `[lon, lat]` e i nomi con cui le fonti le chiamano |
| `stato.json`, `da-controllare.json` | scritti dal programma a ogni giro |
| `prova/` | risposte finte per provare il programma senza rete: non entrano mai nel sito |

Gli id sono fissi (`a-<fonte>-<numero della fonte>`): "ci vado" e i messaggi in bacheca restano attaccati all'evento giusto.

## Aggiungere una sala

1. Aprire `da-controllare.json` e cercare il motivo "sala non ancora in luoghi.json".
2. Verificare indirizzo e posizione della sala (sito della sala, OpenStreetMap).
3. Aggiungere una voce in `luoghi.json`, con in `nomi` il nome esatto usato dalla fonte.

## ERT FVG

Il circuito ERT ha un elenco suo (`/wp-json/ertbot/v1/events`): per ogni serata dà paese e indirizzo del teatro abituale, senza prezzi. Una serata entra solo se paese e via sono in `luoghi.json` (in `nomi`: `ERT <paese> <via>`). I paesi con più di una sala (Codroipo, San Vito al Tagliamento, Povoletto e Reana) e la rassegna Piccolipalchi restano in `da-controllare.json`: lì la sala può non essere quella abituale, e per i bambini servono età e prezzo, che si raccolgono a mano.

## Aggiungere una fonte

Funziona con i siti WordPress che usano The Events Calendar: l'indirizzo finisce con `/wp-json/tribe/events/v1/events`. Si aggiunge una voce in `fonti.json`. Se la fonte ha una sola sala si mette `luogo_fisso`. Con `"estratto": true` la descrizione riprende le prime righe del testo della fonte: farlo solo dopo aver avuto il permesso; senza, la descrizione è una riga neutra con il rimando al sito.

## Provare senza rete

```
node aggiorna/aggiorna.mjs --da aggiorna/prova --esci /tmp/prova --adesso 2026-12-23T05:07:00Z
```

## Sagre e feste del territorio (dal 22 dicembre 2026)

- **sagrefvg.it** (`"modo": "sagra"` in fonti.json): stesso calendario degli altri siti. Una sagra dura più giorni e la fonte mette orari di comodo, quindi diventa una riga sola per tutta la durata, con `f: "t"` (niente orario, niente "in corso"), `sagra: true` e genere "Sagra". Il punto sulla mappa è quello della fonte; se manca, la sagra finisce in da-controllare.json finché la sua sala non è in luoghi.json.
- **turismofvg.it** (`"tipo": "raccolta"`): il sito non risponde ai server (né GitHub né altri), solo a un browser di casa. Si legge a mano circa una volta a settimana e si riscrive `raccolte/turismofvg.txt`, una riga per evento (il formato è spiegato in testa al file e in aggiorna.mjs). Il programma del mattino non fa rete per questa fonte: toglie soltanto ciò che è finito. In stato.json `raccolta_del` dice quando è stato letto l'ultima volta.


## Tutto il territorio (dal 23 dicembre 2026)

Scelta di Roberto del 23/12: leggere **tutte le categorie** di turismofvg.it e collegare il sito delle **Pro Loco regionali**.

- **turismofvg.it** non risponde ai server: una volta alla settimana si legge a mano dal browser (elenco `/events20?hidehighlights=true&start=…&end=…&page=N`, poi ogni scheda) e si riscrive `raccolte/turismofvg.txt`, una riga per scheda con i campi separati da tabulazione. Nel file restano solo le schede con data e punto sulla mappa; l'organizzatore si scrive solo se è un ente o un'associazione, mai una persona privata.
- **prolocoregionefvg.it** (senza www) si legge da solo a ogni giro: elenco a pagine e una scheda per evento. Le schede lette restano in `raccolte/proloco-cache.json` e si rileggono ogni 3-5 giorni.
- Le due fonti passano dalla stessa funzione `evento()`: entra solo chi ha un punto sulla mappa in regione, un solo comune, un luogo preciso (non "centro città", "vari luoghi") e dura al massimo 45 giorni. I motivi degli scarti sono contati in `stato.json` alla voce `scartati`.
- Genere e categoria vengono dal titolo (tabella `GENERI`) e poi dalla categoria della fonte (`PER_CATEGORIA`); chi non rientra in niente è un "Appuntamento".
- Lo stesso evento arriva spesso da più fonti: `doppione()` lo riconosce da pagina, da ora e posto, o da titolo, giorni e vicinanza. Vince l'evento a mano, poi la fonte che viene prima in `fonti.json`.
