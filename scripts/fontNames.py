#!/usr/bin/env python3
"""Makes src/fonts/names.json: of every font to choose from (src/fonts/list.js) only the letters of its own name and "Aa", so that
the list in Settings can show each one in itself without fetching them all (src/fonts/names.js). Also prints how high the small
letters of each are, for src/fonts/load.js. Run it after adding, renaming or updating a font:

    pip install fonttools brotli && python3 scripts/fontNames.py
"""
import base64
import io
import json
import re
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
fonts = re.findall(r"^  (\w+): \{ name: '([^']+)',.*own: true", (ROOT / 'src/fonts/list.js').read_text(), re.M)
files = dict(re.findall(r"^  (\w+): \{ files: '([\w-]+)'", (ROOT / 'src/fonts/load.js').read_text(), re.M))

out = {}
for id, name in fonts:
    file = next((ROOT / 'node_modules').glob(f'@fontsource*/{files[id]}/files/{files[id]}-latin-[w4]*-normal.woff2'))
    font = TTFont(file, recalcTimestamp=False)  # the same data each time
    if 'fvar' in font:
        font = instantiateVariableFont(font, {'wght': 400})
    box = BoundsPen(font.getGlyphSet())
    font.getGlyphSet()[font.getBestCmap()[ord('x')]].draw(box)
    options = Options()
    options.flavor = 'woff2'
    options.name_IDs = [0]  # only who made it: a cut font may not keep the name OpenDyslexic
    options.hinting = False
    options.notdef_outline = False
    options.layout_features = ['kern', 'mark', 'ccmp']
    cut = Subsetter(options)
    cut.populate(text=f'{name}Aa')
    cut.subset(font)
    font.flavor = 'woff2'
    data = io.BytesIO()
    font.save(data)
    out[id] = {'name': name, 'woff2': base64.b64encode(data.getvalue()).decode()}
    print(f'{id:13} x {box.bounds[3] / font["head"].unitsPerEm:.3f}   {len(data.getvalue())} bytes')
(ROOT / 'src/fonts/names.json').write_text(json.dumps(out, indent=2) + '\n')
