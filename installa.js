/* sfuei: installare l'app sul telefono (icona sulla schermata Home, apertura a tutto schermo).
   Registra il service worker, che serve solo a dare una pagina quando manca la rete, e tiene da parte l'invito
   del browser così l'app può proporlo quando vuole. È del sito: nel prototipo non c'è, app.js lo usa solo se lo trova.

   Nomi concordati con la grafica il 27/12/2026:
   SFInstall.can()     true se il browser ha dato il suo invito e lo teniamo da parte: ask() può aprirlo;
   SFInstall.ask()     Promise: apre la richiesta del browser, true se la persona accetta. Va chiamato dentro un tocco;
   SFInstall.ios       true su iPhone e iPad: si installa solo a mano, Condividi e poi «Aggiungi alla schermata Home»;
   SFInstall.done()    true se l'app è già installata o la si sta usando dall'icona: niente invito;
   evento 'sf-install' sulla finestra a ogni cambio (detail = lo stato qui sotto). Su Android can() parte false e
                       diventa true dopo un po': Chrome aspetta un tocco e una trentina di secondi sulla pagina.

   In più, per scegliere le parole quando can() è false e non è iPhone:
   SFInstall.state()   'installed' l'app è già installata, o la si sta usando dall'icona: niente invito;
                       'ready'     il browser è pronto a installarla: prompt() apre la sua finestra;
                       'ios'       iPhone o iPad: si installa a mano, Condividi e poi «Aggiungi alla schermata Home»;
                       'inapp'     pagina aperta dentro un'altra app (Instagram, Facebook…): da lì non si installa,
                                   va aperta nel browser del telefono;
                       'manual'    il browser non offre l'invito (o non ancora): si fa dal suo menu,
                                   «Installa app» oppure «Aggiungi a schermata Home».
   SFInstall.prompt()  Promise: 'accepted', 'dismissed', oppure 'unavailable' se lo stato non è 'ready'.
                       Va chiamato dentro un tocco della persona.
   SFInstall.on(f)     f(stato) a ogni cambio, come l'evento.
   SFInstall.android   true o false. */
window.SFInstall = (() => {
  const ua = navigator.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|; wv\)/.test(ua);
  const mode = q => { try { return matchMedia('(display-mode: ' + q + ')').matches; } catch { return false; } };
  const standalone = () => mode('standalone') || mode('fullscreen') || mode('minimal-ui') || navigator.standalone === true;
  let ask = null, done = false; const subs = [];
  const state = () => standalone() || done ? 'installed' : ask ? 'ready' : inApp ? 'inapp' : ios ? 'ios' : 'manual';
  const tell = () => { const s = state(); subs.forEach(f => { try { f(s); } catch (e) { console.warn(e); } });
    try { dispatchEvent(new CustomEvent('sf-install', { detail: s })); } catch (e) { console.warn(e); } };
  addEventListener('beforeinstallprompt', ev => { ask = ev; tell(); });
  addEventListener('appinstalled', () => { ask = null; done = true; tell(); });
  try { matchMedia('(display-mode: standalone)').addEventListener('change', tell); } catch {}
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(e => console.warn(e)); });
  const api = { state, ios, android, on(f) { subs.push(f); },
    can: () => state() === 'ready', done: () => state() === 'installed', ask: () => api.prompt().then(r => r === 'accepted'),
    async prompt() { if (!ask) return 'unavailable'; const e = ask; ask = null;
      try { await e.prompt(); const r = await e.userChoice; tell(); return r && r.outcome === 'accepted' ? 'accepted' : 'dismissed'; }
      catch (err) { console.warn(err); tell(); return 'dismissed'; } } };
  return api;
})();
