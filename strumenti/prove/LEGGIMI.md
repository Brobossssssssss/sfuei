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
```

Sono scritti per il container di lavoro: Chrome in /usr/bin/google-chrome, proxy da HTTPS_PROXY, icone Tabler servite da una copia locale in /tmp/t/tabler (da `npm pack @tabler/icons-webfont@3.19.0`). Altrove vanno adattate le prime righe.
