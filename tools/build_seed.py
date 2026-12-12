"""Builds app/data/semilla.json (organisations only, no named people) from the research report tables.
Run:  python tools/build_seed.py
"""
import json, re, unicodedata
from pathlib import Path

root = Path(__file__).resolve().parent.parent
lines = (root / "reports" / "Barcelona mural client targeting.md").read_text(encoding="utf-8").splitlines()

TABLES = [(93, None), (137, "admin"), (160, "admin"), (182, None), (203, "restaurante"),
          (222, "hotel"), (240, "eix"), (281, "intermediario")]

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}")
LINK = re.compile(r"\[([^\]]*)\]\((https?://[^)]+)\)")
PHONE = re.compile(r"(?:\(?\+34\)?\s*)?\d[\d\s]{7,12}\d")
PERSONAL = {"amanaia@bmurals.com", "xballaz@bmurals.com", "jv@jjfinques.es", "info@contornourbano.com"}
# Large pay-as-you-go car-park operators are left out on purpose: the target is residential and private garages.
DROP = ("Construmat", '"Parking"', "Segova", "Artemural", "Diagonal Mar Centre", "Cruïlla", "Negresco", "B:SM", "Indigo", "Saba", "Interparking")

DISTRITO = {}
for d, cps in {"Ciutat Vella": "01 02 03 39", "Eixample": "07 08 09 10 11 13 15 25 29 36 37",
               "Sants-Montjuïc": "04 14 38 40", "Les Corts": "28", "Sarrià-Sant Gervasi": "06 17 21 22 34",
               "Gràcia": "12 23 24", "Horta-Guinardó": "31 32 35 41", "Nou Barris": "16 33 42",
               "Sant Andreu": "27 30", "Sant Martí": "05 18 19 20 26"}.items():
    for cp in cps.split():
        DISTRITO["080" + cp] = d
CIUDADES = ["L'Hospitalet", "Badalona", "Sant Cugat", "Cornellà", "Santa Coloma", "El Prat", "Esplugues",
            "Viladecans", "Sant Boi", "Castelldefels", "Cerdanyola", "Sant Feliu"]
EIX_ZONA = {"Poblenou": "Sant Martí", "Gran de Gràcia": "Gràcia", "Sants": "Sants-Montjuïc", "Creu Coberta": "Sants-Montjuïc",
            "Sagrada": "Eixample", "Poble-sec": "Sants-Montjuïc", "Sant Martí": "Sant Martí", "Maragall": "Horta-Guinardó",
            "Nou Barris": "Nou Barris", "Sarrià": "Sarrià-Sant Gervasi", "Eixample": "Eixample", "Encants": "Sant Martí",
            "Santa Caterina": "Ciutat Vella", "Sant Andreu": "Sant Andreu", "Sant Antoni": "Eixample",
            "Raval": "Ciutat Vella", "Clot": "Sant Martí", "Fabra": "Sant Andreu", "Sant Gervasi": "Sarrià-Sant Gervasi",
            "Horta": "Horta-Guinardó", "Marina": "Sants-Montjuïc"}

# keyword -> (tipo, segmento)
CLASES = [
    (("Gremi de Garatges", "CAFBL", "Revista Consell", "Cambra", "Gremi d'Empreses de Pintura", "APCE"), ("gremio", "garajes")),
    (("Finques", "Fincas", "Balsells", "Marfin", "Solfinc", "Comunitats BCN"), ("admin", "garajes")),
    (("Grup NN", "Metrovacesa", "Renta Corporación", "Aedas", "Vía Célere"), ("promotor", "garajes")),
    (("Rebobinart", "Pintalis", "Street Art", "B-Murals"), ("intermediario", "intermediarios")),
    (("Barcelona Creativity", "Barcelona Oberta", "Barcelona Comerç"), ("gremio", "comercio")),
    (("Gremi de Restauració", "Gremi d'Hotels"), ("gremio", "hosteleria")),
    (("Yurbban", "Almanac", "MEININGER", "Pulitzer"), ("hotel", "hosteleria")),
    (("Isabella", "Flax", "Varela"), ("restaurante", "hosteleria")),
    (("Equipo Creativo", "Quintana", "External Reference", "Coblonal", "Lagranja", "Tarruella", "Toormix", "MOB"), ("estudio", "diseno")),
]
SEG_POR_TIPO = {"admin": "garajes", "restaurante": "hosteleria", "hotel": "hosteleria", "eix": "comercio",
                "intermediario": "intermediarios"}

POR_QUE_TIPO = {
    "admin": "Administrador de fincas: prepara presupuestos y propone proveedores a muchas comunidades.",
    "gremio": "Entidad del sector: una sola gestión puede abrirte la puerta a muchos asociados.",
    "parking": "Operador o propietario de aparcamientos: puertas y rampas a pie de calle.",
    "promotor": "Promotora o propietaria de edificios: vestíbulos, rampas y vallas de obra.",
    "restaurante": "Grupo de restauración con locales cuidados: interesa en aperturas y reformas.",
    "hotel": "Hotel, hostel o residencia: compran murales en aperturas y renovaciones.",
    "eix": "Eje comercial: las persianas se contratan en lote a través de la asociación.",
    "intermediario": "Productora o colectivo que pasa encargos de murales a artistas.",
    "estudio": "Estudio de interiorismo: prescribe murales en locales, hoteles y oficinas.",
}
POR_QUE = {
    "Gremi de Garatges": "Agrupa unos 460 aparcamientos en Barcelona y cerca de 600 en la provincia; casi todos son garajes privados con una sola persona que decide.",
    "CAFBL": "Colegio de administradores de fincas: llega a todos los colegiados. Pregunta por opciones económicas de colaboración.",
    "Revista Consell": "Revista de los administradores colegiados: propón un artículo con fotos de antes y después de una entrada de garaje.",
    "Grup Balsells": "Administra más de 100 comunidades y tiene un departamento de fincas con responsable.",
    "Marfin": "Administra un gran número de comunidades en L'Hospitalet y tiene arquitecta propia.",
    "Fincas Lloreda": "Más de 300 comunidades en Badalona.",
    "Finques Badalona": "Más de 400 comunidades en Badalona (dato propio).",
    "Llunell": "Administradora colegiada en Sant Cugat desde 2004.",
    "Solfinc": "Más de 250 comunidades y 7.000 viviendas; web en catalán, castellano e inglés.",
    "Comunitats BCN": "Cooperativa que administra 160 comunidades.",
    "Finques Feliu": "La cartera más grande encontrada: 1.335 comunidades. Compra centralizada: una sola gestión a nivel de grupo.",
    "Cambra de la Propietat": "Llega a propietarios de edificios enteros (sin junta) y también administra comunidades.",
    "Grup NN": "Promotora y propietaria de edificios con programa de arte propio (NN Wallery): único precedente documentado de murales en persianas y puertas. Los artistas entran por invitación.",
    "Gremi d'Empreses de Pintura": "Pintores que repintan fachadas y garajes: pueden ofrecer tu mural como extra.",
    "Rebobinart": "Red de más de 500 artistas; propone 2 o 3 artistas por encargo de empresa y dirige el programa municipal de persianas.",
    "Pintalis": "Bolsa de encargos gratuita para artistas; el presupuesto de cada anuncio va íntegro al artista.",
    "Street Art Barcelona": "Plataforma que conecta marcas con artistas.",
    "B-Murals": "Registro abierto de artistas para talleres y murales participativos; encaja con la arteterapia.",
    "Barcelona Creativity": "Organiza «Persianes que fan barri» (185 comercios en 2026) y la Barcelona Design Week.",
    "Barcelona Oberta": "Unión de ejes comerciales del centro; tiene responsable de proyectos.",
    "Barcelona Comerç": "Federación de 24 ejes comerciales de barrio con más de 5.000 comercios.",
    "Gremi de Restauració": "Programa de partners y servicio de traspasos: los nuevos dueños reforman el local.",
    "Yurbban": "Operador hotelero de Barcelona con muchos alojamientos en la ciudad.",
    "Almanac": "Tiene una «Art Floor» con artistas locales desde octubre de 2025.",
    "MEININGER": "Abrió en junio de 2026 con lounge, bar y tres terrazas; no se menciona arte.",
    "Pulitzer": "Publica una línea directa de marketing.",
    "Isabella": "Interiores muy decorados y pensados para Instagram; su interiorista acredita a un muralista.",
    "Flax": "Marca de color y naturaleza, cercana a tu temática.",
    "Grupo Varela": "Grupo pequeño llevado por sus dueños, con restaurante de playa en Badalona.",
    "Equipo Creativo": "Dice trabajar con artistas locales; murales en el hotel Palau Fugit.",
    "Quintana": "Acredita un mural de autor en Isabella's Llafranch.",
    "External Reference": "Usa murales y gráfica tipo grafiti en sus proyectos.",
    "Coblonal": "Figuras pintadas a mano en el restaurante Jiribilla (2024).",
    "Lagranja": "Trabajo de ilustrador en una oficina; diseñó oficinas en el 22@.",
    "Tarruella": "Muchos restaurantes y hoteles en su cartera.",
    "Toormix": "Publica un buzón para colaboradores.",
    "MOB": "Coworking con mercado de ilustradores y convocatoria abierta de espacio.",
}

def cells(line):
    return [c.strip() for c in line.strip().strip("|").split(" | ")]

def plain(s):
    s = LINK.sub(lambda m: m.group(1), s)
    return re.sub(r"\*\*|\[[VSU]\]|\[INF\]|\[V/INF\]", "", s).strip()

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:40]

def pick(header, row, *names):
    for i, h in enumerate(header):
        if any(h.lower().startswith(n) for n in names) and i < len(row):
            return row[i]
    return ""

def split_name(raw):
    """'Casa Bonay, Gran Via 700' -> ('Casa Bonay', 'Gran Via 700'); parentheticals go to extra."""
    extra = ""
    m = re.match(r"^(.*?)\s*\((.*)\)\s*(.*)$", raw)
    if m and not raw.startswith("("):
        raw, extra = (m.group(1) + " " + m.group(3)).strip(), m.group(2)
    name, _, addr = raw.partition(", ")
    return name.strip(' "'), addr.strip(), extra

out, seen = [], set()
for start, typ in TABLES:
    header = cells(lines[start - 1])
    i = start + 1
    while i < len(lines) and lines[i].startswith("|"):
        row = cells(lines[i]); i += 1
        m = re.match(r"\*\*(.+?)\*\*(.*)", row[0])
        raw_name, rest = (plain(m.group(1)), plain(m.group(2))) if m else (plain(row[0]), "")
        if any(d in raw_name for d in DROP):
            continue
        name, addr_in_name, extra = split_name(raw_name)
        rest = rest.lstrip(",;: ").strip()
        pm = re.match(r"^\((.*?)\),?\s*(.*)$", rest)
        if pm:
            extra, rest = (extra + " " + pm.group(1)).strip(), pm.group(2)
        addr = rest or plain(pick(header, row, "offices", "location", "address")) or addr_in_name
        email_cell = pick(header, row, "published email", "email")
        phone_cell = pick(header, row, "phone")
        nota = plain(pick(header, row, "why", "size", "notes", "fit", "shutter"))
        src_cell = pick(header, row, "source")
        links = [u for _, u in LINK.findall(src_cell)]
        wcell = plain(pick(header, row, "web", "website"))
        mw = re.search(r"((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:/[^\s,;)]*)?)", wcell)
        web = ("https://" + mw.group(1)) if mw else (re.match(r"https?://[^/]+", links[0]).group(0) if links else "")
        ig = re.search(r"(?<![\w.])@([A-Za-z0-9_.]{3,})", wcell + " " + plain(pick(header, row, "lawful")))
        ig = ig.group(1).rstrip(".") if ig else ""
        if re.search(r"\.(com|es|cat|org)$", ig): ig = ""
        tipo, seg = typ, SEG_POR_TIPO.get(typ)
        if not tipo:
            for keys, (t, s) in CLASES:
                if any(k in raw_name for k in keys):
                    tipo, seg = t, s; break
        if not tipo:
            tipo, seg = "otro", "garajes"
        if tipo == "eix" and not name.lower().startswith("eix"):
            name = "Eix " + name
        cp = re.search(r"\b080\d\d\b", addr)
        zona = DISTRITO.get(cp.group(0), "") if cp else ""
        if not zona:
            for c in CIUDADES:
                if c in addr.split(";")[0] or c in raw_name: zona = c
        if tipo == "eix":
            zona = next((z for k, z in EIX_ZONA.items() if k in name), "")
        por_que = next((v for k, v in POR_QUE.items() if k in raw_name), "")
        if not por_que:
            por_que = POR_QUE_TIPO.get(tipo, "")
            n = re.search(r"([\d.,]+)\+?\s*(?:communities|comunidades)", nota.replace("More than ", "").replace('"', ""))
            if tipo == "admin" and n:
                por_que = f"Administra unas {n.group(1).replace(',', '.')} comunidades (dato propio)."
        tel = PHONE.search(phone_cell)
        persona = plain(pick(header, row, "named person"))
        responsable = bool(persona) and not re.match(r"(?i)^(not published|none|not captured|n/a|—|-)", persona) and "[U]" not in pick(header, row, "named person")
        item = {
            "id": "s-" + slug(name), "nombre": name, "tipo": tipo, "segmento": seg, "zona": zona,
            "direccion": addr, "cp": cp.group(0) if cp else "",
            "emails": [e for e in EMAIL.findall(email_cell) if e not in PERSONAL][:3],
            "telefono": tel.group(0).strip() if tel else "", "web": web, "instagram": ig,
            "porQue": por_que, "nota": (nota + (" — " + extra if extra else "")).strip(" —"),
            "responsable": responsable, "fuente": links[:2], "verificado": (pick(header, row, "tag") or "V").strip() == "V",
            "prioridad": 1 if start == 93 else 2,
        }
        if item["id"] in seen: continue
        seen.add(item["id"]); out.append(item)

dest = root / "app" / "data" / "semilla.json"
json.dump({"actualizado": "2026-12-11", "leads": out}, open(dest, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "organisations ->", dest.name)
from collections import Counter
print(Counter(o["tipo"] for o in out)); print(Counter(o["zona"] or "-" for o in out))
print([o["nombre"] for o in out if o["prioridad"] == 1][:40])
print([ (o["nombre"], o["direccion"][:30]) for o in out if o["tipo"] in ("hotel","restaurante","parking","promotor","otro")])
