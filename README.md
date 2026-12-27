# sfuei · la nostra mappa

Web app per eventi, posti e storie del Friuli Venezia Giulia: una mappa dove gli eventi sono attaccati dove succedono e dove chiunque può attaccare il suo.

Online: https://brobossssssssss.github.io/sfuei/

## Com'è fatta

Pagina statica, senza build. La radice del repo è il sito, pubblicato con GitHub Pages.

| Cosa | Dove | Chi lo scrive |
| --- | --- | --- |
| App (grafica e funzioni) | `index.html`, `app.js`, `style.css`, `art.js`, `edge.js`, `poi.js`, `font/`, `icon/`, `img/`, `lib/` | arrivano dalla cartella del prototipo con `strumenti/porta.py`: non modificarli qui |
| Eventi raccolti a mano | `data.js` | come sopra |
| Eventi aggiornati ogni mattina | `eventi.json`, `aggiorna/`, `.github/workflows/` | workflow GitHub Actions, senza AI |
| Bacheca condivisa (pin, "ci vado", messaggi, note, voti) | `cloud.js`, `config.js`, `supabase/schema.sql` | questo repo |
| App installabile sul telefono (icona, schermo intero, pagina «Sei senza rete») | `site.webmanifest`, `installa.js`, `sw.js`, `offline.html`, `pwa/` | questo repo; le schermate si rifanno con `strumenti/schermate-pwa.js` |
| Mappa: tessere illustrate in file singoli | `live.js`, `map/t/`, `map/f/` | `strumenti/tessere.py` le spacchetta dai pacchetti del prototipo (lo chiama `porta.py`) |

## Aggiornare l'app

```
python3 strumenti/porta.py /percorso/del/prototipo
git add -A && git commit -m "App: versione …" && git push
```

`porta.py` copia i file dell'app, spacchetta la mappa e rigenera `index.html` aggiungendo titolo, anteprima dei link, icona per il telefono e gli script `config.js`, `cloud.js`, `live.js`.

## Database

Il progetto Supabase si prepara una volta sola: incollare `supabase/schema.sql` nell'SQL Editor e premere Run (si può rieseguire senza perdere dati), poi accendere "Allow anonymous sign-ins" in Authentication. La chiave in `config.js` è quella pubblica ("publishable"): le regole in `schema.sql` decidono chi può fare cosa.

## Licenze

Mappa: dati © OpenStreetMap, schema OpenMapTiles, tessere di partenza da OpenFreeMap, ridisegnate per sfuei. Icone Lucide e Tabler. Foto da Wikimedia Commons, con credito nella scheda di ogni posto. Dettagli in `licenze.txt`.
