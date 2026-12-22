#!/usr/bin/env python3
"""Spacchetta la mappa del prototipo in file singoli per il sito.

Nel prototipo le tessere stanno in pochi pacchetti map/*.json (chiave "z/x/y", valore gzip in base64): comodo per
l'anteprima, pesante per un telefono, che dovrebbe scaricare 4-6 MB per vedere un pezzo di mappa.
Qui ogni tessera diventa map/t/z/x/y.bin (ancora gzip, la apre live.js) e ogni serie di glifi map/f/Nome-inizio-fine.pbf.
Lo chiama porta.py; da solo:  python3 strumenti/tessere.py [cartella del prototipo]
"""
import base64, json, shutil, sys
from pathlib import Path


def spacchetta(src: Path, dst: Path) -> str:
    smap, dmap = src / 'map', dst / 'map'
    index = json.loads((smap / 'index.json').read_text())
    packs = {}
    wanted = set()
    for key, pack in index.items():
        if pack not in packs:
            packs[pack] = json.loads((smap / f'{pack}.json').read_text())
        data = base64.b64decode(packs[pack][key])
        if data[:2] != b'\x1f\x8b':
            sys.exit(f'tessere.py: la tessera {key} non è gzip: il formato dei pacchetti è cambiato.')
        f = dmap / 't' / f'{key}.bin'
        wanted.add(f)
        if not f.exists() or f.read_bytes() != data:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(data)
    fonts = json.loads((smap / 'fonts.json').read_text())
    for name, b64 in fonts.items():
        f = dmap / 'f' / f'{name}.pbf'
        wanted.add(f)
        data = base64.b64decode(b64)
        if not f.exists() or f.read_bytes() != data:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(data)
    for sub in ('t', 'f'):                       # ciò che non c'è più nei pacchetti si toglie
        for f in (dmap / sub).rglob('*'):
            if f.is_file() and f not in wanted:
                f.unlink()
    shutil.copy2(smap / 'index.json', dmap / 'index.json')
    (dmap / 'fonts.json').write_text(json.dumps(sorted(fonts)))   # solo l'elenco delle serie, per live.js
    return f'{len(index)} tessere e {len(fonts)} serie di glifi'


if __name__ == '__main__':
    src = Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/prototipo/')
    print('Mappa:', spacchetta(src, Path(__file__).resolve().parent.parent))
