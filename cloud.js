/* sfuei: bacheca condivisa su Supabase (REST, nessuna libreria). Senza SF_CFG l'app resta locale. */
window.SFCloud = (() => {
  const cfg = window.SF_CFG; if (!cfg) return null;
  const KEY = 'sfuei.session', OKEY = 'sfuei.oauth', enc = encodeURIComponent;
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  let ses = ls.get(KEY);
  /* cosa si sa della persona: ospite anonimo oppure entrata con Google. Nome ed email servono solo a mostrarle "chi sono". */
  const person = u => u ? { anon: !!u.is_anonymous, email: u.email || null, name: u.user_metadata?.full_name || u.user_metadata?.name || null } : {};
  const keep = (s, user) => { const u = user || s?.user;
    ses = s && s.access_token && u?.id ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), uid: u.id, ...person(u) } : null;
    ls.set(KEY, ses); return ses; };
  const call = async (path, opt = {}, token) => {
    const r = await fetch(cfg.url + path, { ...opt, headers: { apikey: cfg.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opt.headers || {}) } });
    const txt = await r.text(); let body = null; try { body = txt ? JSON.parse(txt) : null; } catch {}
    if (!r.ok) throw Object.assign(new Error(body?.message || body?.msg || body?.error_description || 'Errore ' + r.status), { status: r.status, code: body?.error_code || body?.code || null });
    return body;
  };

  /* ---------- ritorno da Google ----------
     Supabase rimanda alla pagina con i dati dopo il # (riuscito) oppure con error=… (non riuscito). Si leggono e si
     tolgono dall'indirizzo subito, prima che app.js parta: altrimenti li prenderebbe per l'id di un evento.
     Al loro posto torna il # che c'era quando la persona è partita (la scheda che stava guardando). */
  const page = location.origin + location.pathname;
  const pend = ls.get(OKEY);   // { phase: 'link' | 'sign', at, hash, keep, other }
  const hp = new URLSearchParams(location.hash.slice(1)), qp = new URLSearchParams(location.search);
  const isBack = hp.has('access_token') || hp.has('error_description') || hp.has('error_code') || qp.has('error_code') || (qp.has('error') && qp.has('error_description'));
  const out = (how, more) => ({ how, other: !!pend?.other, keep: pend?.keep ?? null, ...more });
  const signUrl = () => cfg.url + '/auth/v1/authorize?provider=google&redirect_to=' + enc(page);
  let backP = Promise.resolve(null);
  if (isBack) {
    try { history.replaceState(history.state, '', page + (pend?.hash || '')); } catch {}
    ls.set(OKEY, null);
    if (hp.has('access_token')) {
      const tok = { access_token: hp.get('access_token'), refresh_token: hp.get('refresh_token'), expires_at: +hp.get('expires_at') || 0, expires_in: +hp.get('expires_in') || 3600 }, before = ses?.uid || null;
      backP = call('/auth/v1/user', {}, tok.access_token).then(u => { keep(tok, u);
        /* linked: il profilo di prima, ora con Google. entered: si è entrati in un profilo Google (other: quello di prima è rimasto fuori) */
        return out(before && u.id === before ? 'linked' : 'entered', { other: !!pend?.other || !!(before && u.id !== before) }); })
        .catch(err => out('failed', { error: err.message }));
    } else {
      const code = hp.get('error_code') || qp.get('error_code') || '', err = hp.get('error') || qp.get('error') || '', desc = hp.get('error_description') || qp.get('error_description') || '';
      if (code === 'identity_already_exists' && pend?.phase === 'link') {
        /* quell'account Google ha già un suo profilo (un altro telefono, o si era usciti): si entra in quello */
        ls.set(OKEY, { ...pend, phase: 'sign', other: true, at: Date.now() });
        backP = Promise.resolve(out('wait', { other: true })); location.replace(signUrl());
      } else backP = Promise.resolve(out(err === 'access_denied' ? 'cancelled' : 'failed', { error: desc || code || err }));
    }
  } else if (pend) {
    /* tornati col tasto indietro, senza finire il giro su Google: vale come annullato (se è passato poco) */
    ls.set(OKEY, null);
    if (Date.now() - pend.at < 10 * 60e3) backP = Promise.resolve(out('cancelled', { other: false }));
  }
  /* se il browser rimette in piedi la pagina dalla memoria (indietro da Google) gli script non ripartono e landed è già
     risolta: l'annullamento arriva come evento 'sf-landed' sulla finestra, con lo stesso oggetto in detail */
  addEventListener('pageshow', ev => { if (!ev.persisted) return; const p = ls.get(OKEY); if (!p) return; ls.set(OKEY, null);
    try { dispatchEvent(new CustomEvent('sf-landed', { detail: { how: 'cancelled', other: false, keep: p.keep ?? null } })); } catch (e) { console.warn(e); } });

  let pending = null;
  const session = () => pending ||= (async () => {
    await backP.catch(() => {});
    if (ses && ses.expires_at - 60 > Date.now() / 1000) return ses;
    if (ses?.refresh_token) { try { return keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: ses.refresh_token }) })); } catch { keep(null); } }
    return keep(await call('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ data: {} }) }));
  })().finally(() => { pending = null; });
  const rest = async (path, opt) => call('/rest/v1/' + path, opt, (await session()).access_token);
  const read = path => call('/rest/v1/' + path, {}, ses && ses.expires_at - 60 > Date.now() / 1000 ? ses.access_token : null);
  const post = (table, row, prefer) => rest(table, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: prefer || 'return=representation' } });
  const named = () => !!ses && ses.anon === false;
  /* profiles(nick,photo): finché sul database non c'è la colonna della foto profilo si chiede solo il soprannome */
  let pf = 'nick,photo';
  const withPf = async f => { try { return await f(); } catch (err) { if (pf === 'nick' || err.status !== 400) throw err; pf = 'nick'; return f(); } };
  const api = {
    uid: () => ses?.uid || null,

    /* ---------- chi sono, entra, esci (nomi concordati con la grafica il 27/12/2026) ----------
       who()      subito, senza rete: null se questo telefono non ha ancora un'identità (va trattato come un ospite),
                  altrimenti { anon, name, email }. anon true = ospite anonimo; false = entrato con Google.
                  name ed email sono di Google e si mostrano solo alla persona stessa, mai agli altri.
       login(k)   Promise. Porta la persona su Google e poi di nuovo qui: la pagina si ricarica. Chi è ospite tiene
                  profilo e pin: gli si collega Google. Se quell'account Google ha già un profilo, si entra in quello.
                  Rifiuta se non riesce a partire. k è facoltativo: un oggetto qualsiasi che torna in landed (keep).
       landed     Promise risolta una volta al caricamento: null se non è un ritorno da Google, altrimenti
                  { how, other, keep, error }. how: 'linked'    stesso profilo di prima, ora con Google;
                                                   'entered'   entrato in un profilo Google (other true = ciò che l'ospite
                                                               aveva attaccato da anonimo resta sulla mappa ma non è più suo);
                                                   'cancelled' ha rinunciato o è tornato indietro;
                                                   'failed'    non riuscito (error dice perché);
                                                   'wait'      si sta ripartendo per il secondo giro: non mostrare niente.
                  Dopo 'linked' e 'entered' who() è già aggiornato; conviene rileggere la bacheca e profile().
       logout()   Promise. Esce da Google: who() torna null e alla prossima scrittura il telefono sarà un ospite nuovo.
                  Per un ospite anonimo non fa niente (perderebbe i suoi pin) e risponde false.
       profile()  Promise con { nick, photo } del proprio profilo, o null se non c'è (photo = percorso, vedi avatarUrl). */
    who: () => ses ? { anon: ses.anon !== false, name: ses.name || null, email: ses.email || null } : null,
    async login(keepState) {
      if (named()) return api.who();
      const o = { at: Date.now(), hash: /^#(access_token|error)/.test(location.hash) ? '' : location.hash, keep: keepState ?? null, other: false };
      let url;
      if (ses) { const s = await session();
        url = (await call('/auth/v1/user/identities/authorize?provider=google&redirect_to=' + enc(page) + '&skip_http_redirect=true', {}, s.access_token)).url;
        ls.set(OKEY, { ...o, phase: 'link' });
      } else { url = signUrl(); ls.set(OKEY, { ...o, phase: 'sign' }); }
      location.assign(url); return new Promise(() => {}); },
    landed: backP,
    async logout() { if (!named()) return false; const s = ses; keep(null);
      try { await call('/auth/v1/logout?scope=local', { method: 'POST' }, s.access_token); } catch (err) { console.warn(err); } return true; },
    async profile() { if (!ses) return null; const s = await session();
      const p = (await withPf(() => read('profiles?select=' + pf + '&id=eq.' + s.uid)))[0]; return p ? { nick: p.nick, photo: p.photo || null } : null; },

    /* profiles!…_author_fkey: pins e marks sono legati a profiles anche tramite stills e mark_votes, va detto quale legame si vuole (l'autore).
       In ogni riga di pins, notes e marks c'è profiles: { nick, photo }. photo è il percorso della foto profilo, o null. */
    async pull() {
      const [pins, goings, notes, stills, ...rest_] = await withPf(() => Promise.all([
        read('pins?select=*,profiles!pins_author_fkey(' + pf + ')&ends_at=gt.' + enc(new Date().toISOString())),
        read('goings?select=target,who'),
        read('notes?select=target,body,profiles(' + pf + ')&order=created_at.asc'),
        read('stills?select=pin,who,yes'),
        read('marks?select=*,profiles!marks_author_fkey(' + pf + ')'),
        read('mark_votes?select=mark,who,v')]));
      return { pins, goings, notes, stills, marks: rest_[0], mark_votes: rest_[1] };
    },
    async nick(nick) { const s = await session(); return post('profiles', { id: s.uid, nick }, 'resolution=merge-duplicates,return=minimal'); },
    async addPin(row) { return (await post('pins', row))[0]; },
    /* Foto: un JPEG nel deposito "pin-foto", nella cartella di chi lo carica. Le carica solo chi è entrato con Google
       (who().anon false); per un ospite addPhoto risponde con un errore che ha code 'anon', senza andare in rete.
       addPhoto riceve la foto già ridotta (data URL o Blob JPEG, massimo 512 KB) e restituisce il percorso da passare ad addPin. */
    photoUrl: path => path ? cfg.url + '/storage/v1/object/public/pin-foto/' + path : null,
    avatarUrl: path => api.photoUrl(path),
    async addPhoto(photo) { if (!named()) throw Object.assign(new Error('Per caricare una foto entra con Google.'), { status: 401, code: 'anon' });
      const s = await session(), blob = typeof photo === 'string' ? await (await fetch(photo)).blob() : photo;
      if (blob.type !== 'image/jpeg' || blob.size > 524288) throw Object.assign(new Error('La foto deve essere un JPEG sotto i 512 KB.'), { status: 413 });
      const path = s.uid + '/' + crypto.randomUUID() + '.jpg';
      const r = await fetch(cfg.url + '/storage/v1/object/pin-foto/' + path, { method: 'POST', body: blob, headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'image/jpeg' } });
      if (!r.ok) throw Object.assign(new Error('Foto non caricata (' + r.status + ')'), { status: r.status });
      return path; },
    async delPhoto(path) { const s = await session();
      return fetch(cfg.url + '/storage/v1/object/pin-foto/' + path, { method: 'DELETE', headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access_token } }).then(r => r.ok); },
    /* Foto profilo. setAvatar(foto) la carica o la cambia (stesso formato di addPhoto: JPEG già ridotto, conviene sui 256 px);
       setAvatar(null) la toglie. Restituisce il percorso nuovo o null; avatarUrl(percorso) ne dà l'indirizzo pubblico. Serve essere entrati con Google e avere già un soprannome
       (altrimenti errore con code 'anon' oppure 'no-profile'). Il file vecchio viene tolto dal deposito. */
    async setAvatar(photo) { if (!named()) throw Object.assign(new Error('Per la foto profilo entra con Google.'), { status: 401, code: 'anon' });
      const s = await session(), old = (await rest('profiles?select=photo&id=eq.' + s.uid))[0];
      if (!old) throw Object.assign(new Error('Prima scegli un soprannome.'), { status: 409, code: 'no-profile' });
      const path = photo ? await api.addPhoto(photo) : null;
      try { await rest('profiles?id=eq.' + s.uid, { method: 'PATCH', body: JSON.stringify({ photo: path }), headers: { Prefer: 'return=minimal' } }); }
      catch (err) { if (path) api.delPhoto(path).catch(() => {}); throw err; }
      if (old.photo && old.photo !== path) api.delPhoto(old.photo).catch(() => {});
      return path; },
    /* delPin(id, photo): se il pin aveva una foto, passarne il percorso per togliere anche il file. */
    delPin(id, photo) { if (photo) api.delPhoto(photo).catch(() => {}); return rest('pins?id=eq.' + enc(id), { method: 'DELETE' }); },
    async go(target, on) { const s = await session();
      return on ? post('goings', { target }, 'resolution=ignore-duplicates,return=minimal') : rest('goings?target=eq.' + enc(target) + '&who=eq.' + s.uid, { method: 'DELETE' }); },
    say: (target, body) => post('notes', { target, body }, 'return=minimal'),
    async addMark(row) { return (await post('marks', row))[0]; },
    delMark: id => rest('marks?id=eq.' + enc(id), { method: 'DELETE' }),
    async voteMark(mark, v) { const s = await session();
      return v ? post('mark_votes', { mark, v }, 'resolution=merge-duplicates,return=minimal') : rest('mark_votes?mark=eq.' + enc(mark) + '&who=eq.' + s.uid, { method: 'DELETE' }); },
    still: (pin, yes) => post('stills', { pin, yes }, 'resolution=merge-duplicates,return=minimal'),
    /* Voti ai posti fissi (1 vale la visita, -1 si può saltare) e segnalazioni: pronti, l'app non li usa ancora. */
    placeVotes: () => read('place_votes?select=place,who,v'),
    async votePlace(place, v) { const s = await session();
      return v ? post('place_votes', { place, v }, 'resolution=merge-duplicates,return=minimal') : rest('place_votes?place=eq.' + enc(place) + '&who=eq.' + s.uid, { method: 'DELETE' }); },
    report: (target, body) => post('reports', { target, body: body || null }, 'return=minimal')
  };
  return api;
})();
