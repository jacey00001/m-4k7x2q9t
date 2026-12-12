"""Draws the app icon (spray gradient with a gold star) as PNG without any image library. Run: python tools/make_icons.py"""
import struct, zlib
from pathlib import Path

STOPS = [(0.0, (0x16, 0x21, 0x5c)), (0.3, (0x24, 0x47, 0xb8)), (0.55, (0x6b, 0x3f, 0xa0)), (0.78, (0xc8, 0x38, 0x8a)), (1.0, (0x15, 0xa3, 0xab))]
GOLD = (0xe8, 0xc2, 0x4a)

def fondo(t):
    for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
        if t <= b:
            k = (t - a) / (b - a)
            return tuple(round(ca[i] + (cb[i] - ca[i]) * k) for i in range(3))
    return STOPS[-1][1]

def png(n):
    rows = bytearray()
    for y in range(n):
        rows.append(0)
        for x in range(n):
            u, v = x / n - 0.5, y / n - 0.5
            estrella = abs(u) ** 0.5 + abs(v) ** 0.5 <= 0.35 ** 0.5   # four-pointed star
            rows += bytes(GOLD if estrella else fondo((x + y) / (2 * n)))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")

app = Path(__file__).resolve().parent.parent / "app"
for n in (192, 512):
    (app / f"icon-{n}.png").write_bytes(png(n))
print("icons written")
