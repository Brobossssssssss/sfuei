#!/usr/bin/env python3
"""Porta nel repo l'ultima versione dell'app fatta nella cartella del prototipo.

Uso:  python3 strumenti/porta.py [cartella del prototipo]

Copia così come sono i file dell'app (li scrive il thread della grafica, data.js quello degli eventi)
e genera index.html dal loro, aggiungendo ciò che serve solo al sito vero: titolo, anteprima per
i link, icona per il telefono e gli script installa.js, config.js, cloud.js, live.js.
La mappa (map/t, map/f) la spacchetta dai pacchetti del prototipo con tessere.py.
Non tocca: installa.js, sw.js, offline.html, pwa/, config.js, cloud.js, live.js, site.webmanifest, supabase/, aggiorna/, eventi.json.
"""
import re, shutil, sys
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/prototipo/')
DST = Path(__file__).resolve().parent.parent
SITE = 'https://brobossssssssss.github.io/sfuei/'
FILES = ['app.js', 'style.css', 'data.js', 'licenze.txt']
DIRS = ['font', 'lib', 'img', 'icon']          # copiate per intero, cancellazioni comprese
TITLE = 'sfuei · la nostra mappa'
DESCR = 'Concerti, teatro, mostre, feste e posti del Friuli Venezia Giulia su una mappa, attaccati dove succedono. Attacca anche il tuo.'

html = (SRC / 'index.html').read_text(encoding='utf-8')

# la mappa: dai pacchetti del prototipo ai file singoli che live.js serve
sys.path.insert(0, str(Path(__file__).resolve().parent))
from tessere import spacchetta
print('Mappa:', spacchetta(SRC, DST))

# oltre all'elenco fisso, ogni script e foglio di stile locale che index.html carica (così un file nuovo non resta indietro)
MINE = {'config.js', 'cloud.js', 'live.js', 'installa.js'}
for ref in re.findall(r'<(?:script[^>]*\bsrc|link[^>]*\bhref)="([^":]+\.(?:js|css))"', html):
    if '/' not in ref and ref not in FILES and ref not in MINE:
        FILES.append(ref)
for f in FILES:
    shutil.copy2(SRC / f, DST / f)
for d in DIRS:
    shutil.copytree(SRC / d, DST / d, dirs_exist_ok=True)
    # queste cartelle arrivano per intero dal prototipo: ciò che lì non c'è più si toglie anche qui
    for f in (DST / d).rglob('*'):
        if f.is_file() and not (SRC / d / f.relative_to(DST / d)).exists():
            f.unlink(); print('porta.py: tolto', f.relative_to(DST))
# la cartella condivisa aggiunge agli svg un blocco <metadata> di 8 KB: il disegno è lo stesso, si toglie
for f in (DST / 'icon').glob('*.svg'):
    t = f.read_text(encoding='utf-8')
    u = re.sub(r'<metadata[\s\S]*?</metadata>\s*', '', t)
    if u != t:
        f.write_text(u, encoding='utf-8')

def once(pattern, repl, text, flags=0):
    out, n = re.subn(pattern, lambda m: repl, text, count=1, flags=flags)
    if n != 1:
        sys.exit(f'porta.py: in index.html non trovo più «{pattern}». Il file del prototipo è cambiato: aggiorna questo script.')
    return out

html = once(r'<title>.*?</title>', f'<title>{TITLE}</title>', html)
html = once(r'<meta name="claude:search"[^>]*>\n?', f'''<meta name="description" content="{DESCR}">
<link rel="canonical" href="{SITE}">
<link rel="manifest" href="site.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="sfuei">
<meta property="og:type" content="website">
<meta property="og:site_name" content="sfuei">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{DESCR}">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{SITE}icon/icon-512.png">
<meta property="og:locale" content="it_IT">
<meta name="twitter:card" content="summary">
''', html)
# Anteprima del link (WhatsApp, Telegram…): se la grafica ha preparato l'immagine grande 1200x630 si usa quella.
if (DST / 'img' / 'anteprima.jpg').is_file():
    html = once(r'<meta property="og:image" content="[^"]*">',
                f'<meta property="og:image" content="{SITE}img/anteprima.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:type" content="image/jpeg">\n<meta property="og:image:alt" content="sfuei, la nostra mappa: la cartina illustrata del Friuli Venezia Giulia con gli eventi del giorno">', html)
    html = once(r'<meta name="twitter:card" content="summary">', '<meta name="twitter:card" content="summary_large_image">', html)
html = once(r'<script src="lib/maplibre-gl\.js"></script>',
            '<script src="installa.js"></script>\n<script src="config.js"></script>\n<script src="cloud.js"></script>\n<script src="lib/maplibre-gl.js"></script>\n<script src="live.js"></script>', html)
# Telefoni col tema scuro (Samsung Internet, Chrome): senza questa dichiarazione il browser ricolora la pagina a modo suo.
# La pagina dichiara nel meta ciò che style.css dice già (color-scheme: dark = "i miei colori vanno bene anche al buio"):
# i browser basati su Chromium guardano il meta, non il CSS, per decidere se ricolorare. L'aspetto non cambia da nessuna parte.
if 'name="color-scheme"' not in html:
    html = once(r'<meta name="viewport"[^>]*>', None, html) if False else re.sub(
        r'(<meta name="viewport"[^>]*>)', r'\1\n<meta name="color-scheme" content="dark">', html, count=1)
    html = once(r'<link rel="stylesheet" href="style\.css">',
                '<link rel="stylesheet" href="style.css">\n<style>@media (prefers-color-scheme: dark){:root{color-scheme:dark}}</style>', html)
# Guardia (successo con la prima v30): se app.js legge il colore del mare da --map-water e il vecchio design system
# lo definisce ancora scuro, il mare diventa quasi nero. In quel caso si rimette l'azzurro.
if "cssv('--map-water'" in (DST / 'app.js').read_text(encoding='utf-8') and '--map-water:#121C22' in (DST / 'style.css').read_text(encoding='utf-8'):
    html = once(r'</head>', '<style>:root{--map-water:#8FB6EF}</style>\n</head>', html)
    print('porta.py: aggiunto il rimedio per --map-water (mare scuro)')
# Rimedi del sito ad app.js (23/12/2026). Sono cambi piccoli e a testo esatto, fatti qui perché sul sito vero i pin non
# "restavano": 1) chi non aveva ancora un soprannome veniva portato nel Profilo e il modulo già scritto andava perso;
# 2) chiusa la scheda, il proprio pin finiva dentro un mucchio col numero e non si vedeva più.
# Quando la grafica li porta nel suo app.js (riconosciuti dalla scritta di controllo) qui non si fa più niente.
RIMEDI = [
    ('nickAsk', "const needNick = () => { if (!cloud || nick.trim()) return false; close(true); setView('me'); toast('Prima scegli un soprannome.'); setTimeout(() => $('nick')?.focus(), 50); return true; };",
     """/* soprannome chiesto sul posto: il modulo o il tasto da cui si è partiti resta com'è e riparte da solo appena salvato */
const needNick = () => { if (!cloud || nick.trim()) return false; if ($('nickAsk')) return true;
  const ev = window.event, form = ev?.type === 'submit' ? ev.target : null, btn = form ? null : ev?.target?.closest?.('button'), fid = form?.id, bid = btn?.id;
  const w = document.createElement('div'); w.id = 'nickAsk'; w.className = 'nick-ask'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'nickAskT');
  w.innerHTML = `<form class="sf-form nick-ask__card" novalidate><h2 class="sf-title" id="nickAskT">Come ti chiami?</h2><p class="sf-small">Scegli un soprannome: è la firma su quello che attacchi e scrivi. Lo scegli una volta sola.</p><label class="sf-field"><span>Soprannome</span><input class="sf-input" id="nickQ" maxlength="20" placeholder="Es. marta.ud" autocapitalize="none" autocomplete="nickname" enterkeyhint="done"><span class="sf-err" id="nickQErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi un soprannome.</span></label><button class="sf-btn sf-btn--primary sf-btn--block" type="submit">Salva e continua</button><button class="sf-btn sf-btn--ghost sf-btn--block" type="button" id="nickNo">Annulla</button></form>`;
  document.body.appendChild(w);
  const shut = () => w.remove();
  w.onclick = e2 => { if (e2.target === w) shut(); }; w.querySelector('#nickNo').onclick = shut;
  w.addEventListener('keydown', e2 => { if (e2.key === 'Escape') { e2.stopPropagation(); shut(); } });
  w.firstElementChild.onsubmit = e2 => { e2.preventDefault(); e2.stopPropagation(); const v = $('nickQ').value.trim().replace(/^@/, '').slice(0, 24);
    if (!v) { $('nickQErr').hidden = false; $('nickQ').focus(); return; }
    nick = v; store.set('nick', nick); shut();
    cloud.nick(nick).then(() => { toast('Mandi @' + nick + '!'); const f = form?.isConnected ? form : fid && $(fid), b = btn?.isConnected ? btn : bid && $(bid);
      if (f) f.requestSubmit(); else if (b) b.click(); else sync(); }, fail); };
  setTimeout(() => $('nickQ')?.focus(), 50); return true; };"""),
    ('|| !!e.mine;', "const p = map.project(e.ll), solo = e.id === selected || isFav(e.id);",
     "const p = map.project(e.ll), solo = e.id === selected || isFav(e.id) || !!e.mine;   /* il proprio pin non finisce mai in un mucchio */"),
]
RIMEDI_CSS = ('<style>.nick-ask,.nick-ask *{box-sizing:border-box}.nick-ask{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;'
              'padding:calc(env(safe-area-inset-top) + 14vh) 16px 16px;background:rgba(10,10,10,.5)}'
              '.nick-ask__card.sf-form{width:100%;max-width:360px;background:var(--paper,#F7F1EA);color:var(--ink,#0A0A0A);border:2.5px solid var(--ink,#0A0A0A);'
              'padding:20px 18px 16px;box-shadow:7px 7px 0 0 var(--acid,#D4FF00);display:flex;flex-direction:column;gap:12px}'
              '.nick-ask__card .sf-title,.nick-ask__card p{margin:0}.nick-ask .sf-small{color:var(--ink,#0A0A0A)}'
              '.nick-ask .sf-input{background:#FFFDF6;border-color:var(--ink,#0A0A0A);color:var(--ink,#0A0A0A)}.nick-ask .sf-input::placeholder{color:#6B675E}'
              '.nick-ask .sf-input:focus-visible,.nick-ask .sf-btn:focus-visible{outline:3px solid var(--ink,#0A0A0A);outline-offset:2px}'
              '.nick-ask .sf-btn--ghost{color:var(--ink,#0A0A0A);background:none;border-color:transparent;box-shadow:none}.nick-ask .sf-err{color:var(--red-ink,#B3261E)}</style>')
app = (DST / 'app.js').read_text(encoding='utf-8')
fatti = []
for segno, vecchio, nuovo in RIMEDI:
    if segno in app:
        continue
    if app.count(vecchio) != 1:
        sys.exit(f'porta.py: non trovo più in app.js il punto del rimedio «{segno}»: guardare se la grafica lo ha già sistemato a modo suo, poi aggiornare RIMEDI.')
    app = app.replace(vecchio, nuovo); fatti.append(segno)
if fatti:
    (DST / 'app.js').write_text(app, encoding='utf-8')
    print('porta.py: rimedi messi in app.js:', ', '.join(fatti))
if 'nick-ask' in app and '.nick-ask{' not in (DST / 'style.css').read_text(encoding='utf-8'):
    html = once(r'</head>', RIMEDI_CSS + '\n</head>', html)

# Ogni script e foglio di stile locale prende in coda l'impronta del suo contenuto (app.js?v=1a2b3c4d): quando un file
# cambia, cambia l'indirizzo, e il telefono non mescola un app.js nuovo con un carta.js vecchio rimasto in memoria.
import hashlib
def impronta(m):
    f = DST / m.group(2)
    if not f.is_file():
        return m.group(0)
    return f'{m.group(1)}="{m.group(2)}?v={hashlib.sha256(f.read_bytes()).hexdigest()[:8]}"'
html = re.sub(r'\b(src|href)="([^":?#]+\.(?:js|css))"', impronta, html)
(DST / 'index.html').write_text(html, encoding='utf-8')

app = (DST / 'app.js').read_text(encoding='utf-8')
for need in ("addProtocol('sf'", 'window.SFCloud', 'sf://tiles/{z}/{x}/{y}.pbf', 'sf://fonts/{fontstack}-{range}.pbf'):
    if need not in app:
        sys.exit(f'porta.py: app.js non contiene più «{need}»: live.js o cloud.js non si aggancerebbero.')
print('Portati', len(FILES), 'file e', len(DIRS), 'cartelle da', SRC)
