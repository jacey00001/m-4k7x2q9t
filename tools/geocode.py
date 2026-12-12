"""Adds map coordinates to app/data/semilla.json using OpenStreetMap's Nominatim (free, max 1 request/second).
Results are cached in tools/geocache.json, so re-running only looks up new addresses.
Run after build_seed.py:  python tools/geocode.py
"""
import json, re, time, urllib.parse, urllib.request
from pathlib import Path

root = Path(__file__).resolve().parent.parent
seed_path, cache_path = root / "app" / "data" / "semilla.json", root / "tools" / "geocache.json"
seed = json.load(open(seed_path, encoding="utf-8"))
cache = json.load(open(cache_path, encoding="utf-8")) if cache_path.exists() else {}

CIUDAD = {"L'Hospitalet": "L'Hospitalet de Llobregat", "Sant Cugat": "Sant Cugat del Vallès", "Cornellà": "Cornellà de Llobregat",
          "Santa Coloma": "Santa Coloma de Gramenet", "El Prat": "El Prat de Llobregat", "Esplugues": "Esplugues de Llobregat",
          "Sant Boi": "Sant Boi de Llobregat", "Cerdanyola": "Cerdanyola del Vallès", "Sant Feliu": "Sant Feliu de Llobregat",
          "Badalona": "Badalona", "Castelldefels": "Castelldefels", "Viladecans": "Viladecans"}
ABREV = [(r"\bC/\s*", "Carrer "), (r"\bAv\.\s*", "Avinguda "), (r"\bPg\.\s*", "Passeig "), (r"\bPl\.\s*", "Plaça "),
         (r"\bTrav\.\s*", "Travessera "), (r"\bRbla\.\s*", "Rambla "), (r"\bPtge\.\s*", "Passatge "), (r"^Gran Via\b", "Gran Via de les Corts Catalanes")]
RUIDO = r"administration office|office|Delegación Cataluña y Baleares,|\"Wall Lab\",|Disseny Hub,|^Poblenou,"
# Shopping axes have no street address: place them roughly on their main street or neighbourhood.
EIXOS = {"Poblenou": "Rambla del Poblenou", "Gran de Gràcia": "Carrer Gran de Gràcia", "Sants Establiments": "Carrer de Sants",
         "Creu Coberta": "Carrer de la Creu Coberta", "Sagrada Família": "Plaça de la Sagrada Família", "Poble-sec": "Carrer de Blai",
         "Sant Martí": "Rambla de Guipúscoa", "Maragall": "Passeig de Maragall", "Nou Barris": "Via Júlia", "Sarrià": "Carrer Major de Sarrià",
         "Encants Nous": "Carrer de València 478", "Sant Andreu": "Carrer Gran de Sant Andreu", "Sant Antoni": "Mercat de Sant Antoni",
         "Raval": "Rambla del Raval", "Clot": "Mercat del Clot", "Fabra Virrei": "Passeig de Fabra i Puig", "Cor d'Horta": "Plaça d'Eivissa",
         "La Marina": "Passeig de la Zona Franca", "Santa Caterina": "Mercat de Santa Caterina"}

# Addresses the geocoder does not understand as written.
A_MANO = {"Marfin": "Avinguda del Doctor Ramon Solanich 13, L'Hospitalet de Llobregat, España",
          "Campanyà": "Passeig de Fabra i Puig 88, 08030 Barcelona, España",
          "Mejual": "Avinguda de la Torre de la Vila 33, Sant Boi de Llobregat, España"}

def consulta(lead):
    """Returns (query, approximate?) or None when there is nothing to look up."""
    for clave, q in A_MANO.items():
        if clave in lead["nombre"]: return (q, False)
    if lead["tipo"] == "eix":
        calle = next((v for k, v in EIXOS.items() if k in lead["nombre"]), None)
        return (f"{calle}, Barcelona, España", True) if calle else None
    d = lead["direccion"].split(";")[0].split(" / ")[0]
    d = re.sub(r"\(.*?\)", "", d)
    d = re.sub(r"^[^:]{3,30}:\s*", "", d)
    d = re.sub(RUIDO, "", d).strip(" ,")
    for patron, largo in ABREV:
        d = re.sub(patron, largo, d)
    m = re.match(r"^(.*?\D)\s(\d+)", d)
    cp = lead.get("cp") or (re.search(r"\b08\d{3}\b", lead["direccion"]) or [""])[0] if lead["direccion"] else ""
    ciudad = CIUDAD.get(lead["zona"], "Barcelona")
    if cp and not cp.startswith("080"): pass
    if m:
        return (f"{m.group(1).strip(' ,')} {m.group(2)}, {cp} {ciudad}, España".replace(" ,", ","), False)
    calle = d.split(",")[0].strip()
    return (f"{calle}, {ciudad}, España", True) if len(calle) > 4 else None

def busca(q):
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": q, "format": "jsonv2", "limit": 1, "countrycodes": "es"})
    req = urllib.request.Request(url, headers={"User-Agent": "murales-clientes-geocoder/1.0 (one-off seed list)", "Accept-Language": "ca,es"})
    with urllib.request.urlopen(req, timeout=20) as r:
        res = json.load(r)
    time.sleep(1.1)
    if not res: return None
    lat, lng = float(res[0]["lat"]), float(res[0]["lon"])
    return (lat, lng) if 41.2 < lat < 41.65 and 1.85 < lng < 2.4 else None

nuevos = fallos = 0
for lead in seed["leads"]:
    c = consulta(lead)
    if not c:
        continue
    q, aprox = c
    hit = cache.get(lead["id"])
    if not hit or hit.get("q") != q:
        try:
            p = busca(q) or busca(re.sub(r", 08\d{3} ", ", ", q))
        except Exception as e:
            print("error", lead["nombre"], e); p = None
        hit = {"q": q, "lat": p and round(p[0], 6), "lng": p and round(p[1], 6), "aprox": aprox}
        cache[lead["id"]] = hit; nuevos += 1
        json.dump(cache, open(cache_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if hit["lat"]:
        lead["lat"], lead["lng"] = hit["lat"], hit["lng"]
        if hit["aprox"]: lead["aprox"] = True
    else:
        fallos += 1; print("no encontrado:", lead["nombre"], "|", q)

json.dump(seed, open(seed_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
con = sum(1 for l in seed["leads"] if l.get("lat"))
print(f"{con} of {len(seed['leads'])} on the map; {nuevos} looked up now; {fallos} not found")
