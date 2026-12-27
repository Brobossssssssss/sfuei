/* sfuei · pagina di presentazione. Due cose sole: l'invito a installare e «falla girare». Niente altro, nessun tracciamento. */
(() => {
  const $ = id => document.getElementById(id);
  const ua = navigator.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const dentroApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|; wv\)/.test(ua);
  const mappa = new URL('../', location.href).href;

  /* quale foglietto è il tuo */
  const mio = document.querySelector('.modo[data-per="' + (ios ? 'ios' : android ? 'android' : '') + '"]');
  if (mio) { mio.classList.add('tuo'); mio.parentNode.prepend(mio); }
  if (dentroApp) $('dentroApp').hidden = false;

  /* Android e Chrome su PC: il browser dà il suo invito dopo un po', lo teniamo da parte per il pulsante */
  let invito = null;
  addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); invito = ev; $('instBox').hidden = false; });
  addEventListener('appinstalled', () => { invito = null; $('instBox').hidden = true; $('instOk').hidden = false; });
  $('instBtn').addEventListener('click', async () => {
    if (!invito) return;
    const ev = invito; invito = null; $('instBox').hidden = true;
    try { await ev.prompt(); await ev.userChoice; } catch (e) { console.warn(e); }
  });

  /* falla girare: la condivisione del telefono, oppure il link copiato */
  const TESTO = 'Mandi! Guarda sfuei, la nostra mappa del Friuli: concerti, sagre e posti da vedere, giorno per giorno. Puoi attaccarci anche le tue cose.';
  const dice = t => { $('giraOk').textContent = t; };
  const copia = async () => {
    try { await navigator.clipboard.writeText(mappa); dice('Link copiato. Incollalo dove vuoi.'); }
    catch (e) { dice('Il link è ' + mappa.replace(/^https?:\/\//, '')); }
  };
  $('gira').addEventListener('click', () => {
    if (navigator.share) navigator.share({ title: 'sfuei · la nostra mappa', text: TESTO, url: mappa }).catch(e => { if (e && e.name !== 'AbortError') copia(); });
    else copia();
  });
})();
