"""Weekly lead finder. Pulls free open data and news feeds and writes app/data/senales.json.

Run:  python tools/buscador.py
Uses only the Python standard library. Each source is independent: if one fails, the others still run
and the failed source keeps the leads it produced last time.

Sources
  noticias       Opening and refurbishment news from RSS feeds (headline, date and link only).
  empresas       New hospitality companies in the official companies gazette (BORME), last 7 days.
  hoteles        Hotels newly entered in the Catalan tourism register (compared with the previous run).
  aparcamientos  Private neighbourhood garages in Barcelona's census of ground-floor premises (public car parks filtered out).
  garajes        Wide garage entrances in L'Hospitalet's vehicle-crossing register.

No names of private individuals are stored (company administrators and register holders are dropped).
"""
import csv, datetime as dt, hashlib, html, io, json, re, sys, time, unicodedata, urllib.parse, urllib.request
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SALIDA = ROOT / "app" / "data" / "senales.json"
ESTADO = ROOT / "tools" / "buscador_estado.json"
HOY = dt.date.today()
AGENTE = {"User-Agent": "murales-clientes-buscador/1.0 (weekly open-data reader)"}

DISTRITO = {}
for _d, _cps in {"Ciutat Vella": "01 02 03 39", "Eixample": "07 08 09 10 11 13 15 25 29 36 37", "Sants-Montjuïc": "04 14 38 40",
                 "Les Corts": "28", "Sarrià-Sant Gervasi": "06 17 21 22 34", "Gràcia": "12 23 24", "Horta-Guinardó": "31 32 35 41",
                 "Nou Barris": "16 33 42", "Sant Andreu": "27 30", "Sant Martí": "05 18 19 20 26"}.items():
    for _cp in _cps.split():
        DISTRITO["080" + _cp] = _d
# Municipality as written in the data -> short zone name used in the app.
METRO = {"barcelona": "", "l'hospitalet de llobregat": "L'Hospitalet", "hospitalet de llobregat": "L'Hospitalet", "badalona": "Badalona",
         "sant cugat del valles": "Sant Cugat", "cornella de llobregat": "Cornellà", "santa coloma de gramenet": "Santa Coloma",
         "sant adria de besos": "Sant Adrià", "el prat de llobregat": "El Prat", "prat de llobregat": "El Prat",
         "esplugues de llobregat": "Esplugues", "sant just desvern": "Sant Just", "sant joan despi": "Sant Joan Despí",
         "castelldefels": "Castelldefels", "viladecans": "Viladecans", "gava": "Gavà", "sant boi de llobregat": "Sant Boi",
         "sant feliu de llobregat": "Sant Feliu", "cerdanyola del valles": "Cerdanyola", "montcada i reixac": "Montcada"}


def plano(s):
    return unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower().strip()


def baja(url, acepta="application/json", espera=40):
    req = urllib.request.Request(url, headers={**AGENTE, "Accept": acepta})
    with urllib.request.urlopen(req, timeout=espera) as r:
        return r.read()


def ident(prefijo, texto):
    return f"f-{prefijo}-{hashlib.sha1(texto.encode('utf-8')).hexdigest()[:10]}"


MENORES = {"de", "del", "dels", "la", "les", "el", "els", "i", "y", "en", "a"}


def titulo(s):
    """'COMTE D'URGELL' -> 'Comte d'Urgell'; 'ARMAN 2027 S.L' -> 'Arman 2027 S.L.'"""
    partes = []
    for n, p in enumerate(str(s or "").strip().split()):
        b = p.lower()
        ap = re.match(r"^([dl])'(.+)$", b)
        if re.fullmatch(r"s\.?(l|a|c|l\.?u|c\.?p)\.?", b):
            partes.append(b.replace(".", "").upper().replace("SL", "S.L.").replace("SA", "S.A.") if b.replace(".", "") in ("sl", "sa") else p.upper())
        elif ap:
            partes.append(f"{ap.group(1)}'{ap.group(2).capitalize()}")
        elif n and b in MENORES:
            partes.append(b)
        else:
            partes.append(b.capitalize())
    return " ".join(partes)


def lead(**k):
    base = {"emails": [], "telefono": "", "web": "", "instagram": "", "nota": "", "fuente": [], "verificado": True,
            "prioridad": 3, "responsable": False, "zona": "", "direccion": "", "cp": ""}
    return {**base, **k}


# ---------- coordinates (OpenStreetMap Nominatim, 1 request per second, cached) ----------
def situa(estado, consulta):
    cache = estado.setdefault("geo", {})
    if consulta not in cache:
        try:
            url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": consulta, "format": "jsonv2", "limit": 1, "countrycodes": "es"})
            res = json.loads(baja(url))
            time.sleep(1.1)
            p = (float(res[0]["lat"]), float(res[0]["lon"])) if res else None
            cache[consulta] = [round(p[0], 6), round(p[1], 6)] if p and 41.2 < p[0] < 41.65 and 1.85 < p[1] < 2.4 else None
        except Exception as e:  # leave it for the next run
            print("   sin coordenadas:", consulta, "|", e)
            return None
    return cache[consulta]


def con_mapa(estado, item, consulta):
    p = situa(estado, consulta)
    if p:
        item["lat"], item["lng"] = p
    return item


# ---------- 1. opening news ----------
FEEDS = [  # (name, url, local feed: Barcelona is implied)
    ("betevé", "https://beteve.cat/feed/", True),
    ("Barcelona Secreta", "https://barcelonasecreta.com/feed/", True),
    ("Metrópoli Abierta", "https://www.metropoliabierta.com/rss", True),
    ("Tot Barcelona", "https://www.totbarcelona.cat/feed/", True),
    ("La Vanguardia Barcelona", "https://www.lavanguardia.com/rss/local/barcelona.xml", True),
    ("Barcelona Metropolitan", "https://www.barcelona-metropolitan.com/api/rss/content.rss", True),
    ("La Vanguardia Comer", "https://www.lavanguardia.com/rss/comer.xml", False),
    ("Hosteltur", "https://www.hosteltur.com/rss", False),
    ("Restauración News", "https://www.restauracionnews.com/feed/", False),
    ("El Nacional Gourmeteria", "https://www.elnacional.cat/uploads/feeds/feed_gourmeteria_ca.xml", False),
    ("EjePrime", "https://www.ejeprime.com/rss.xml", False),
    ("Brainsre", "https://brainsre.news/feed/", False),
]
ABRE = re.compile(r"\b(abre|abren|abrira|abriran|apertura|aperturas|inaugura\w*|estrena\w*|reabre|reabrira|reapertura|"
                  r"nuevo (restaurante|hotel|local|bar|espacio|hostel|mercado|coworking|establecimiento)|nueva (sede|cafeteria|cocteleria|tienda|terraza)|"
                  r"obre|obren|obrira|obriran|obertura|reobre|nou (restaurant|hotel|local|bar|espai|establiment)|nova (seu|botiga|cafeteria)|"
                  r"opens?|opening|new (restaurant|hotel|bar|venue)|se reforma|reforma integral|renovacion integral|cambia de manos|canvia de mans|traspaso)\b")
LUGAR = re.compile(r"\b(restaurante?s?|bar|bares|hotel|hoteles|hotels|hostel|cafeteria|cocteleria|mercado|mercat|tienda|botiga|gimnasio|gimnas|"
                   r"coworking|oficinas|oficines|residencia|food hall|terraza|chiringuito|cerveceria|pizzeria|hamburgueseria|brunch|taberna|bodega|vermuteria)\b")
AQUI = re.compile(r"\b(barcelona|hospitalet|badalona|sant cugat|cornella|poblenou|eixample|gracia|born|raval|sants|sarria|barceloneta|sant antoni|"
                  r"poble sec|poble-sec|les corts|horta|sant andreu|sant marti|gotic|castelldefels|el prat|22@|glories|passeig de gracia|rambla)\b")
FUERA = re.compile(r"\b(receta|recepta|futbol|barca|partido|partit|elecciones|eleccions|juicio|judici|huelga|vaga)\b")


def campo(bloque, etiqueta):
    m = re.search(rf"<{etiqueta}[^>]*>(.*?)</{etiqueta}>", bloque, re.S)
    if not m:
        return ""
    t = re.sub(r"<!\[CDATA\[(.*?)\]\]>", r"\1", m.group(1), flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(t)))).strip()


def noticias(estado, previas):
    hallados = {p["id"]: p for p in previas}  # keep earlier items until they expire
    for nombre, url, local in FEEDS:
        try:
            xml = baja(url, "application/rss+xml, application/xml, text/xml, */*").decode("utf-8", "replace")
        except Exception as e:
            print("   feed caído:", nombre, "|", e)
            continue
        for bloque in re.findall(r"<item[ >].*?</item>", xml, re.S):
            tit, enlace, cuando = campo(bloque, "title"), campo(bloque, "link"), campo(bloque, "pubDate")
            texto = plano(tit + " " + campo(bloque, "description")[:400])
            if not (tit and enlace.startswith("http")) or FUERA.search(texto):
                continue
            if not (ABRE.search(texto) and LUGAR.search(texto) and (local or AQUI.search(texto))):
                continue
            try:
                dia = parsedate_to_datetime(cuando).date()
            except Exception:
                dia = HOY
            tipo = "hotel" if re.search(r"\b(hotel|hoteles|hotels|hostel|residencia)\b", texto) else "tienda" if re.search(r"\b(tienda|botiga)\b", texto) else "restaurante"
            i = ident("n", enlace)
            hallados[i] = lead(id=i, origen="noticias", nombre=tit[:95], tipo=tipo, segmento="comercio" if tipo == "tienda" else "hosteleria",
                               noticia=True, fecha=dia.isoformat(), web=enlace, fuente=[enlace],
                               porQue=f"Noticia del {dia.strftime('%d/%m/%Y')} en {nombre}. Lee el artículo para ver quién abre y dónde.",
                               origenTxt=f"Titular y enlace de {nombre}.")
    limite = (HOY - dt.timedelta(days=45)).isoformat()
    return [x for x in hallados.values() if x.get("fecha", "") >= limite]


# ---------- 2. new hospitality companies (BORME) ----------
VIAS = {"CL": "Carrer", "AV": "Avinguda", "PS": "Passeig", "PZ": "Plaça", "PL": "Plaça", "RB": "Rambla", "CR": "Carretera", "TR": "Travessera",
        "RD": "Ronda", "GV": "Gran Via", "VI": "Via", "PJ": "Passatge", "CM": "Camí"}


def busca_barcelona(nodo):
    """Finds the Barcelona-province document of section A in the day's summary."""
    if isinstance(nodo, dict):
        if nodo.get("titulo") == "BARCELONA" and str(nodo.get("identificador", "")).startswith("BORME-A") and nodo.get("url_xml"):
            return nodo["url_xml"]
        nodo = list(nodo.values())
    if isinstance(nodo, list):
        for x in nodo:
            r = busca_barcelona(x)
            if r:
                return r
    return None


def empresas(estado, previas):
    hallados = {p["id"]: p for p in previas}
    for atras in range(1, 9):
        dia = HOY - dt.timedelta(days=atras)
        if dia.weekday() >= 5:
            continue
        try:
            sumario = json.loads(baja(f"https://www.boe.es/datosabiertos/api/borme/sumario/{dia.strftime('%Y%m%d')}"))
        except Exception:
            continue  # no gazette that day
        url = busca_barcelona(sumario)
        if not url:
            continue
        xml = baja(url, "application/xml").decode("utf-8", "replace")
        for nombre, texto in re.findall(r'<p class="articulo">\s*\d+\s*-\s*(.*?)</p>\s*<p class="parrafo">(.*?)</p>', xml, re.S):
            if not texto.lstrip().startswith("Constituci"):
                continue
            cnae = re.search(r"ACTIVIDAD PRINCIPAL:\s*(\d{4})\s*/\s*([^.]*)", texto)
            dom = re.search(r"Domicilio:\s*(.*?)\s*\(([^)]*)\)", texto)
            if not cnae or not dom or cnae.group(1)[:2] not in ("55", "56"):
                continue
            ciudad = plano(dom.group(2))
            if ciudad not in METRO:
                continue
            nombre = html.unescape(nombre).strip().rstrip(".")
            via = re.match(r"^([A-Z]{2})\s+(.*?)\s+NUM\.?\s*(\d+)", dom.group(1))
            direccion = f"{VIAS.get(via.group(1), '')} {titulo(via.group(2))} {via.group(3)}".strip() if via else titulo(dom.group(1))
            i = ident("e", nombre)
            item = lead(id=i, origen="empresas", nombre=titulo(nombre), tipo="hotel" if cnae.group(1).startswith("55") else "restaurante",
                        segmento="hosteleria", noticia=True, fecha=dia.isoformat(), zona=METRO[ciudad], direccion=f"{direccion}, {titulo(dom.group(2))}",
                        porQue=f"Empresa nueva de hostelería ({titulo(cnae.group(2))[:60].lower()}), inscrita el {dia.strftime('%d/%m/%Y')}. Suele abrir local en unos meses.",
                        nota="La dirección es el domicilio social y puede no ser la del local.", fuente=[url],
                        origenTxt="Boletín Oficial del Registro Mercantil.")
            hallados[i] = con_mapa(estado, item, f"{direccion}, {titulo(dom.group(2))}, España") if via else item
    limite = (HOY - dt.timedelta(days=120)).isoformat()
    return [x for x in hallados.values() if x.get("fecha", "") >= limite]


# ---------- 3. hotels newly entered in the tourism register ----------
def hoteles(estado, previas):
    lugares = ["Barcelona", "L'Hospitalet de Llobregat", "Badalona", "Sant Cugat del Vallès", "Cornellà de Llobregat", "Santa Coloma de Gramenet",
               "Sant Adrià de Besòs", "El Prat de Llobregat", "Esplugues de Llobregat", "Castelldefels", "Sant Just Desvern", "Sant Joan Despí"]
    donde = " OR ".join("municipi='" + m.replace("'", "''") + "'" for m in lugares)
    q = urllib.parse.urlencode({"$select": "n_mero_inscripci,r_tol,tipus_de_via,nom_de_la_via,numero,codi_postal,municipi,categoria,total_places",
                                "$where": f"({donde}) AND starts_with(n_mero_inscripci,'HB-') AND estat='Alta'", "$order": "n_mero_inscripci DESC", "$limit": 3000})
    filas = json.loads(baja("https://analisi.transparenciacatalunya.cat/resource/t2h3-cgys.json?" + q, espera=60))
    ahora = [f["n_mero_inscripci"] for f in filas]
    antes = set(estado.get("hoteles") or [])
    nuevos = [f for f in filas if f["n_mero_inscripci"] not in antes] if antes else []
    primera = not antes
    estado["hoteles"] = ahora
    hallados = {p["id"]: p for p in previas if p.get("fecha", "") >= (HOY - dt.timedelta(days=120)).isoformat() or not p.get("noticia")}
    if primera:
        hallados = {}
    plazas = lambda f: int(float(f.get("total_places") or 0))
    grandes = [f for f in filas if plazas(f) >= 40]  # small pensions rarely commission murals
    for f in (grandes[:12] if primera else [f for f in nuevos if plazas(f) >= 40]):
        calle = f"{f.get('tipus_de_via', '')} {titulo(f.get('nom_de_la_via', ''))} {f.get('numero', '')}".strip()
        nombre = (f.get("r_tol") or "").strip() or "Hotel"
        nombre = titulo(nombre) if nombre.isupper() else nombre
        if plano(nombre) in ("hotel", "hostal", "pensio", "pension", "hostel"):
            nombre = f"{nombre} · {calle}"
        cp, muni = f.get("codi_postal", ""), f.get("municipi", "")
        i = ident("h", f["n_mero_inscripci"])
        item = lead(id=i, origen="hoteles", nombre=nombre, tipo="hotel", segmento="hosteleria", noticia=not primera, fecha=HOY.isoformat(),
                    zona=DISTRITO.get(cp) or METRO.get(plano(muni), muni), direccion=f"{calle}, {cp} {muni}", cp=cp,
                    porQue=(f"Uno de los últimos hoteles inscritos en el registro de turismo ({f.get('categoria', '')}, {f.get('total_places', '?')} plazas)." if primera
                            else f"Hotel recién inscrito en el registro de turismo ({f.get('categoria', '')}, {f.get('total_places', '?')} plazas). Visto por primera vez el {HOY.strftime('%d/%m/%Y')}."),
                    fuente=["https://analisi.transparenciacatalunya.cat/d/t2h3-cgys"], origenTxt="Registre de Turisme de Catalunya (Generalitat).")
        con_mapa(estado, item, f"{f.get('nom_de_la_via', '')} {f.get('numero', '')}, {cp} {muni}, España")
        if muni == "Barcelona" and item.get("lat") and not (41.32 < item["lat"] < 41.47 and 2.07 < item["lng"] < 2.23):
            del item["lat"], item["lng"]  # the address lookup landed outside the city
        hallados[i] = item
    return list(hallados.values())


# ---------- 4. private neighbourhood garages in Barcelona's census of premises ----------
# The target is garages where people rent or own a space, not large pay-as-you-go car parks. The census has no size or
# ownership field, so the filter works on the name: keep the ones that call themselves a garage, and drop anything that
# reads as public, hourly, operator-run or attached to a shop, hospital, hotel, station or market.
ES_GARAJE = re.compile(r"\b(garatge|garatges|garaje|garajes|garage|garages)\b")
ES_PUBLICO = re.compile(r"\b(public|publico|publica|24h|24 h|24 hores|24 horas|rotacio|rotacion|saba|bsm|b:sm|interparking|indigo|telpark|empark|"
                        r"wesmartpark|parclick|onepark|nn|nunez|bonpreu|mercadona|caprabo|carrefour|lidl|aldi|consum|condis|corte ingles|"
                        r"hospital|clinic|clinica|hotel|centre comercial|centro comercial|mercat|mercado|estacio|estacion|aeroport|fira|illa|"
                        r"auditori|teatre|museu|universitat|campus|port|maremagnum|glories|diagonal mar|arenas|pedralbes centre)\b")


def aparcamientos(estado, previas):
    q = urllib.parse.urlencode({"resource_id": "38babeec-5c47-43d3-84e7-b13a4b89004f", "limit": 1000, "filters": json.dumps({"Nom_Activitat": "Pàrquings i garatges"}),
                                "fields": "ID_Global,Nom_Local,Nom_Via,Num_Policia_Inicial,Nom_Barri,Nom_Districte,Latitud,Longitud"})
    filas = json.loads(baja("https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?" + q, espera=60))["result"]["records"]
    out = []
    for f in filas:
        nombre, calle = (f.get("Nom_Local") or "").strip(), f"{titulo(f.get('Nom_Via'))} {f.get('Num_Policia_Inicial') or ''}".strip()
        n = plano(nombre)
        if not ES_GARAJE.search(n) or ES_PUBLICO.search(n):
            continue
        try:
            lat, lng = round(float(f["Latitud"]), 6), round(float(f["Longitud"]), 6)
        except (TypeError, ValueError, KeyError):
            continue
        out.append(lead(id=ident("a", f["ID_Global"]), origen="aparcamientos", tipo="parking", segmento="garajes", lat=lat, lng=lng,
                        nombre=titulo(nombre), zona=f.get("Nom_Districte", ""), direccion=f"{calle}, {titulo(f.get('Nom_Barri'))}",
                        porQue="Garaje privado de barrio en Barcelona, de los que alquilan o venden plazas. Suele decidir una sola persona.",
                        nota="Clasificado por el nombre: comprueba al pasar que no sea un aparcamiento público de rotación.",
                        fuente=["https://opendata-ajuntament.barcelona.cat/data/ca/dataset/cens-locals-planta-baixa-act-economica"],
                        origenTxt="Cens de locals en planta baixa, Ajuntament de Barcelona (CC BY 4.0)."))
    return out


# ---------- 5. wide garage entrances in L'Hospitalet ----------
def garajes(estado, previas):
    txt = baja("https://dadesobertes.seu-e.cat/dataset/9dbf0375-7784-4f89-af48-b2bcc27f3cb1/resource/8b6b634d-3f43-4fbd-876c-4a67d60da932/download/guals.csv",
               "text/csv", 60).decode("cp1252", "replace")
    filas = list(csv.DictReader(io.StringIO(txt), delimiter=";"))
    ancho = lambda f: float((f.get("LongitudPorta") or "0").replace(",", ".") or 0)
    # Doors of 5 to 7 m: a wide shared garage, not an industrial gate. Street names of 15+ letters are cut off in the data, so skip them.
    barrio = lambda f: (f.get("Barri") or "").strip(' "')
    validas = sorted((f for f in filas if 5 <= ancho(f) <= 7 and len(f.get("NomVia", "")) < 15 and (f.get("NumeroCarrer") or "").strip("0")
                      and barrio(f) and plano(barrio(f)) not in ("no consta", "granvia sud")), key=ancho, reverse=True)
    buenas, por_barrio = [], {}
    for f in validas:  # at most five per neighbourhood, forty in all
        if por_barrio.get(barrio(f), 0) < 5 and len(buenas) < 40:
            por_barrio[barrio(f)] = por_barrio.get(barrio(f), 0) + 1
            buenas.append(f)
    out = []
    for f in buenas:
        num = int(f["NumeroCarrer"])
        calle = f"{f['TipusVia']} {f['NomVia']} {num}".replace("C. ", "Carrer ").replace("Av. ", "Avinguda ").replace("Pl. ", "Plaça ").replace("Rbla. ", "Rambla ")
        item = lead(id=ident("g", f"{f['CodiCarrer']}-{f['NumeroCarrer']}-{f.get('Placa', '')}"), origen="garajes", tipo="garaje", segmento="garajes",
                    nombre=f"Entrada de garaje · {calle}", zona="L'Hospitalet", direccion=f"{calle}, {barrio(f)}, L'Hospitalet de Llobregat",
                    superficie="puerta", porQue=f"Puerta de garaje de {ancho(f):.1f} m de ancho, según el registro de vados de L'Hospitalet. Pasa a verla antes de nada.",
                    fuente=["https://dadesobertes.seu-e.cat/dataset/hospitaletdellobregat-guals"], origenTxt="Guals, Ajuntament de L'Hospitalet (CC BY-ND).")
        out.append(con_mapa(estado, item, f"{f['NomVia']} {num}, L'Hospitalet de Llobregat, España"))
    return out


FUENTES = [("noticias", noticias), ("empresas", empresas), ("hoteles", hoteles), ("aparcamientos", aparcamientos), ("garajes", garajes)]


def main():
    estado = json.loads(ESTADO.read_text(encoding="utf-8")) if ESTADO.exists() else {}
    anterior = json.loads(SALIDA.read_text(encoding="utf-8")).get("leads", []) if SALIDA.exists() else []
    vistos, todos, fallos = estado.setdefault("vistos", {}), [], []
    for nombre, fn in FUENTES:
        previas = [x for x in anterior if x.get("origen") == nombre]
        try:
            leads = fn(estado, previas)
            print(f"{nombre}: {len(leads)}")
        except Exception as e:
            leads = previas
            fallos.append(nombre)
            print(f"{nombre}: FALLO ({type(e).__name__}: {str(e)[:120]}); se conservan {len(previas)} de la última vez")
        for x in leads:
            x["visto"] = vistos.setdefault(x["id"], HOY.isoformat())
        todos += leads
    for k in [k for k in vistos if k not in {x["id"] for x in todos}]:
        del vistos[k]
    estado["ultima"] = HOY.isoformat()
    SALIDA.write_text(json.dumps({"actualizado": HOY.isoformat(), "fallos": fallos, "leads": todos}, ensure_ascii=False, indent=1), encoding="utf-8")
    ESTADO.write_text(json.dumps(estado, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"total: {len(todos)} -> {SALIDA.name}; en el mapa: {sum(1 for x in todos if x.get('lat'))}")
    return 1 if len(fallos) == len(FUENTES) else 0


if __name__ == "__main__":
    sys.exit(main())
