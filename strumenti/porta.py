#!/usr/bin/env python3
"""Porta nel repo l'ultima versione dell'app fatta nella cartella del prototipo.

Uso:  python3 strumenti/porta.py [cartella del prototipo]

Copia così come sono i file dell'app (li scrive il thread della grafica, data.js quello degli eventi)
e genera index.html dal loro, aggiungendo ciò che serve solo al sito vero: titolo, anteprima per
i link, icona per il telefono e i tre script config.js, cloud.js, live.js.
La mappa (map/t, map/f) la spacchetta dai pacchetti del prototipo con tessere.py.
Non tocca: config.js, cloud.js, live.js, site.webmanifest, supabase/, aggiorna/, eventi.json.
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
MINE = {'config.js', 'cloud.js', 'live.js'}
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
html = once(r'<script src="lib/maplibre-gl\.js"></script>',
            '<script src="config.js"></script>\n<script src="cloud.js"></script>\n<script src="lib/maplibre-gl.js"></script>\n<script src="live.js"></script>', html)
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
