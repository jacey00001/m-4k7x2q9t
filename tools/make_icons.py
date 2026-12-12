"""Builds the app icon from her Palau Nacional garage-door mural. Needs Pillow.

  python tools/make_icons.py            resizes tools/icono-mural.jpg into the icon sizes
  python tools/make_icons.py foto.webp  first recuts tools/icono-mural.jpg from the original photo

The cut keeps the painted shutter only (no pavement). The photo is taller than
wide there, so the blue slats above the palace are mirrored upward to fill the square.
"""
import sys
from pathlib import Path
from PIL import Image, ImageEnhance

RAIZ = Path(__file__).resolve().parent.parent
MAESTRO = RAIZ / "tools" / "icono-mural.jpg"
IZQ, DER, ARRIBA, ABAJO = 235, 895, 832, 1374   # the shutter, in the 1125 x 2000 photo

def recorta(foto):
    src = Image.open(foto).convert("RGB")
    lado, alto = DER - IZQ, ABAJO - ARRIBA
    falta = lado - alto
    lienzo = Image.new("RGB", (lado, lado))
    lienzo.paste(src.crop((IZQ, ARRIBA, DER, ARRIBA + falta)).transpose(Image.FLIP_TOP_BOTTOM), (0, 0))
    lienzo.paste(src.crop((IZQ, ARRIBA, DER, ABAJO)), (0, falta))
    lienzo = ImageEnhance.Brightness(lienzo).enhance(1.08)   # night photo: lift it a little
    lienzo = ImageEnhance.Color(lienzo).enhance(1.12)
    lienzo.save(MAESTRO, quality=94)

if len(sys.argv) > 1:
    recorta(sys.argv[1])
maestro = Image.open(MAESTRO).convert("RGB")
for n in (180, 192, 512):   # 180 = iPhone home screen; no transparency, iOS rounds the corners itself
    maestro.resize((n, n), Image.LANCZOS).save(RAIZ / "app" / f"icon-{n}.png", optimize=True)
print("icons written")
