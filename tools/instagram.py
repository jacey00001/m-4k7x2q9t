"""Adds Instagram handles to app/data/semilla.json by reading the Instagram link each organisation puts on its own home page.
Results are cached in tools/instagram_cache.json, so re-running only checks organisations not seen before.
Run after build_seed.py and geocode.py:  python tools/instagram.py
"""
import json, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

root = Path(__file__).resolve().parent.parent
seed_path, cache_path = root / "app" / "data" / "semilla.json", root / "tools" / "instagram_cache.json"
seed = json.load(open(seed_path, encoding="utf-8"))
cache = json.load(open(cache_path, encoding="utf-8")) if cache_path.exists() else {}
ENLACE = re.compile(r"instagram\.com/(?!p/|reel/|reels/|explore/|accounts/|stories/|tv/|share|sharer|about|developer|legal|direct)([A-Za-z0-9_.]{2,30})", re.I)


def busca(lead):
    try:
        req = urllib.request.Request(lead["web"], headers={"User-Agent": "Mozilla/5.0 (compatible; murales-clientes/1.0)", "Accept": "text/html"})
        with urllib.request.urlopen(req, timeout=12) as r:
            html = r.read(600_000).decode("utf-8", "replace")
    except Exception:
        return lead["id"], None  # try again another day
    m = ENLACE.search(html)
    return lead["id"], (m.group(1).strip(".").lower() if m else "")


pendientes = [l for l in seed["leads"] if l.get("web") and not l.get("instagram") and l["id"] not in cache]
with ThreadPoolExecutor(8) as ex:
    for ident, handle in ex.map(busca, pendientes):
        if handle is not None:
            cache[ident] = handle
json.dump(cache, open(cache_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
for l in seed["leads"]:
    if not l.get("instagram") and cache.get(l["id"]):
        l["instagram"] = cache[l["id"]]
json.dump(seed, open(seed_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
con = [l for l in seed["leads"] if l.get("instagram")]
print(f"{len(con)} of {len(seed['leads'])} organisations have an Instagram handle; {len(pendientes)} websites checked now")
