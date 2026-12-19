#!/usr/bin/env python3
"""Skins propias v0.3 de Marco Vidal y Lola Ferrer.

Se generan recoloreando skins CC0 de Kenney (ver LICENCIAS-PERSONAJES.md):
- Marco: base criminal-masculine -> chaqueta turquesa, pantalón azul marino,
  acentos rosa neón, franjas en la chaqueta.
- Lola: base survivorFemaleA -> top rosa neón, pantalón morado oscuro,
  acentos turquesa, pelo castaño.
Personajes originales de SoyHckrcitoo; ningún asset de Rockstar/GTA.
"""
from PIL import Image
import base64, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent
SKINS = ROOT / "characters-raw/kenney-animated/skins"


def recolor(src, mapping, stripe=None):
    im = Image.open(SKINS / src).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            key = (r, g, b)
            if key in mapping:
                nr, ng, nb = mapping[key]
                if stripe and key == stripe[0] and (y // stripe[1]) % 2 == 0:
                    nr, ng, nb = stripe[2]
                px[x, y] = (nr, ng, nb, a)
    return im


# Marco Vidal: turquesa + marino + rosa (sus colores desde v0.1)
marco = recolor("criminal-masculine.png", {
    (255, 255, 255): (15, 181, 186),   # chaqueta turquesa
    (32, 32, 32): (36, 48, 74),        # pantalón azul marino
    (0, 159, 120): (255, 64, 159),     # acentos rosa neón
}, stripe=((255, 255, 255), 64, (11, 140, 150)))
marco.resize((512,512),Image.LANCZOS).quantize(160).convert("RGBA").save(SKINS / "marco-vidal.png")

# Lola Ferrer: rosa neón + morado + turquesa (base skater-feminine CC0;
# survivorFemaleA recoloreaba la cara, descartada tras captura)
lola = recolor("skater-feminine.png", {
    (234, 48, 49): (214, 36, 120),     # top rosa neón oscuro
    (210, 34, 35): (255, 64, 159),     # top rosa neón claro
    (37, 37, 37): (42, 28, 58),        # pantalón morado oscuro
    (204, 221, 231): (25, 200, 216),   # acentos turquesa
}, stripe=((234, 48, 49), 64, (255, 64, 159)))
lola.resize((512,512),Image.LANCZOS).quantize(160).convert("RGBA").save(SKINS / "lola-ferrer.png")

# Incrustar en src/characters.js (CHAR_DATA.skins)
path = ROOT / "src/characters.js"
src = path.read_text()
for name in ("marco-vidal", "lola-ferrer"):
    data = base64.b64encode((SKINS / f"{name}.png").read_bytes()).decode()
    uri = f"data:image/png;base64,{data}"
    if f'"{name}"' in src:
        src = re.sub(r'"' + name + r'":\s*"data:image/png;base64,[^"]+"',
                     f'"{name}": "{uri}"', src)
    else:
        # insertar como primera skin
        src = src.replace('"skins": {', f'"skins": {{"{name}": "{uri}", ', 1)
        if f'"{name}"' not in src:
            src = src.replace('"skins":{', f'"skins":{{"{name}":"{uri}",', 1)
    print(name, len(data) // 1024, "KB b64")
assert '"marco-vidal"' in src and '"lola-ferrer"' in src, "no se incrustaron las skins"
path.write_text(src)
print("characters.js:", len(src) // 1024, "KB")
