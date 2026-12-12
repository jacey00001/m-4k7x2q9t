"""Draws the paint-drip edges and splatters as SVG and writes them to app/gotas.css.

Each header gets its own irregular edge: a wavy paint line, drips of different widths and lengths with
round ends, and a few loose droplets. Nothing repeats. Change a seed to get a different edge.
Run:  python tools/make_drips.py
"""
import random
from pathlib import Path
from urllib.parse import quote

ANCHO = 400  # drawing width; the browser stretches it to the screen


def borde(semilla, alto, cuantas, larga):
    """SVG mask: filled from the top down to a wavy line, with drips hanging from it."""
    r = random.Random(semilla)
    base = 9.0
    # where the drips go: random, but never touching each other
    xs, intento = [], 0
    while len(xs) < cuantas and intento < 400:
        intento += 1
        x = r.uniform(10, ANCHO - 10)
        if all(abs(x - o) > 15 for o in xs):
            xs.append(x)
    gotas = []
    for n, x in enumerate(sorted(xs, reverse=True)):
        tiro = r.random()
        largo = r.uniform(alto * larga, alto - base - 7) if tiro > 0.84 else r.uniform(13, alto * 0.45) if tiro > 0.45 else r.uniform(4, 11)
        ancho = min(9.5, 2.6 + largo * r.uniform(0.07, 0.13))
        gotas.append((x, largo, ancho, max(ancho / 2, ancho * r.uniform(0.55, 0.78))))
    d = [f"M0 0H{ANCHO}V{base:.1f}"]
    x_act, y_act = ANCHO, base
    for x, largo, ancho, bulbo in gotas:
        der, izq = x + ancho / 2, x - ancho / 2
        # wavy stretch of paint edge up to this drip
        while x_act - (der + 5) > 16:
            paso = r.uniform(10, 22)
            nx, ny = x_act - paso, base + r.uniform(-2.6, 2.6)
            d.append(f"Q{x_act - paso / 2:.1f} {y_act + r.uniform(-1.8, 1.8):.1f} {nx:.1f} {ny:.1f}")
            x_act, y_act = nx, ny
        y_fin = base + largo
        cuello = ancho * r.uniform(0.34, 0.46)  # the stem thins before the round end
        d.append(f"Q{der + 2.5:.1f} {y_act:.1f} {der:.1f} {y_act + 4.5:.1f}")
        d.append(f"C{der - 0.4:.1f} {base + largo * 0.45:.1f} {x + cuello:.1f} {y_fin - bulbo * 2.2:.1f} {x + bulbo:.1f} {y_fin - bulbo:.1f}")
        d.append(f"A{bulbo:.1f} {bulbo:.1f} 0 0 1 {x - bulbo:.1f} {y_fin - bulbo:.1f}")
        y_sal = base + r.uniform(-1.5, 1.5)
        d.append(f"C{x - cuello:.1f} {y_fin - bulbo * 2.2:.1f} {izq + 0.4:.1f} {base + largo * 0.45:.1f} {izq:.1f} {y_sal + 4.5:.1f}")
        d.append(f"Q{izq - 2.5:.1f} {y_sal:.1f} {izq - 5:.1f} {y_sal:.1f}")
        x_act, y_act = izq - 5, y_sal
    while x_act > 14:
        paso = r.uniform(10, 22)
        nx, ny = max(0, x_act - paso), base + r.uniform(-2.6, 2.6)
        d.append(f"Q{x_act - paso / 2:.1f} {y_act + r.uniform(-1.8, 1.8):.1f} {nx:.1f} {ny:.1f}")
        x_act, y_act = nx, ny
    d.append("L0 0Z")
    # loose droplets under some of the longer drips, and a few specks
    for x, largo, ancho, bulbo in gotas:
        y = base + largo + bulbo + r.uniform(3, 9)
        if largo > alto * 0.3 and y < alto - 3 and r.random() > 0.35:
            rad = r.uniform(1.0, 2.1)
            d.append(f"M{x + r.uniform(-1.5, 1.5) - rad:.1f} {y:.1f}a{rad:.1f} {rad * 1.25:.1f} 0 1 0 {rad * 2:.1f} 0a{rad:.1f} {rad * 1.25:.1f} 0 1 0 {-rad * 2:.1f} 0Z")
    for _ in range(r.randint(4, 8)):
        x, y, rad = r.uniform(6, ANCHO - 6), r.uniform(base + 5, base + 17), r.uniform(0.5, 1.2)
        if all(abs(x - g[0]) > g[2] + 3 for g in gotas):
            d.append(f"M{x - rad:.1f} {y:.1f}a{rad:.1f} {rad:.1f} 0 1 0 {rad * 2:.1f} 0a{rad:.1f} {rad:.1f} 0 1 0 {-rad * 2:.1f} 0Z")
    return f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {ANCHO} {alto}' preserveAspectRatio='none'><path d='{''.join(d)}'/></svg>"


def salpicadura(semilla, colores):
    """A loose cluster of spray specks for the page background, in the colours of one artwork."""
    r = random.Random(semilla)
    puntos = []
    for _ in range(46):
        ang, dist = r.uniform(0, 6.283), abs(r.gauss(0, 34))
        import math
        x, y, rad = 100 + math.cos(ang) * dist, 100 + math.sin(ang) * dist * 0.8, max(0.6, r.gauss(2.4, 2.2) * (1.6 if dist < 20 else 1))
        puntos.append(f"<circle cx='{x:.1f}' cy='{y:.1f}' r='{rad:.1f}' fill='{r.choice(colores)}' opacity='{r.uniform(0.16, 0.38):.2f}'/>")
    return f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'>{''.join(puntos)}</svg>"


uri = lambda svg: 'url("data:image/svg+xml,' + quote(svg, safe="/:=' ") + '")'
# One entry per tab: seed for its drip edge, and the paint colours of the artwork in its header.
BANDAS = {
    "top":   (11, ["#3d2a8c", "#4f5fd0", "#b54a9a", "#e8c24a"]),   # starry mural: indigo, blue, pink, gold stars
    "mapa":  (27, ["#178f86", "#35c2b5", "#6a35a8", "#d95fb8"]),   # turquoise wall, purple balaclava, pink heart
    "calle": (5,  ["#c63d17", "#e8872a", "#f2c14a", "#1f7f8c"]),   # the kiss in the fire: reds, orange, flame yellow, teal window
    "mas":   (42, ["#d2521a", "#f0a52a", "#c0392b", "#4a63d8"]),   # flowers: orange, yellow, red, blue spray
}
css = ["/* Generated by tools/make_drips.py. Do not edit by hand: change the seeds or colours there and run it again. */"]
for nombre, (semilla, colores) in BANDAS.items():
    css.append(f".b-{nombre} {{ --gotas: {uri(borde(semilla, 58, 13, 0.62))}; }}")
    css.append(f'html[data-obra="{nombre}"] {{ --salpica-a: {uri(salpicadura(semilla + 3, colores[1:]))}; --salpica-b: {uri(salpicadura(semilla + 8, colores[:3]))}; }}')
(Path(__file__).resolve().parent.parent / "app" / "gotas.css").write_text("\n".join(css) + "\n", encoding="utf-8")
print("gotas.css written")
