# Prove dal vero

Script Playwright che aprono il sito pubblicato come farebbero due telefoni e provano la bacheca condivisa su Supabase vero. Creano dati con la scritta "prova" e li tolgono alla fine.

```
node strumenti/prove/bacheca-due-persone.js   # collegamento: soprannome, ci vado, messaggi, pin, note, voti, permessi
node strumenti/prove/scheda-evento.js         # dalle schermate: soprannome, "Ci vado", messaggio in bacheca
node strumenti/prove/attacca.js               # dalle schermate: attacca un pin e una nota
node strumenti/prove/link-diretti.js          # link #id di eventi a mano e del mattino
node strumenti/prove/attacca-modulo.js        # modulo Attacca con e senza "Altro, se vuoi"
node strumenti/prove/voti-segnala-foto.js     # voto a un posto, Segnala, foto sul pin
node strumenti/prove/giro-utente-nuovo.js     # da utente senza soprannome: attacca, il pin resta (chiusa la scheda, dopo l'aggiornamento, ricaricando), secondo telefono, Ci vado, messaggio, nota. PC=1 per lo schermo grande
node strumenti/prove/mucchi.js                # da telefono tocca il mucchio più grande finché si apre l'elenco «N eventi qui»
node strumenti/prove/accesso-google.js        # cloud.js e Google senza passare da Google: ritorno simulato con gettoni di ospiti, esiti di landed, secondo giro, annullato, logout
node strumenti/prove/google-a-schermo.js      # v41 a schermo col cloud.js vero: «Entra con Google» in Profilo e modulo, ritorno con la bozza, Profilo da dentro (utente finto: il server rifiuta le foto, si prova il ripiego), Esci, invito a installare; PC=1
node strumenti/prove/link-pin-persona.js      # il link #uuid di un pin di persona apre la sua scheda da un altro telefono
node strumenti/prove/rete-che-inciampa.js     # elenco delle tessere e tessere che cadono, eventi.json che non arriva: la cartina deve comparire lo stesso (live.js insiste)
node strumenti/prove/installabile.js          # app installabile: manifest secondo Chrome, service worker, pagina «Sei senza rete», SFInstall su Android, iPhone e dentro Instagram
```

Sono scritti per il container di lavoro: Chrome in /usr/bin/google-chrome, proxy da HTTPS_PROXY, icone Tabler servite da una copia locale in /tmp/t/tabler (da `npm pack @tabler/icons-webfont@3.19.0`). Altrove vanno adattate le prime righe.

Le prove con SITO=http://localhost:8765/ girano sulla copia locale (`npx http-server -p 8765 -c-1 .` dalla radice del repo) ma scrivono sul Supabase vero.
I profili di prova (soprannomi prova_…) dall'app non si possono cancellare: restano nella tabella profiles, li toglie solo chi gestisce il progetto.
