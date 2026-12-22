/* sfuei: bacheca condivisa su Supabase (REST, nessuna libreria). Senza SF_CFG l'app resta locale. */
window.SFCloud = (() => {
  const cfg = window.SF_CFG; if (!cfg) return null;
  const KEY = 'sfuei.session';
  let ses = null; try { ses = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const keep = s => { ses = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), uid: s.user.id } : null;
    try { ses ? localStorage.setItem(KEY, JSON.stringify(ses)) : localStorage.removeItem(KEY); } catch {} return ses; };
  const call = async (path, opt = {}, token) => {
    const r = await fetch(cfg.url + path, { ...opt, headers: { apikey: cfg.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opt.headers || {}) } });
    const txt = await r.text(); let body = null; try { body = txt ? JSON.parse(txt) : null; } catch {}
    if (!r.ok) throw Object.assign(new Error(body?.message || body?.msg || body?.error_description || 'Errore ' + r.status), { status: r.status });
    return body;
  };
  let pending = null;
  const session = () => pending ||= (async () => {
    if (ses && ses.expires_at - 60 > Date.now() / 1000) return ses;
    if (ses?.refresh_token) { try { return keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: ses.refresh_token }) })); } catch { keep(null); } }
    return keep(await call('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ data: {} }) }));
  })().finally(() => { pending = null; });
  const rest = async (path, opt) => call('/rest/v1/' + path, opt, (await session()).access_token);
  const read = path => call('/rest/v1/' + path, {}, ses && ses.expires_at - 60 > Date.now() / 1000 ? ses.access_token : null);
  const post = (table, row, prefer) => rest(table, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: prefer || 'return=representation' } });
  const enc = encodeURIComponent;
  return {
    uid: () => ses?.uid || null,
    /* profiles!…_author_fkey: pins e marks sono legati a profiles anche tramite stills e mark_votes, va detto quale legame si vuole (l'autore). */
    async pull() {
      const [pins, goings, notes, stills, ...rest_] = await Promise.all([
        read('pins?select=*,profiles!pins_author_fkey(nick)&ends_at=gt.' + enc(new Date().toISOString())),
        read('goings?select=target,who'),
        read('notes?select=target,body,profiles(nick)&order=created_at.asc'),
        read('stills?select=pin,who,yes'),
        read('marks?select=*,profiles!marks_author_fkey(nick)'),
        read('mark_votes?select=mark,who,v')]);
      return { pins, goings, notes, stills, marks: rest_[0], mark_votes: rest_[1] };
    },
    async nick(nick) { const s = await session(); return post('profiles', { id: s.uid, nick }, 'resolution=merge-duplicates,return=minimal'); },
    async addPin(row) { return (await post('pins', row))[0]; },
    /* Foto dei pin: un JPEG nel deposito "pin-foto", nella cartella di chi lo carica. Nel pin (campo photo) va solo il percorso.
       addPhoto riceve la foto già ridotta (data URL o Blob JPEG, massimo 512 KB) e restituisce il percorso da passare ad addPin. */
    photoUrl: path => path ? cfg.url + '/storage/v1/object/public/pin-foto/' + path : null,
    async addPhoto(photo) { const s = await session(), blob = typeof photo === 'string' ? await (await fetch(photo)).blob() : photo;
      if (blob.type !== 'image/jpeg' || blob.size > 524288) throw Object.assign(new Error('La foto deve essere un JPEG sotto i 512 KB.'), { status: 413 });
      const path = s.uid + '/' + crypto.randomUUID() + '.jpg';
      const r = await fetch(cfg.url + '/storage/v1/object/pin-foto/' + path, { method: 'POST', body: blob, headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'image/jpeg' } });
      if (!r.ok) throw Object.assign(new Error('Foto non caricata (' + r.status + ')'), { status: r.status });
      return path; },
    async delPhoto(path) { const s = await session();
      return fetch(cfg.url + '/storage/v1/object/pin-foto/' + path, { method: 'DELETE', headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access_token } }).then(r => r.ok); },
    /* delPin(id, photo): se il pin aveva una foto, passarne il percorso per togliere anche il file. */
    delPin(id, photo) { if (photo) this.delPhoto(photo).catch(() => {}); return rest('pins?id=eq.' + enc(id), { method: 'DELETE' }); },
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
})();
