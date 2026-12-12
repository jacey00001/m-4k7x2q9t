/* Murales · clientes — app sin servidor. Todo lo que ella anota se guarda en su teléfono. */
'use strict';

// ---------- utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fecha = (s) => (s ? s.split('-').reverse().join('/') : '');
const deIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };  // «AAAA-MM-DD» como día local, no UTC
const masDias = (n, desde = new Date()) => { const d = new Date(desde); d.setDate(d.getDate() + n); return iso(d); };
const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const cpDe = (s) => (String(s || '').match(/\b08\d{3}\b/) || [''])[0];
const metros = (a, b) => {
  const R = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};

const TIPOS = { admin: 'Administrador de fincas', gremio: 'Gremio o asociación', parking: 'Aparcamiento', promotor: 'Promotora o propietaria',
  restaurante: 'Restaurante o bar', hotel: 'Hotel, hostel o residencia', eix: 'Eje comercial', intermediario: 'Productora de murales',
  estudio: 'Estudio de interiorismo', comunidad: 'Comunidad de propietarios', garaje: 'Entrada de garaje', tienda: 'Tienda o comercio', particular: 'Particular', otro: 'Otro' };
const ETAPAS = { nuevo: 'Nuevo', esperando: 'En seguimiento', solicitud: 'Han contestado', propuesta: 'Propuesta enviada',
  ganado: 'Ganado', perdido: 'Perdido', nocontactar: 'No contactar' };
const COLOR_ETAPA = { nuevo: '', esperando: 'ambar', solicitud: 'verde', propuesta: 'verde', ganado: 'verde', perdido: 'gris', nocontactar: 'rojo' };
const RECOM = { admin: 'Visita la oficina con el dossier', gremio: 'Carta o visita a la gerencia', parking: 'Carta o visita en horario',
  promotor: 'Carta con tu dossier', restaurante: 'Pasa fuera del horario de servicio', hotel: 'Deja el dossier en recepción',
  eix: 'Propón un lote de persianas', intermediario: 'Apúntate con su formulario', estudio: 'Carta o visita al estudio',
  comunidad: 'Habla con el administrador', garaje: 'Pasa a verla y busca al administrador', tienda: 'Pasa en horario de tienda', particular: 'Solo si te contacta', otro: 'Visita en horario' };
const TOQUES = { llamada: ['📞', 'Llamada'], mensaje: ['✉️', 'Email o WhatsApp'], visita: ['🚶', 'Visita en horario'], dossier: ['📄', 'Dejar el dossier'], carta: ['✉️', 'Carta postal'],
  instagram: ['💬', 'Instagram: seguir y comentar'], formulario: ['📝', 'Su formulario para artistas'], dm: ['📨', 'Mensaje directo de Instagram'] };
const SUPERFICIES = { entrada: 'Entrada + rampa', puerta: 'Solo la puerta', persiana: 'Persiana', interior: 'Muro interior', exterior: 'Muro exterior' };
const TAMS = { '<6': 'Menos de 6 m²', '6-12': '6 a 12 m²', '12+': '12 m² o más' };
const CANALES = ['En persona', 'WhatsApp', 'Email', 'Instagram', 'Teléfono', 'Código QR o web', 'Formulario de su web'];

// ---------- almacenamiento en el teléfono (IndexedDB) ----------
const bd = {
  _p: null,
  abrir() {
    return this._p || (this._p = new Promise((ok, mal) => {
      const r = indexedDB.open('murales-clientes', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('fotos'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
    }));
  },
  async op(almacen, modo, fn, otra = true) {
    try {
      const d = await this.abrir();
      return await new Promise((ok, mal) => { const t = d.transaction(almacen, modo); const q = fn(t.objectStore(almacen)); t.oncomplete = () => ok(q && q.result); t.onerror = () => mal(t.error); t.onabort = () => mal(t.error || new Error('abortada')); });
    } catch (e) {
      // iOS a veces pierde la conexión tras mucho rato en segundo plano: se abre otra y se reintenta una vez.
      this._p = null;
      if (otra) return this.op(almacen, modo, fn, false);
      throw e;
    }
  },
  leer: (a, k) => bd.op(a, 'readonly', (s) => s.get(k)),
  guardar: (a, k, v) => bd.op(a, 'readwrite', (s) => s.put(v, k)),
  borrar: (a, k) => bd.op(a, 'readwrite', (s) => s.delete(k)),
  claves: (a) => bd.op(a, 'readonly', (s) => s.getAllKeys()),
  vaciar: (a) => bd.op(a, 'readwrite', (s) => s.clear()),
};

const NUEVO_ESTADO = () => ({
  v: 1, creado: iso(), copia: null,
  ajustes: { nombre: '', whatsapp: '', web: '', instagram: '', email: '',
    oferta: { precio: '1.800', duracion: '3 a 5 días', garantia: 'Retoques incluidos durante 12 meses',
      incluye: 'Boceto sobre una foto de vuestra pared\nBarniz protector\nPresupuesto cerrado y factura con IVA' } },
  leads: {}, propios: {}, murales: [], noContactar: [],
});
let E = NUEVO_ESTADO();
let CATALOGO = [];
let DATOS_FECHA = '', SEMILLA_FECHA = '';
const fotos = {};
let SIN_LEER = false;  // si no se pudo leer lo guardado, no se escribe encima un estado vacío
function avisoGuardar(t) { if (Date.now() - (avisoGuardar.t || 0) > 20000) { avisoGuardar.t = Date.now(); aviso(t); } }
const guardar = () => {
  if (SIN_LEER) { avisoGuardar('No se puede guardar. Cierra la app y vuelve a abrirla'); return Promise.resolve(false); }
  return bd.guardar('kv', 'estado', E).then(() => true, () => { avisoGuardar('No se pudo guardar. Cierra la app y vuelve a abrirla'); return false; });
};
const mezcla = (g) => { const n = NUEVO_ESTADO(); return { ...n, ...g, ajustes: { ...n.ajustes, ...g.ajustes, oferta: { ...n.ajustes.oferta, ...(g.ajustes || {}).oferta } } }; };

// ---------- leads: catálogo + lo que ella ha anotado ----------
const BASE = () => ({ etapa: 'nuevo', log: [], solicitud: null, seguimientos: 0, proxima: null, personas: [], notas: '', descartado: false });
function lead(id) {
  if (E.propios[id]) return { ...BASE(), ...E.propios[id], propio: !E.propios[id].origen };
  const c = CATALOGO.find((x) => x.id === id);
  return c ? { ...BASE(), ...c, ...(E.leads[id] || {}) } : null;
}
const todos = () => [...CATALOGO.filter((c) => !E.propios[c.id]).map((c) => ({ ...BASE(), ...c, ...(E.leads[c.id] || {}) })), ...Object.values(E.propios).map((p) => ({ ...BASE(), ...p, propio: !p.origen }))];
function cambia(id, fn) {
  const c = CATALOGO.find((x) => x.id === id);
  if (c && c.origen && !E.propios[id]) { const { orden, ...copia } = c; E.propios[id] = { ...BASE(), ...copia }; }
  const o = E.propios[id] || (E.leads[id] = E.leads[id] || {});
  const l = lead(id);
  for (const k of ['log', 'personas']) if (!o[k]) o[k] = [...l[k]];
  fn(o, l);
  guardar();
}
const anota = (o, t, n, extra = {}) => o.log.unshift({ f: iso(), t, n: n || '', ...extra });
// Apunta un contacto. El primero pasa el lead a «Seguimiento»; los siguientes cuentan como seguimientos y mueven la próxima fecha.
function contactoHecho(id, etiqueta, nota = '') {
  const l = lead(id);
  if (!l || bloqueado(l)) return;
  cambia(id, (o) => {
    if (l.etapa === 'nuevo') { anota(o, etiqueta, nota, { primero: true }); o.etapa = 'esperando'; o.seguimientos = 0; o.proxima = masDias(14); }
    else if (l.etapa === 'esperando') { anota(o, 'Seguimiento: ' + etiqueta, nota); o.seguimientos = (l.seguimientos || 0) + 1; o.proxima = masDias(14); }
    else anota(o, etiqueta, nota);
  });
}
const bloqueado = (l) => l.etapa === 'nocontactar' || E.noContactar.some((x) => x.clave === norm(l.nombre));

function muralCerca(l) {
  for (const m of E.murales) {
    if (l.lat && m.lat && metros(l, m) <= 500) return m;
    if (l.cp && m.cp && l.cp === m.cp) return m;
  }
  return null;
}
const esMovil = (t) => /^[67]\d{8}$/.test(String(t || '').replace(/[^\d+]/g, '').replace(/^\+?34/, ''));
function puntua(l) {
  const r = []; const suma = (p, t) => r.push([p, t]);
  if (['admin', 'gremio'].includes(l.tipo)) suma(30, 'Llega a muchos edificios o socios');
  if (l.tipo === 'intermediario') suma(20, 'Invitan a los artistas a apuntarse');
  if (l.solicitud) suma(30, 'Te han contestado');
  if (l.referido) suma(25, 'Recomendación de un cliente');
  if (l.tam === '12+' || l.superficie === 'entrada') suma(20, 'Superficie suficiente para 1.800 €');
  else if (l.tam === '<6' || l.superficie === 'persiana' || (l.superficie === 'puerta' && l.tam)) suma(-40, 'Superficie pequeña para 1.800 €');
  if (l.noticia) suma(20, 'Apertura o reforma reciente');
  if (Number(l.viviendas) >= 40) suma(15, 'Edificio grande con garaje');
  if (l.pintadas) suma(15, 'Tiene pintadas a la vista');
  if (muralCerca(l)) suma(10, 'Cerca de un mural tuyo');
  if (['admin', 'comunidad'].includes(l.tipo) && [1, 2, 3, 9, 10].includes(new Date().getMonth() + 1)) suma(10, 'Buena época: se preparan las juntas');
  if (l.prioridad === 1) suma(10, 'Primera fila de la investigación');
  if (l.tipo === 'particular') suma(-20, 'Particular: solo si te contacta');
  // Facilidad de contacto: cuanto más sabes de cómo llegar a alguien, más fácil es cerrar el encargo.
  if (l.personas.length) suma(12, 'Tienes una persona de contacto');
  else if (l.responsable) suma(8, 'Publican quién es la persona responsable');
  if (l.direccion || l.lat) suma(6, 'Dirección para visitar');
  if (l.telefono) suma(6, 'Tiene teléfono');
  if (esMovil(l.telefono)) suma(6, 'Móvil o WhatsApp');
  if (l.emails && l.emails.length) suma(6, 'Tiene correo');
  if (l.web || l.instagram) suma(3, 'Tiene web o Instagram');
  return { pts: r.reduce((a, x) => a + x[0], 0), razones: r };
}
const porPuntos = (a, b) => puntua(b).pts - puntua(a).pts || (a.orden ?? 9999) - (b.orden ?? 9999) || a.nombre.localeCompare(b.nombre);

// ---------- piezas de interfaz ----------
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(aviso._t); aviso._t = setTimeout(() => (a.hidden = true), 2600); }
function hoja(html) { const h = $('#hoja'); if (h.hidden) hoja.y = window.scrollY; h.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; h.hidden = false; ajustaHoja(); const i = $('input,textarea,select', h); if (i && i.tagName !== 'SELECT') i.focus(); }
// Con el teclado abierto iOS no encoge la ventana: la hoja se ciñe a la parte que se ve, encima del teclado.
function ajustaHoja() {
  const v = window.visualViewport, h = $('#hoja'), a = document.activeElement;
  if (v) { h.style.top = v.offsetTop + 'px'; h.style.height = v.height + 'px'; }
  if (!h.hidden && h.contains(a)) a.scrollIntoView({ block: 'nearest' });  // el campo en el que escribe, siempre a la vista
}
if (window.visualViewport) { visualViewport.addEventListener('resize', ajustaHoja); visualViewport.addEventListener('scroll', ajustaHoja); }
// Con una hoja abierta, la página de detrás no se mueve: solo se desplaza la hoja, y solo si no cabe.
$('#hoja').addEventListener('touchmove', (ev) => {
  const d = $('#hoja > div'), t = ev.target;
  if (t.tagName === 'TEXTAREA' && t.scrollHeight > t.clientHeight) return;  // una nota larga se puede seguir recorriendo con el dedo
  if (!d || !d.contains(t) || d.scrollHeight <= d.clientHeight) ev.preventDefault();
}, { passive: false });
// iOS mueve la página de detrás al abrir el teclado: al cerrar la hoja vuelve a donde estaba.
function cierraHoja() { if (!$('#hoja').hidden) window.scrollTo(0, hoja.y); $('#hoja').hidden = true; $('#hoja').innerHTML = ''; }
function confirma(titulo, texto, boton, alAceptar) {
  hoja(`<h3>${esc(titulo)}</h3><p>${esc(texto)}</p><button class="bt pri" data-a="ok">${esc(boton)}</button><button class="bt sec" data-a="cerrar">Cancelar</button>`);
  hoja._ok = alAceptar;
}
function tarjeta(l) {
  const s = puntua(l);
  const txt = l.etapa === 'nuevo' ? RECOM[l.tipo] : ETAPAS[l.etapa];
  return `<a class="tj" href="#/lead/${esc(l.id)}"><div class="tj-t">${esc(l.nombre)}</div>
    <div class="tj-s">${esc(TIPOS[l.tipo] || '')}${l.zona ? ' · ' + esc(l.zona) : ''}</div>
    ${l.porQue ? `<div class="tj-p">${esc(l.porQue)}</div>` : ''}
    <div class="tj-f"><span class="pl ${COLOR_ETAPA[l.etapa]}">${esc(txt)}</span><span class="pts">${s.pts} puntos</span></div></a>`;
}
const mapa = (l) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.lat ? `${l.lat},${l.lng}` : `${l.nombre} ${l.direccion || ''} Barcelona`)}`;
const calle360 = (l) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${l.lat}%2C${l.lng}`;
const igLimpio = (t) => String(t || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').replace(/[^A-Za-z0-9_.]/g, '');
const igUrl = (l) => `https://www.instagram.com/${encodeURIComponent(igLimpio(l.instagram))}/`;
const telLimpio = (t) => String(t || '').replace(/[^\d+]/g, '');
function waNumero(t) { const n = telLimpio(t).replace(/^\+/, ''); return n.length === 9 ? '34' + n : n; }
function miEnlace() {
  const a = E.ajustes;
  if (a.whatsapp) return `https://wa.me/${waNumero(a.whatsapp)}?text=${encodeURIComponent('Hola, he visto tu dossier de murales y quiero información.')}`;
  return a.web ? (a.web.startsWith('http') ? a.web : 'https://' + a.web) : '';
}

// ---------- pantallas ----------
const V = {};
const ESTRELLA = '<svg class="estrella" viewBox="0 0 24 24" aria-hidden="true"><path fill="#e8c24a" d="M12 0l1.7 10.3L24 12l-10.3 1.7L12 24l-1.7-10.3L0 12l10.3-1.7z"/><path fill="#e8c24a" transform="rotate(45 12 12)" d="M12 6l1 5 5 1-5 1-1 5-1-5-5-1 5-1z"/></svg>';
function banda(titulo, dato = '', clave = 'top') {
  return `<header class="banda b-${clave}"><h1>${ESTRELLA}${esc(titulo)}</h1>${dato ? `<span class="dato">${esc(dato)}</span>` : ''}</header>`;
}

const ACCION = { admin: 'Visita + dossier', gremio: 'Carta o visita', parking: 'Visita', promotor: 'Carta', restaurante: 'Visita',
  hotel: 'Dossier', eix: 'Visita', intermediario: 'Su formulario', estudio: 'Carta o visita', comunidad: 'Vía administrador', garaje: 'Ir a verla', tienda: 'Visita', otro: 'Visita' };
const EN_CURSO = ['esperando', 'solicitud', 'propuesta'];
const paraSeguir = (l) => EN_CURSO.includes(l.etapa) && !!l.proxima && l.proxima <= iso();
const requiereAccion = (l) => l.etapa === 'solicitud' || paraSeguir(l);
const estrella = (l) => `<button class="est${l.fav ? ' on' : ''}" data-a="fav" data-id="${esc(l.id)}" aria-label="${l.fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}">${l.fav ? '★' : '☆'}</button>`;

function filaLead(l) {
  const [txt, color] = l.etapa === 'solicitud' ? ['Responder', 'verde'] : l.etapa === 'propuesta' && !paraSeguir(l) ? ['Propuesta enviada', 'verde']
    : paraSeguir(l) ? ['Toca seguimiento', 'ambar'] : l.etapa === 'esperando' && l.proxima ? ['Seguir el ' + fecha(l.proxima).slice(0, 5), 'gris']
    : l.etapa !== 'nuevo' ? [ETAPAS[l.etapa], COLOR_ETAPA[l.etapa] || 'gris']
    : l.noticia && l.origen ? ['Nuevo', 'ambar'] : [ACCION[l.tipo] || 'Visita', ''];
  return `<div class="f10">${estrella(l)}<a class="cuerpo" href="#/lead/${esc(l.id)}"><b>${esc(l.nombre)}</b>
    <small>${esc(TIPOS[l.tipo] || '')}${l.zona ? ' · ' + esc(l.zona) : ''}</small></a><a class="pl ${color}" href="#/lead/${esc(l.id)}">${esc(txt)}</a></div>`;
}

let SUG = { n: 15, seg: '' };
const SUGS = { '': 'Todas', garajes: 'Garajes', hosteleria: 'Hostelería', otros: 'Otros', nuevo: 'Novedades' };
const enSug = (l) => !SUG.seg || (SUG.seg === 'nuevo' ? !!(l.noticia && l.origen) : SUG.seg === 'otros' ? !['garajes', 'hosteleria'].includes(l.segmento) : l.segmento === SUG.seg);
const porFecha = (a, b) => (a.proxima || '9999').localeCompare(b.proxima || '9999') || porPuntos(a, b);
let FV = 'contactar';

// El embudo: los favoritos sin contactar, lo que está en marcha (se añade solo al apuntar un contacto) y lo cerrado.
function embudo() {
  const ls = todos().filter((l) => !bloqueado(l));
  return { ls, contactar: ls.filter((l) => l.fav && l.etapa === 'nuevo').sort(porPuntos), curso: ls.filter((l) => EN_CURSO.includes(l.etapa)),
    cerrados: ls.filter((l) => ['ganado', 'perdido'].includes(l.etapa)) };
}
const grupo = (titulo, filas) => (filas.length ? `<h2>${titulo} (${filas.length})</h2><div class="lista10">${filas.map(filaLead).join('')}</div>` : '');

V.favoritos = () => {
  const e = embudo(), toca = e.curso.filter(requiereAccion).length;
  const cuenta = (et) => e.ls.filter((l) => l.etapa === et).length;
  const falta = [!E.ajustes.nombre && 'tus datos', !E.murales.length && 'tus murales'].filter(Boolean);
  const diasCopia = E.copia ? Math.floor((Date.now() - new Date(E.copia)) / 864e5) : null;
  const cosas = Object.keys(E.leads).length + Object.keys(E.propios).length + E.murales.length;
  const tocaCopia = (diasCopia === null ? cosas >= 3 : cosas > 0 && diasCopia >= 7) && !(E.copiaLuego && E.copiaLuego > iso());
  const pestana = (k, t, n, punto) => `<button class="seg${FV === k ? ' on' : ''}" data-a="chip" data-g="fv" data-v="${k}">${t}<span>${n}</span>${punto ? '<i class="punto"></i>' : ''}</button>`;
  let cuerpo = '';
  if (FV === 'contactar') {
    const sug = e.ls.filter((l) => !l.fav && l.etapa === 'nuevo' && !l.descartado && l.tipo !== 'particular' && enSug(l)).sort(porPuntos);
    const rutables = e.contactar.filter((l) => l.lat || l.direccion);
    cuerpo = `${e.contactar.length ? `<div class="lista10">${e.contactar.map(filaLead).join('')}</div>
        ${rutables.length >= 2 ? `<button class="bt sec" data-a="ruta" style="margin-top:10px">🧭 Ruta de visitas</button>` : ''}`
        : `<div class="vacio">No tienes favoritos por contactar.<br>Toca ☆ en una sugerencia o en un punto del mapa.</div>`}
      <h2>Sugerencias</h2>
      <p class="peq">Los contactos con más puntos. Toca ☆ para guardarlos en tus favoritos.</p>
      <div class="chips">${Object.entries(SUGS).map(([k, t]) => `<button class="chip${SUG.seg === k ? ' on' : ''}" data-a="chip" data-g="sug" data-v="${k}">${t}</button>`).join('')}</div>
      ${sug.length ? `<div class="lista10">${sug.slice(0, SUG.n).map(filaLead).join('')}</div>` : '<div class="vacio">No hay más sugerencias aquí.</div>'}
      ${sug.length > SUG.n ? `<button class="bt sec" data-a="mas-sug" style="margin-top:10px">Ver más sugerencias (${sug.length - SUG.n})</button>` : ''}`;
  } else if (FV === 'seguimiento') {
    const de = (et) => e.curso.filter((l) => l.etapa === et);
    cuerpo = e.curso.length ? grupo('Han contestado', de('solicitud').sort(porFecha)) + grupo('Propuesta enviada', de('propuesta').sort(porFecha))
        + grupo('Toca seguimiento', de('esperando').filter(paraSeguir).sort(porFecha)) + grupo('Esperando respuesta', de('esperando').filter((l) => !paraSeguir(l)).sort(porFecha))
      : `<div class="vacio">Aquí aparecerán los contactos en cuanto apuntes una visita, un correo o una llamada.</div>`;
  } else {
    cuerpo = e.cerrados.length ? grupo('Ganados', e.cerrados.filter((l) => l.etapa === 'ganado')) + grupo('Perdidos', e.cerrados.filter((l) => l.etapa === 'perdido'))
      : `<div class="vacio">Todavía no has cerrado ningún contacto.</div>`;
  }
  return `${banda('Mis favoritos', '', 'top')}
    <div class="segs">${pestana('contactar', 'Por contactar', e.contactar.length)}${pestana('seguimiento', 'Seguimiento', e.curso.length, toca > 0)}${pestana('cerrados', 'Cerrados', e.cerrados.length)}</div>
    ${tocaCopia ? `<div class="nota copia"><b>Guarda una copia de tus datos.</b> Tus favoritos y notas solo están en este teléfono${diasCopia === null ? '.' : `; la última copia es de hace ${diasCopia} días.`}
      <div class="fila" style="margin-top:10px"><button class="bt pri" data-a="exporta">Guardar copia</button><button class="bt sec" data-a="copia-luego">Ahora no</button></div></div>` : ''}
    <p class="peq embudo">${e.contactar.length} por contactar → ${cuenta('esperando')} esperando → ${cuenta('solicitud')} contestaron → ${cuenta('propuesta')} con propuesta → ${cuenta('ganado')} ganados</p>
    ${cuerpo}
    ${DATOS_FECHA ? `<p class="peq" style="margin-top:14px">Oportunidades actualizadas el ${esc(fecha(DATOS_FECHA))}.</p>` : ''}
    ${falta.length ? `<p class="peq">Para empezar, añade ${falta.join(' y ')} en <a href="#/mas">Más</a>.</p>` : ''}
`;
};
V.semana = V.favoritos;

V.lead = (id) => {
  const l = lead(id);
  if (!l) return `<a class="atras" href="#/mapa">← Volver</a><div class="vacio">Este contacto ya no existe.</div>`;
  const s = puntua(l), bloq = bloqueado(l), hoy = iso();
  const abierto = !!l.solicitud;
  const particular = l.tipo === 'particular';
  const m = muralCerca(l);
  const puedeEscribir = (l.emails && l.emails.length) || esMovil(l.telefono);
  const contactable = !bloq && !(particular && !abierto);
  const plantilla = l.etapa === 'propuesta' ? 'propuesta' : abierto ? 'respuesta' : l.etapa === 'esperando' ? 'recordatorio' : 'consulta';
  const fechaProx = (texto) => `<label for="prox">${texto}</label><input id="prox" type="date" value="${esc(l.proxima || '')}">
    <a class="bt sec" data-a="calendario" href="${esc(urlCalendario(l))}" style="margin-top:8px"${l.proxima ? '' : ' hidden'}>Añadir al calendario</a>`;

  let bloque = '';
  if (bloq) bloque = `<div class="nota rojo">No contactar. Esta organización pidió que no la contactes o la marcaste así. No se puede deshacer.</div>`;
  else if (['ganado', 'perdido'].includes(l.etapa)) {
    bloque = `<div class="nota ${l.etapa === 'ganado' ? 'verde' : 'gris'}">${l.etapa === 'ganado' ? 'Encargo ganado.' : 'Dado por perdido.'}</div>
      <button class="bt sec" data-a="etapa" data-e="esperando">Volver a seguimiento</button>`;
  } else if (abierto) {
    bloque += `<h2>${l.etapa === 'propuesta' ? 'Propuesta enviada' : 'Te han contestado'}</h2><p class="peq">El ${esc(fecha(l.solicitud.f))} por ${esc(l.solicitud.canal)}: ${esc(l.solicitud.nota)}</p>${fechaProx('Próximo paso')}`;
    if (l.etapa === 'solicitud') bloque += `<button class="bt pri" data-a="etapa" data-e="propuesta" style="margin-top:12px">He enviado la propuesta</button>`;
    bloque += `<div class="fila" style="margin-top:8px"><button class="bt sec" data-a="etapa" data-e="ganado">Ganado</button><button class="bt sec" data-a="etapa" data-e="perdido">Perdido</button></div>`;
  } else {
    if (particular) bloque += `<div class="nota">Es un particular: no le contactes tú. Solo puedes responder si te escribe primero (por ejemplo, tras ver tu código QR).</div>`;
    else if (l.tipo === 'garaje') bloque += `<div class="nota">Entrada de garaje: pasa a verla, hazle una foto y busca la placa del administrador en el portal. Si es de una comunidad, el camino es el administrador.</div>`;
    else if (l.tipo === 'comunidad') bloque += `<div class="nota">Comunidad de propietarios: habla con el administrador o deja una carta en sobre cerrado dirigida a la comunidad. Nunca uses el teléfono o el correo personal del presidente.</div>`;
    if (!particular && l.etapa === 'nuevo') {
      bloque += `<h2>Contactar</h2><p class="peq">Recomendado: ${esc(RECOM[l.tipo])}. Cuando lo hayas hecho, apúntalo y pasará a Seguimiento.</p>
        <button class="bt pri" data-a="apunta">Apuntar contacto</button>`;
    } else if (l.etapa === 'esperando') {
      const ult = l.log.find((x) => x.f);
      bloque += `<h2>Seguimiento</h2><p class="peq">Esperando respuesta${ult ? ` desde el ${esc(fecha(ult.f))}` : ''}. Seguimientos hechos: ${l.seguimientos || 0}.</p>
        ${hoy >= (l.proxima || '9999') ? `<div class="nota">Toca hacer seguimiento.</div>` : ''}${fechaProx('Próximo seguimiento')}
        <button class="bt pri" data-a="apunta" style="margin-top:12px">Apuntar seguimiento</button>`;
    }
    bloque += `<button class="bt sec" data-a="solicitud">${particular && l.etapa === 'nuevo' ? 'Me ha escrito' : 'Me han contestado'}</button>`;
    if (l.etapa === 'esperando') bloque += `<button class="bt peligro" data-a="etapa" data-e="perdido">Dar por perdido</button>`;
  }

  // Barra fija para el pulgar: llamar, escribir y cómo llegar, siempre a mano.
  const hueco = (ic, txt) => `<span class="ab off"><span class="ic">${ic}</span>${txt}</span>`;
  const barra = `<div class="barra-accion no-print">
    ${contactable && l.telefono ? `<a class="ab" href="tel:${esc(telLimpio(l.telefono))}" data-a="espera" data-id="${esc(l.id)}" data-canal="Llamada"><span class="ic">📞</span>Llamar</a>` : hueco('📞', 'Llamar')}
    ${contactable && puedeEscribir ? `<a class="ab" href="#/plantilla/${plantilla}/${esc(l.id)}"><span class="ic">✉️</span>Escribir</a>` : hueco('✉️', 'Escribir')}
    <a class="ab" href="${esc(mapa(l))}" target="_blank" rel="noopener"><span class="ic">🧭</span>Cómo llegar</a></div>`;

  return `<a class="atras" href="#" data-a="atras">← Volver</a>
    <div class="cab"><h1>${esc(l.nombre)}</h1>${bloq ? '' : estrella(l)}</div>
    <p class="peq">${esc(TIPOS[l.tipo] || '')}${l.zona ? ' · ' + esc(l.zona) : ''} · <span class="pl ${COLOR_ETAPA[l.etapa]}">${esc(ETAPAS[l.etapa])}</span></p>
    ${l.fotoId && fotos[l.fotoId] ? `<img class="foto" src="${esc(fotos[l.fotoId])}" alt="Foto del lugar">` : ''}
    ${l.porQue ? `<p>${esc(l.porQue)}</p>` : ''}
    ${m ? `<div class="nota verde">Cerca de tu mural «${esc(m.titulo)}». Menciónalo cuando hables con ellos.</div>` : ''}
    <div class="caja"><dl>
      ${l.direccion ? `<dt>Dirección</dt><dd>${esc(l.direccion)}</dd>` : ''}
      ${!bloq && l.telefono ? `<dt>Teléfono</dt><dd>${esc(l.telefono)}</dd>` : ''}
      ${!bloq && l.emails && l.emails.length ? `<dt>Correo</dt><dd>${l.emails.map(esc).join('<br>')}</dd>` : ''}
      ${l.web ? `<dt>Web</dt><dd><a href="${esc(l.web)}" target="_blank" rel="noopener">${esc(l.web.replace(/^https?:\/\//, ''))}</a></dd>` : ''}
      ${l.superficie ? `<dt>Superficie</dt><dd>${esc(SUPERFICIES[l.superficie])}${l.tam ? ' · ' + esc(TAMS[l.tam]) : ''}${l.pintadas ? ' · con pintadas' : ''}</dd>` : ''}
    </dl></div>
    <div class="chips atajos">
      ${l.lat ? `<a class="chip" href="${esc(calle360(l))}" target="_blank" rel="noopener">Ver la calle</a>` : ''}
      ${bloq ? '' : l.instagram ? `<a class="chip" href="${igUrl(l)}" target="_blank" rel="noopener" data-a="espera" data-id="${esc(l.id)}" data-canal="Instagram">Instagram</a>`
        : `<a class="chip" href="https://www.google.com/search?q=${encodeURIComponent(l.nombre + ' Barcelona instagram')}" target="_blank" rel="noopener">Buscar Instagram</a>`}
      <a class="chip" href="https://www.google.com/search?q=${encodeURIComponent(l.nombre + ' Barcelona contacto')}" target="_blank" rel="noopener">Buscar web</a>
    </div>
    ${bloque}
    <h2>Notas</h2>
    <textarea id="notas" placeholder="Horario, con quién hablaste, ideas para el mural">${esc(l.notas)}</textarea>
    <details${l.personas.length ? ' open' : ''}><summary>Personas (${l.personas.length})</summary>
    ${l.personas.length ? `<div class="caja"><ul class="log">${l.personas.map((p, i) => `<li><b>${esc(p.nombre)}</b>${p.cargo ? ' · ' + esc(p.cargo) : ''}<br>${esc(p.contacto || '')}<br><span class="peq">Dato de: ${esc(p.origen)} · ${esc(fecha(p.f))}</span> <a href="#" class="toque" data-a="quita-persona" data-i="${i}">Quitar</a></li>`).join('')}</ul></div>` : ''}
    ${!bloq && l.responsable && !l.personas.length ? `<p class="peq">Su web publica quién es la persona responsable. Mírala en la fuente y añádela aquí cuando hables con ella.</p>` : ''}
    ${bloq ? '' : `<button class="bt sec" data-a="persona">Añadir una persona</button>`}</details>
    <details><summary>Historial (${l.log.length})</summary><div class="caja">${l.log.length ? `<ul class="log">${l.log.map((x) => `<li>${esc(fecha(x.f))} · ${esc(x.t)}${x.n ? '<br><span class="peq">' + esc(x.n) + '</span>' : ''}</li>`).join('')}</ul>` : '<span class="peq">Todavía no has hecho nada con este contacto.</span>'}</div></details>
    <details><summary>Más sobre este contacto</summary>
      <p class="peq">${s.pts} puntos: ${s.razones.map(([p, t]) => esc(t.toLowerCase())).join(', ') || 'sin señales todavía'}.</p>
      ${l.origenTxt ? `<p class="peq">Fuente: ${esc(l.origenTxt)}${l.visto ? ` En tu lista desde el ${esc(fecha(l.visto))}.` : ''}${(l.fuente || []).map((u) => ` <a href="${esc(u)}" target="_blank" rel="noopener">Ver</a>`).join('')}</p>`
        : !l.propio && !bloq ? `<p class="peq">Datos publicados por la propia organización, leídos el ${esc(fecha(SEMILLA_FECHA))}. Compruébalos en su web antes de usarlos.
        ${(l.fuente || []).map((u, i) => ` <a href="${esc(u)}" target="_blank" rel="noopener">Fuente ${i + 1}</a>`).join('')}</p>` : ''}
      ${l.nota && l.origen ? `<p class="peq">${esc(l.nota)}</p>` : ''}
      ${bloq ? '' : `<p class="peq"><a href="#" class="toque" data-a="pon-ig">${l.instagram ? 'Cambiar su Instagram' : 'Añadir su Instagram'}</a></p>
      ${l.etapa === 'nuevo' ? `<button class="bt sec" data-a="descarta">${l.descartado ? 'Volver a mostrar en sugerencias' : 'No me interesa (quitar de sugerencias)'}</button>` : ''}
      <button class="bt peligro" data-a="nocontactar">Me han pedido que no les contacte</button>`}
      ${l.propio ? `<button class="bt peligro" data-a="elimina">Eliminar este contacto</button>` : ''}
    </details>
    <div class="hueco-barra"></div>${barra}`;
};

// ================= 3. seguimiento en el calendario del teléfono (.ics) =================
function textoCalendario(l) {
  const dia = (l.proxima || iso()).replace(/-/g, ''), fin = masDias(1, deIso(l.proxima || iso())).replace(/-/g, '');
  const limpia = (t) => String(t || '').replace(/[\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
  const titulo = (l.etapa === 'propuesta' ? 'Propuesta: ' : l.etapa === 'solicitud' ? 'Responder a ' : 'Seguimiento: ') + l.nombre;
  const detalle = [l.telefono && 'Tel. ' + l.telefono, l.emails && l.emails[0]].filter(Boolean).join('\n');  // sin enlace a la app: desde el Calendario abriría Safari, que no tiene sus datos
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Murales clientes//ES', 'BEGIN:VEVENT', `UID:${l.id}-${dia}@murales`, `DTSTAMP:${dia}T080000Z`,
    `DTSTART;VALUE=DATE:${dia}`, `DTEND;VALUE=DATE:${fin}`, `SUMMARY:${limpia(titulo)}`, detalle ? `DESCRIPTION:${limpia(detalle)}` : '', l.direccion ? `LOCATION:${limpia(l.direccion.split(';')[0])}` : '',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpia(titulo)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  return ics;
}
// El evento se deja en la caché y el service worker lo sirve en «seguimiento.ics» (sin datos del contacto en la dirección).
// iOS solo muestra «Añadir al calendario» si el toque navega a un archivo text/calendar del mismo sitio.
const urlCalendario = (l) => 'seguimiento.ics?d=' + (l.proxima || '').replace(/-/g, '');
function preparaCalendario(l) {
  if (!l || !l.proxima || !window.caches) return Promise.resolve();
  const clave = l.id + '|' + l.proxima + '|' + l.etapa;
  if (preparaCalendario.listo === clave) return Promise.resolve();
  preparaCalendario.listo = null; preparaCalendario.pide = clave;
  const r = new Response(textoCalendario(l), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
  // Solo se da por listo si el service worker lo sirve de verdad: uno antiguo (recién actualizada la app) o ausente daría «no encontrado».
  return caches.open('murales-cal').then((c) => c.put('seguimiento.ics', r)).then(() => fetch('seguimiento.ics?prueba'))
    .then((p) => { if (preparaCalendario.pide === clave && p.ok && (p.headers.get('Content-Type') || '').includes('text/calendar')) preparaCalendario.listo = clave; }, () => {});
}

// ================= 4. ruta de visitas en Google Maps =================
// Ordena las paradas yendo siempre a la más cercana, y deja la última como destino.
function urlRuta(paradas) {
  const con = paradas.filter((l) => l.lat), sin = paradas.filter((l) => !l.lat), orden = [];
  let actual = con.shift();
  while (actual) {
    orden.push(actual);
    con.sort((a, b) => metros(actual, a) - metros(actual, b));
    actual = con.shift();
  }
  const punto = (l) => (l.lat ? `${l.lat},${l.lng}` : `${l.nombre}, ${(l.direccion || '').split(';')[0]}, Barcelona`);
  const todas = [...orden, ...sin].map(punto);
  const destino = todas.pop();
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}${todas.length ? '&waypoints=' + encodeURIComponent(todas.join('|')) : ''}`;
}

// ================= 2. «¿Has contactado?» al volver a la app =================
function espera(id, canal) { try { localStorage.setItem('pendiente', JSON.stringify({ id, canal, t: Date.now() })); } catch (e) { /* sin almacenamiento */ } }
function preguntaPendiente() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem('pendiente') || 'null'); } catch (e) { p = null; }
  if (!p || document.hidden || !$('#hoja').hidden) return;
  const falta = 2500 - (Date.now() - p.t);
  if (falta > 0) { clearTimeout(preguntaPendiente.t); preguntaPendiente.t = setTimeout(preguntaPendiente, falta + 100); return; }  // demasiado pronto: se vuelve a mirar luego
  if (Date.now() - p.t > 6 * 3600e3) return localStorage.removeItem('pendiente');
  const l = lead(p.id);
  if (!l) return;  // la lista aún no ha cargado: se pregunta al terminar inicio()
  localStorage.removeItem('pendiente');
  if (bloqueado(l)) return;
  const pregunta = p.canal === 'Llamada' ? `¿Has hablado con ${l.nombre}?` : p.canal === 'Instagram' ? `¿Has escrito o comentado a ${l.nombre}?` : `¿Has enviado el mensaje a ${l.nombre}?`;
  hoja(`<h3>${esc(pregunta)}</h3><p class="peq">Si lo apuntas, pasará a Seguimiento con fecha para volver a contactar.</p>
    <textarea id="h-nota" placeholder="Qué te han dicho (opcional)"></textarea>
    <button class="bt pri" data-a="pend-ok" data-id="${esc(l.id)}" data-canal="${esc(p.canal)}" style="margin-top:12px">Sí, apúntalo</button>
    ${p.canal === 'Llamada' ? `<button class="bt sec" data-a="pend-nada" data-id="${esc(l.id)}">No contestaron</button>` : ''}
    <button class="bt sec" data-a="cerrar">No</button>`);
}
// Solo se pregunta si de verdad salió de la app (llamada, correo, WhatsApp): si sigue en ella y cambia de pantalla, se olvida.
const pendiente = () => { try { return JSON.parse(localStorage.getItem('pendiente') || 'null'); } catch (e) { return null; } };
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return setTimeout(preguntaPendiente, 500);
  const p = pendiente();
  if (p && !p.fuera) try { localStorage.setItem('pendiente', JSON.stringify({ ...p, fuera: true })); } catch (e) { /* sin almacenamiento */ }
});
window.addEventListener('hashchange', () => { const p = pendiente(); if (p && !p.fuera) localStorage.removeItem('pendiente'); });
window.addEventListener('focus', () => setTimeout(preguntaPendiente, 500));
window.addEventListener('pageshow', () => setTimeout(preguntaPendiente, 800));

let FORM = {};
const chips = (grupo, opciones, valor) => `<div class="chips">${Object.entries(opciones).map(([k, t]) => `<button type="button" class="chip${valor === k ? ' on' : ''}" data-a="chip" data-g="${grupo}" data-v="${esc(k)}">${esc(t)}</button>`).join('')}</div>`;
const interruptor = (clave, texto) => `<button type="button" class="chip${FORM[clave] ? ' on' : ''}" data-a="chip" data-g="${clave}" data-v="1">${esc(texto)}</button>`;

V.calle = () => {
  FORM = { tipo: 'comunidad', superficie: '', tam: '', pintadas: false, noticia: false, referido: false, ...FORM };
  return `${banda('Lo vi en la calle', '', 'calle')}<p class="peq">Una puerta de garaje con pintadas, una pared grande, un local que abre pronto.</p>
    ${FORM.foto ? `<img class="foto" src="${esc(FORM.foto)}" alt="Foto tomada">` : ''}
    <label class="fotozona" for="foto"><span style="font-size:26px">📷</span><span>${FORM.foto ? 'Cambiar la foto' : 'Hacer una foto'}</span></label>
    <input id="foto" type="file" accept="image/*" capture="environment" hidden>
    <button class="bt sec" data-a="ubicacion" type="button">📍 Usar mi ubicación</button>
    <label for="dir">Dirección</label><input id="dir" type="text" value="${esc(FORM.dir || '')}" placeholder="Calle y número" autocomplete="off">
    <label for="nom">Nombre (opcional)</label><input id="nom" type="text" value="${esc(FORM.nom || '')}" placeholder="Garaje de la finca, Bar La Plaça" autocomplete="off">
    <label for="tel">Teléfono o WhatsApp del cartel (opcional)</label><input id="tel" type="tel" value="${esc(FORM.tel || '')}" placeholder="600 000 000" autocomplete="off" inputmode="tel">
    <label for="web">Web (opcional)</label><input id="web" type="text" value="${esc(FORM.web || '')}" placeholder="subar.com" autocomplete="off" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false">
    <label for="ig">Instagram (opcional)</label><input id="ig" type="text" value="${esc(FORM.ig || '')}" placeholder="@usuario" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
    <label>Qué es</label>${chips('tipo', { comunidad: 'Garaje de comunidad', parking: 'Aparcamiento privado', restaurante: 'Restaurante o bar', hotel: 'Hotel', tienda: 'Tienda', particular: 'Casa particular', otro: 'Otro' }, FORM.tipo)}
    <label>Superficie</label>${chips('superficie', SUPERFICIES, FORM.superficie)}
    <label>Tamaño aproximado</label>${chips('tam', TAMS, FORM.tam)}
    <div class="chips">${interruptor('pintadas', 'Con pintadas')}${interruptor('noticia', 'Abre o reforma pronto')}${interruptor('referido', 'Me lo recomendó un cliente')}</div>
    ${FORM.tipo === 'comunidad' ? `<label for="viv">Viviendas aproximadas (opcional)</label><input id="viv" type="number" inputmode="numeric" min="1" value="${esc(FORM.viv || '')}">
      <div class="nota gris">Busca la placa del administrador en el portal o pregunta al conserje, y apúntalo en las notas.</div>` : ''}
    <label for="obs">Notas</label><textarea id="obs" placeholder="Qué has visto, nombre del administrador en la placa">${esc(FORM.obs || '')}</textarea>
    <div id="err" class="err"></div>
    <button class="bt pri" data-a="guarda-calle" type="button">Guardar en favoritos</button>`;
};

let FILTRO = { etapa: '', q: '' };
let MF = { vista: 'mapa', seg: '' }, MAPA = null;
const SEGS = { '': 'Todos', fav: '★ Favoritos', garajes: 'Garajes', hosteleria: 'Hostelería', otros: 'Otros' };
const PINES = {};
const enSeg = (l) => !MF.seg || (MF.seg === 'fav' ? !!l.fav : MF.seg === 'otros' ? !['garajes', 'hosteleria'].includes(l.segmento) : l.segmento === MF.seg);
const COLOR_PIN = (l) => (bloqueado(l) || l.etapa === 'perdido' ? '#b5b5b5' : ['solicitud', 'propuesta', 'ganado'].includes(l.etapa) ? '#17a398' : l.etapa === 'esperando' ? '#dba50f' : l.segmento === 'garajes' ? '#3554d1' : l.segmento === 'hosteleria' ? '#e2581f' : '#555555');

function listaHTML() {
  const q = norm(FILTRO.q), base = todos().filter(enSeg);
  const ls = base.filter((l) => (!FILTRO.etapa || l.etapa === FILTRO.etapa) && (!q || norm([l.nombre, l.zona, TIPOS[l.tipo], SEGS[l.segmento] || 'Otros', l.segmento].join(' ')).includes(q))).sort(porPuntos);
  const cuenta = {}; base.forEach((l) => (cuenta[l.etapa] = (cuenta[l.etapa] || 0) + 1));
  return `<input id="q" type="search" placeholder="Buscar por nombre, zona o tipo" value="${esc(FILTRO.q)}" autocomplete="off">
    <div class="chips" style="margin-top:10px"><button class="chip${!FILTRO.etapa ? ' on' : ''}" data-a="filtro" data-v="">Todas las etapas</button>
    ${Object.entries(ETAPAS).filter(([k]) => cuenta[k]).map(([k, t]) => `<button class="chip${FILTRO.etapa === k ? ' on' : ''}" data-a="filtro" data-v="${k}">${esc(t)} (${cuenta[k]})</button>`).join('')}</div>
    <div id="res">${ls.slice(0, 80).map(tarjeta).join('') || '<div class="vacio">Nada por aquí.</div>'}${ls.length > 80 ? `<p class="peq">Mostrando 80 de ${ls.length}. Usa el buscador.</p>` : ''}</div>`;
}

V.mapa = () => {
  const ls = todos().filter(enSeg), con = ls.filter((l) => l.lat).length;
  return `${banda('Oportunidades', '', 'mapa')}
    <div class="chips" style="margin:8px 0">${Object.entries({ mapa: 'Mapa', lista: 'Lista' }).map(([k, t]) => `<button class="chip${MF.vista === k ? ' on' : ''}" data-a="chip" data-g="mf-vista" data-v="${k}">${t}</button>`).join('')}
    <span style="flex:1"></span>${Object.entries(SEGS).map(([k, t]) => `<button class="chip${MF.seg === k ? ' on' : ''}" data-a="chip" data-g="mf-seg" data-v="${k}">${t}</button>`).join('')}</div>
    ${MF.vista === 'lista' ? listaHTML() : `<div id="mapa"></div>
      <div class="fila" style="margin-top:8px"><button class="bt sec" data-a="cerca">📍 Cerca de mí</button></div>
      <p class="peq"><span class="ley"><span class="pt" style="background:#3554d1"></span>Garajes</span> <span class="ley"><span class="pt" style="background:#e2581f"></span>Hostelería</span> <span class="ley"><span class="pt" style="background:#555"></span>Otros</span> <span class="ley"><span class="pt" style="background:#dba50f"></span>En seguimiento</span> <span class="ley"><span class="pt" style="background:#17a398"></span>Han contestado</span></p>
      <p class="peq">${con} en el mapa. ${ls.length - con ? `Otras ${ls.length - con} no publican dirección: están en la <a href="#" data-a="chip" data-g="mf-vista" data-v="lista">lista</a>.` : ''}</p>`}`;
};
V.lista = () => { MF.vista = 'lista'; return V.mapa(); };

function globo(l) {
  const cab = `<b>${esc(l.nombre)}</b><br>${esc(TIPOS[l.tipo] || '')}${l.aprox ? ' · ubicación aproximada' : ''}`;
  if (bloqueado(l)) return `${cab}<br>No contactar`;
  return `${cab}${l.direccion ? '<br>' + esc(l.direccion.split(';')[0]) : ''}${l.telefono ? '<br>Tel. ' + esc(l.telefono) : ''}${l.emails && l.emails[0] ? '<br>' + esc(l.emails[0]) : ''}
    <br><button class="bt sec fav-globo" data-a="fav" data-id="${esc(l.id)}">${l.fav ? '★ En favoritos' : '☆ Añadir a favoritos'}</button>
    <span class="pl ${COLOR_ETAPA[l.etapa]}">${esc(ETAPAS[l.etapa])}</span>
    <br><a href="#/lead/${esc(l.id)}">Abrir ficha</a> · <a href="https://www.google.com/maps/dir/?api=1&destination=${esc(l.lat + ',' + l.lng)}" target="_blank" rel="noopener">Cómo llegar</a> · <a href="${esc(calle360(l))}" target="_blank" rel="noopener">Ver la calle</a>${l.instagram ? ` · <a href="${igUrl(l)}" target="_blank" rel="noopener">Instagram</a>` : ''}`;
}
const pinMenor = (l) => ['aparcamientos', 'garajes'].includes(l.origen) && l.etapa === 'nuevo' && !l.fav;
const estiloPin = (l) => ({ radius: pinMenor(l) ? 5 : l.fav ? 10 : 9, color: l.fav ? '#e8c24a' : '#fff', weight: l.fav ? 4 : pinMenor(l) ? 1 : 2, fillColor: COLOR_PIN(l), fillOpacity: pinMenor(l) ? 0.7 : 0.95 });
const CDN_MAPA = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
function cargaLeaflet() {
  return cargaLeaflet.p || (cargaLeaflet.p = new Promise((ok, mal) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = CDN_MAPA + 'leaflet.css'; c.crossOrigin = 'anonymous'; document.head.appendChild(c);
    const j = document.createElement('script'); j.src = CDN_MAPA + 'leaflet.js'; j.crossOrigin = 'anonymous';
    j.onload = ok; j.onerror = () => { cargaLeaflet.p = null; mal(new Error('sin mapa')); };
    document.head.appendChild(j);
  }));
}
async function pintaMapa() {
  if (!$('#mapa')) return;
  try { await cargaLeaflet(); } catch (e) { const m = $('#mapa'); if (m) m.outerHTML = '<div class="nota">El mapa necesita conexión a internet. Mientras tanto, usa la lista.</div>'; return; }
  const el = $('#mapa');
  if (!el || MAPA) return;
  MAPA = L.map(el).setView(MF.centro || [41.395, 2.165], MF.zoom || 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(MAPA);
  MAPA.on('moveend', () => { const c = MAPA.getCenter(); MF.centro = [c.lat, c.lng]; MF.zoom = MAPA.getZoom(); });
  MAPA.on('locationfound', (e) => L.circleMarker(e.latlng, { radius: 7, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(MAPA).bindPopup('Estás aquí'));
  MAPA.on('locationerror', () => aviso('No se pudo obtener tu ubicación'));
  // Los garajes del buscador van en pequeño y debajo, para que no tapen a los contactos con datos. Los favoritos llevan borde dorado.
  for (const k in PINES) delete PINES[k];
  for (const l of todos().filter((x) => x.lat && enSeg(x)).sort((a, b) => pinMenor(b) - pinMenor(a) || !!a.fav - !!b.fav))
    PINES[l.id] = L.circleMarker([l.lat, l.lng], estiloPin(l)).addTo(MAPA).bindPopup(() => globo(lead(l.id) || l), { maxWidth: Math.min(260, MAPA.getSize().x - 108), autoPanPaddingTopLeft: [56, 10] });
}

V.murales = () => `<a class="atras" href="#/mas">← Volver</a><h1>Mis murales</h1>
  <p class="peq">Tus trabajos terminados. Aparecen en el dossier y sirven para priorizar contactos cercanos.</p>
  ${E.murales.map((m) => `<div class="caja">${m.fotoId && fotos[m.fotoId] ? `<img class="foto" src="${esc(fotos[m.fotoId])}" alt="">` : ''}<b>${esc(m.titulo)}</b><br><span class="peq">${esc(m.direccion || '')}${m.cliente ? ' · ' + esc(m.cliente) : ''}</span>
    ${m.testimonio ? `<p style="margin-top:6px">«${esc(m.testimonio)}»</p>` : `<p class="peq" style="margin-top:6px">Sin opinión del cliente. <a href="#/plantilla/testimonio">Pídesela</a>.</p>`}
    ${m.admin ? `<div class="nota verde" style="margin:6px 0">Pídele a ${esc(m.admin)} que te presente en otras fincas que administra.</div>` : ''}
    <a href="#" data-a="quita-mural" data-id="${esc(m.id)}" class="peq toque">Quitar</a></div>`).join('') || '<div class="vacio">Aún no has añadido ningún mural.</div>'}
  <a class="bt pri" href="#/mural">Añadir un mural</a>`;

V.mural = () => `<a class="atras" href="#/murales">← Volver</a><h1>Nuevo mural</h1>
  ${FORM.foto ? `<img class="foto" src="${esc(FORM.foto)}" alt="Foto del mural">` : ''}
  <label class="fotozona" for="foto"><span style="font-size:26px">🖼️</span><span>${FORM.foto ? 'Cambiar la foto' : 'Elegir una foto'}</span></label>
  <input id="foto" type="file" accept="image/*" hidden>
  <label for="tit">Título</label><input id="tit" type="text" value="${esc(FORM.tit || '')}" placeholder="Entrada de garaje, c/ Rogent" autocomplete="off">
  <label for="dir">Dirección (con código postal si lo sabes)</label><input id="dir" type="text" value="${esc(FORM.dir || '')}" placeholder="Rogent 60, 08026" autocomplete="off">
  <label for="cli">Cliente</label><input id="cli" type="text" value="${esc(FORM.cli || '')}" placeholder="Comunidad de propietarios, nombre del negocio" autocomplete="off">
  <label for="adm">Administrador de la finca (si lo hay)</label><input id="adm" type="text" value="${esc(FORM.adm || '')}" autocomplete="off">
  <label for="tes">Opinión del cliente (con su permiso)</label><textarea id="tes">${esc(FORM.tes || '')}</textarea>
  <div id="err" class="err"></div><button class="bt pri" data-a="guarda-mural" type="button">Guardar</button>`;

V.mas = () => `${banda('Más', '', 'mas')}
  <a class="tj" href="#/murales"><div class="tj-t">Mis murales</div><div class="tj-s">Tus trabajos terminados y las opiniones de clientes</div></a>
  <a class="tj" href="#/plantillas"><div class="tj-t">Plantillas y cartas</div><div class="tj-s">Mensajes en castellano, catalán e inglés</div></a>
  <a class="tj" href="#/dossier"><div class="tj-t">Dossier para imprimir</div><div class="tj-s">Una hoja con tu oferta y un código QR</div></a>
  <a class="tj" href="#/ajustes"><div class="tj-t">Ajustes y copia de seguridad</div><div class="tj-s">Tus datos, tu oferta y tus copias</div></a>
  <a class="tj" href="#/reglas"><div class="tj-t">Las reglas, en dos minutos</div><div class="tj-s">Qué puedes hacer y qué no al contactar</div></a>`;

V.reglas = () => `<a class="atras" href="#/mas">← Volver</a><h1>Las reglas</h1>
  <div class="nota verde"><b>Siempre puedes:</b> visitar un negocio en su horario, dejar tu dossier si lo aceptan, enviar una carta postal, seguir y comentar en Instagram, y responder a quien te escribe.</div>
  <div class="nota verde"><b>Escribir o llamar para pedir información:</b> pregunta quién lleva estos temas y si puedes enviarles tu trabajo. Un mensaje corto, de uno en uno.</div>
  <div class="nota rojo"><b>Lo que no:</b> enviar precios, ofertas o publicidad por correo o WhatsApp a quien no te los ha pedido. Eso espera a que te contesten.</div>
  <div class="nota"><b>Seguimientos con medida.</b> Deja pasar un par de semanas entre uno y otro, y cierra como perdido lo que no responde.</div>
  <div class="nota"><b>Particulares y presidentes de comunidad:</b> nunca a su teléfono o correo personal. Ve por el administrador o deja una carta dirigida a la comunidad.</div>
  <div class="nota"><b>Si te dicen que no:</b> pulsa «Me han pedido que no les contacte». La app lo recordará siempre.</div>
  <div class="nota gris">Publicidad en papel: no la dejes en portales ni buzones con el aviso «No publicitat», y no pegues nada en puertas o persianas.</div>
  <p class="peq">Esto es un resumen práctico, no asesoramiento legal. Las dudas sobre IVA, cooperativa y permisos, con tu gestor.</p>`;

function rellena(txt, l) {
  const a = E.ajustes, m = l && muralCerca(l);
  const mural = m ? ` Hace poco pinté «${m.titulo}», muy cerca de vosotros.` : '';
  const v = { yo: a.nombre || '[tu nombre]', nombre: l ? l.nombre : '[nombre]', fecha: l && l.solicitud ? fecha(l.solicitud.f) : '[fecha]',
    precio: a.oferta.precio, duracion: a.oferta.duracion, garantia: a.oferta.garantia, web: a.web || '[tu web]',
    ig: a.instagram ? '@' + a.instagram.replace(/^@/, '') : '[tu Instagram]', whatsapp: a.whatsapp || '[tu WhatsApp]', email: a.email || '[tu correo]', mural };
  return txt.replace(/\{(\w+)\}/g, (x, k) => (k in v ? v[k] : x));
}

V.plantillas = () => `<a class="atras" href="#/mas">← Volver</a><h1>Plantillas y cartas</h1>
  <p class="peq">Son borradores: léelos y cámbialos a tu manera antes de usarlos.</p>
  ${Object.entries(PLANTILLAS).map(([k, p]) => `<a class="tj" href="#/plantilla/${k}"><div class="tj-t">${esc(p.titulo)}</div><div class="tj-s">${esc(p.uso)}</div></a>`).join('')}`;

let IDIOMA = 'es';
V.plantilla = (clave, id) => {
  const p = PLANTILLAS[clave], l = id ? lead(id) : null;
  if (!p) return V.plantillas();
  if (!p[IDIOMA]) IDIOMA = 'es';
  const txt = rellena(p[IDIOMA], l);
  const correo = l && l.emails && l.emails[0], wa = l && esMovil(l.telefono);
  return `<a class="atras" href="${l ? '#/lead/' + esc(l.id) : '#/plantillas'}">← Volver</a><h1>${esc(p.titulo)}</h1><p class="peq">${esc(p.uso)}</p>
    ${chips('idioma', Object.fromEntries(Object.entries(IDIOMAS).filter(([k]) => p[k])), IDIOMA)}
    <textarea id="txt" class="alto">${esc(txt)}</textarea>
    ${p.imprimir ? `<button class="bt pri" data-a="imprime-carta">Ver para imprimir</button>` : `<button class="bt pri" data-a="copia">Copiar el texto</button>
      ${l ? `${correo ? `<button class="bt sec" data-a="abre-correo" data-to="${esc(correo)}">Abrir mi correo (${esc(correo)})</button>` : ''}
      ${wa ? `<button class="bt sec" data-a="abre-wa" data-to="${esc(waNumero(l.telefono))}">Abrir WhatsApp</button>` : ''}` : ''}`}
    <p class="peq">La app no envía nada: el mensaje sale siempre de tu correo o tu WhatsApp, de uno en uno.</p>`;
};

V.carta = () => `<div class="no-print"><a class="atras" href="#/plantillas">← Volver</a><button class="bt pri" data-a="imprime">Imprimir o guardar en PDF</button></div>
  <div class="hoja-a4"><div class="carta" contenteditable="true">${esc(V.carta.txt || '')}</div></div>`;

let DOS = { tipo: 'comunidad', idioma: 'es' };
V.dossier = () => {
  const a = E.ajustes, t = DOSSIER[DOS.idioma], seg = t[DOS.tipo], enlace = miEnlace();
  const fs = E.murales.filter((m) => m.fotoId && fotos[m.fotoId]).slice(0, 3);
  const opinion = E.murales.find((m) => m.testimonio);
  const r = (s) => rellena(s, null);
  return `<div class="no-print"><a class="atras" href="#/mas">← Volver</a><h1>Dossier</h1>
    ${chips('dos-tipo', { comunidad: 'Para comunidades', local: 'Para locales' }, DOS.tipo)}${chips('dos-idioma', IDIOMAS, DOS.idioma)}
    ${!a.nombre || !enlace ? `<div class="nota">Rellena tu nombre y tu WhatsApp o web en <a href="#/ajustes">Ajustes</a> para que salgan aquí.</div>` : ''}
    ${!fs.length ? `<div class="nota">Añade fotos en <a href="#/murales">Mis murales</a> para que aparezcan en el dossier.</div>` : ''}
    <button class="bt pri" data-a="imprime">Imprimir o guardar en PDF</button><p class="peq">Puedes tocar cualquier texto de la hoja para cambiarlo antes de imprimir.</p></div>
    <div class="hoja-a4" contenteditable="true"><h1>${esc(a.nombre || '[tu nombre]')}</h1><div class="sub">${esc(t.titulo)} · ${esc(seg.sub)}</div>
      <p>${esc(seg.intro)}</p>
      ${fs.length ? `<div class="fotos" contenteditable="false">${fs.map((m) => `<img src="${esc(fotos[m.fotoId])}" alt="">`).join('')}</div>` : ''}
      <h2>${esc(t.incluye)}</h2><ul>${a.oferta.incluye.split('\n').filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h2>${esc(t.proceso)}</h2><ol>${t.pasos.map((x) => `<li>${esc(r(x))}</li>`).join('')}</ol>
      <h2>${esc(t.precio)}</h2><p>${esc(r(t.precioTxt))}</p>
      <h2>${esc(t.garantia)}</h2><p>${esc(a.oferta.garantia)}.</p>
      ${opinion ? `<p><i>«${esc(opinion.testimonio)}»</i>${opinion.cliente ? ' — ' + esc(opinion.cliente) : ''}</p>` : ''}
      <div class="pie"><div class="qr" id="qr" contenteditable="false"></div><div><b>${esc(t.contacto)}</b><br>${enlace ? esc(t.escanea) + '<br>' : ''}
        ${esc([a.whatsapp, a.email, a.web, a.instagram && '@' + a.instagram.replace(/^@/, '')].filter(Boolean).join(' · '))}</div></div>
      <div class="legal">${esc(t.legal)}</div></div>`;
};

V.ajustes = () => {
  const a = E.ajustes, o = a.oferta;
  const sinCorrector = ' autocapitalize="none" autocorrect="off" spellcheck="false"';
  const extra = { tel: ' inputmode="tel"', email: ' inputmode="email"' + sinCorrector };
  const campo = (id, et, val, tipo = 'text', ph = '', mas = '') => `<label for="${id}">${et}</label><input id="${id}" type="${tipo}" value="${esc(val)}" placeholder="${esc(ph)}" autocomplete="off"${extra[tipo] || mas}>`;
  return `<a class="atras" href="#/mas">← Volver</a><h1>Ajustes</h1>
    <h2>Tus datos</h2>
    ${campo('a-nombre', 'Tu nombre o nombre artístico', a.nombre)}${campo('a-whatsapp', 'Tu WhatsApp', a.whatsapp, 'tel', '600 000 000')}
    ${campo('a-web', 'Tu web (la página de murales)', a.web, 'text', 'tuweb.com/murales', sinCorrector)}${campo('a-instagram', 'Tu Instagram', a.instagram, 'text', 'usuario', sinCorrector)}${campo('a-email', 'Tu correo', a.email, 'email')}
    <h2>Tu oferta (sale en cartas y dossier)</h2>
    <div class="nota">Revisa estos textos: son una propuesta inicial y tienen que ser lo que tú ofreces de verdad.</div>
    ${campo('o-precio', 'Precio desde (€, sin IVA)', o.precio)}${campo('o-duracion', 'Duración habitual', o.duracion)}${campo('o-garantia', 'Garantía', o.garantia)}
    <label for="o-incluye">Qué incluye (una línea por punto)</label><textarea id="o-incluye">${esc(o.incluye)}</textarea>
    <button class="bt pri" data-a="guarda-ajustes">Guardar ajustes</button>
    <h2>Copia de seguridad</h2>
    <p class="peq">Todo lo que anotas está solo en este teléfono. ${E.copia ? `Última copia: ${fecha(iso(new Date(E.copia)))}.` : 'Aún no has hecho ninguna copia.'} Guarda el archivo en tu correo o en tu nube.</p>
    <button class="bt sec" data-a="exporta">Guardar una copia</button>
    <label class="bt sec" for="importa" style="margin-top:0">Recuperar una copia</label><input id="importa" type="file" accept="application/json,.json" hidden>
    <h2>No contactar (${E.noContactar.length})</h2>
    <div class="caja">${E.noContactar.map((x) => `${esc(x.nombre)} <span class="peq">· ${esc(fecha(x.f))}</span>`).join('<br>') || '<span class="peq">Nadie por ahora.</span>'}</div>
    <button class="bt peligro" data-a="borra-todo">Borrar todos mis datos de este teléfono</button>`;
};

// ---------- navegación ----------
const RUTAS = { favoritos: 'favoritos', semana: 'favoritos', mapa: 'mapa', lista: 'mapa', calle: 'calle' };
function pinta() {
  const [, ruta = 'favoritos', a, b] = location.hash.split('/');
  const vista = V[ruta] || V.favoritos;
  if (pinta.ruta !== location.hash && !['calle', 'mural'].includes(ruta)) FORM = {};
  // Al repintar la misma pantalla, las secciones desplegables siguen abiertas o cerradas como estaban.
  const abiertos = pinta.ruta === location.hash ? [...document.querySelectorAll('#vista details')].map((d) => d.open) : [];
  pinta.ruta = location.hash;
  if (MAPA) { MAPA.remove(); MAPA = null; }
  $('#vista').innerHTML = vista(a && decodeURIComponent(a), b && decodeURIComponent(b));
  document.querySelectorAll('#vista details').forEach((d, i) => { if (i < abiertos.length) d.open = abiertos[i]; });
  // Un contacto (o una plantilla para él) sigue en la pestaña de la que vino.
  if (RUTAS[ruta]) pinta.tab = RUTAS[ruta];
  const tab = ruta === 'lead' || (ruta === 'plantilla' && b) ? pinta.tab || 'favoritos' : RUTAS[ruta] || 'mas';
  document.querySelectorAll('#nav a').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab));
  // Los colores de botones y salpicaduras siguen a la obra de la pestaña en la que está.
  document.documentElement.dataset.obra = { favoritos: 'top', mapa: 'mapa', calle: 'calle' }[tab] || 'mas';
  $('#nav a[data-tab="favoritos"]').classList.toggle('pendiente', todos().some((l) => !bloqueado(l) && requiereAccion(l)));
  document.documentElement.classList.toggle('sin-banda', !$('#vista .banda'));
  document.documentElement.style.setProperty('--alto-nav', $('#nav').offsetHeight + 'px');  // la barra de acciones se apoya justo encima
  if (ruta === 'lead') preparaCalendario(lead(a && decodeURIComponent(a)));
  if (ruta === 'dossier') pintaQR();
  if (ruta === 'mapa' && MF.vista === 'mapa') pintaMapa();
}
function ir(h) { if (location.hash === h) pinta(); else location.hash = h; }
const idActual = () => decodeURIComponent(location.hash.split('/')[2] || '');
const leeForm = () => document.querySelectorAll('#vista input[id]:not([type=file]), #vista textarea[id]').forEach((i) => (FORM[i.id] = i.value));

function pintaQR() {
  const el = $('#qr'), enlace = miEnlace();
  if (!el || !enlace) return;
  const dibuja = () => { try { const q = window.qrcode(0, 'M'); q.addData(enlace); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { el.textContent = ''; } };
  if (window.qrcode) return dibuja();
  if (pintaQR.s) return;  // ya se está cargando
  const s = pintaQR.s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
  s.onload = () => { pintaQR.s = null; pintaQR(); };
  s.onerror = () => { pintaQR.s = null; s.remove(); const q = $('#qr'); if (q) q.innerHTML = '<span class="peq no-print">Sin conexión no se puede crear el código QR.</span>'; };
  document.head.appendChild(s);
}

async function leeFoto(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
    const k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}
async function guardaFoto(dataUrl) { const id = 'f' + Date.now().toString(36); await bd.guardar('fotos', id, dataUrl); fotos[id] = dataUrl; return id; }

// ---------- acciones ----------
const A = {
  cerrar: cierraHoja,
  fav(el) {
    const id = el.dataset.id, antes = lead(id);
    if (!antes || bloqueado(antes)) return;
    cambia(id, (o) => { o.fav = !antes.fav; });
    aviso(antes.fav ? 'Quitado de favoritos' : 'Guardado en favoritos');
    if (MAPA && PINES[id]) { PINES[id].setStyle(estiloPin(lead(id))); if (PINES[id].getPopup()) PINES[id].getPopup().update(); if (!el.classList.contains('fav-globo')) pinta(); }
    else pinta();
  },
  'mas-sug'() { SUG.n += 15; pinta(); },
  espera(el) { espera(el.dataset.id, el.dataset.canal); },
  ruta() {
    const ls = embudo().contactar.filter((l) => l.lat || l.direccion);
    hoja(`<h3>Ruta de visitas</h3><p class="peq">Elige a quién quieres visitar hoy (hasta 9). Se abrirá Google Maps con todas las paradas. Con la app de Google Maps caben 9 paradas; en el navegador, solo 3.</p>
      ${ls.map((l, i) => `<label class="marca"><input type="checkbox" data-id="${esc(l.id)}"${i < 6 ? ' checked' : ''}><span><b>${esc(l.nombre)}</b><small>${esc(l.zona || (l.direccion || '').split(';')[0])}</small></span></label>`).join('')}
      <div id="h-err" class="err"></div>
      <button class="bt pri" data-a="ruta-ok" style="margin-top:12px">Abrir en Google Maps</button><button class="bt sec" data-a="cerrar">Cancelar</button>`);
  },
  'ruta-ok'() {
    const elegidos = [...document.querySelectorAll('#hoja input[type=checkbox]:checked')].map((c) => lead(c.dataset.id)).filter(Boolean);
    if (!elegidos.length) return ($('#h-err').textContent = 'Elige al menos una parada.');
    if (elegidos.length > 9) return ($('#h-err').textContent = 'Como máximo 9 paradas. Quita alguna.');
    window.open(urlRuta(elegidos), '_blank', 'noopener');
    cierraHoja();
  },
  'copia-luego'() { E.copiaLuego = masDias(3); guardar(); pinta(); },
  apunta() {
    const l = lead(idActual());
    const op = ['visita', 'dossier', 'carta', 'llamada', 'mensaje', 'instagram'];
    if (l.tipo === 'intermediario') op.unshift('formulario');
    if (l.instagram && l.tipo !== 'comunidad') op.push('dm');
    hoja(`<h3>¿Qué has hecho?</h3>${op.map((t) => `<button class="bt" data-a="toque" data-t="${t}"><span class="ic">${TOQUES[t][0]}</span>${TOQUES[t][1]}</button>`).join('')}
      <button class="bt sec" data-a="cerrar">Cancelar</button>`);
  },
  'pend-ok'(el) {
    contactoHecho(el.dataset.id, el.dataset.canal, $('#h-nota').value.trim());
    cierraHoja(); pinta(); aviso('Apuntado. Está en Seguimiento');
  },
  'pend-nada'(el) {
    contactoHecho(el.dataset.id, 'Llamada sin respuesta', $('#h-nota').value.trim());
    cambia(el.dataset.id, (o) => { if (o.etapa === 'esperando') o.proxima = masDias(3); });
    cierraHoja(); pinta(); aviso('Apuntado. Vuelve a intentarlo en 3 días');
  },
  calendario(el, ev) {
    const l = lead(idActual());
    if (!l || !l.proxima) return ev.preventDefault();
    const clave = l.id + '|' + l.proxima + '|' + l.etapa;
    if (preparaCalendario.listo === clave) return;  // el enlace abre el .ics que sirve el service worker
    ev.preventDefault();
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) {  // sin service worker (Safari sin instalar): archivo directo
      location.href = URL.createObjectURL(new Blob([textoCalendario(l)], { type: 'text/calendar' })); return;
    }
    preparaCalendario(l).then(() => { if (preparaCalendario.listo === clave) location.href = urlCalendario(l); else aviso('Cierra la app y vuelve a abrirla para añadirlo al calendario'); });
  },

  'pon-ig'() {
    const l = lead(idActual());
    hoja(`<h3>Instagram de ${esc(l.nombre)}</h3><p class="peq">Escribe su usuario o pega el enlace de su perfil.</p>
      <label for="h-ig">Usuario de Instagram</label><input id="h-ig" type="text" value="${esc(l.instagram || '')}" placeholder="@usuario" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
      <button class="bt pri" data-a="pon-ig-ok" data-id="${esc(l.id)}" style="margin-top:12px">Guardar</button><button class="bt sec" data-a="cerrar">Cancelar</button>`);
  },
  'pon-ig-ok'(el) { const v = igLimpio($('#h-ig').value); cambia(el.dataset.id, (o) => (o.instagram = v)); cierraHoja(); pinta(); aviso(v ? 'Instagram guardado' : 'Instagram quitado'); },
  atras() { if (history.length > 1) history.back(); else ir('#/favoritos'); },
  cerca() { if (MAPA) { aviso('Buscando tu ubicación…'); MAPA.locate({ setView: true, maxZoom: 15 }); } else aviso($('#mapa') ? 'El mapa aún está cargando' : 'El mapa no está disponible'); },
  ok() { const f = hoja._ok; cierraHoja(); if (f) f(); },

  toque(el) {
    const t = el.dataset.t, id = idActual();
    hoja(`<h3>${TOQUES[t][1]}</h3><p class="peq">Apunta qué hiciste y con quién hablaste.</p>
      <textarea id="h-nota" placeholder="Dejé el dossier en recepción; me dijeron que lo verá la responsable de comunidades."></textarea>
      <button class="bt pri" data-a="toque-ok" data-t="${t}" data-id="${esc(id)}">Guardar</button><button class="bt sec" data-a="cerrar">Cancelar</button>`);
  },
  'toque-ok'(el) {
    const id = el.dataset.id, t = el.dataset.t, nota = $('#h-nota').value.trim(), l = lead(id);
    if (bloqueado(l)) return cierraHoja();
    contactoHecho(id, TOQUES[t][1], nota);
    cierraHoja(); pinta(); aviso('Apuntado');
  },
  solicitud() {
    hoja(`<h3>Me han contestado</h3><p class="peq">Apunta qué te han dicho. A partir de aquí puedes enviarles tu propuesta.</p>
      <label for="h-canal">Por dónde</label><select id="h-canal">${CANALES.map((c) => `<option>${c}</option>`).join('')}</select>
      <label for="h-nota">Qué te han dicho o pedido</label><textarea id="h-nota" placeholder="Me pidieron un presupuesto por correo para la entrada del garaje."></textarea>
      <div id="h-err" class="err"></div>
      <button class="bt pri" data-a="solicitud-ok" data-id="${esc(idActual())}">Guardar</button><button class="bt sec" data-a="cerrar">Cancelar</button>`);
  },
  'solicitud-ok'(el) {
    const nota = $('#h-nota').value.trim(), canal = $('#h-canal').value;
    if (nota.length < 5) return ($('#h-err').textContent = 'Escribe qué te han dicho.');
    cambia(el.dataset.id, (o) => { o.solicitud = { f: iso(), canal, nota }; o.etapa = 'solicitud'; o.proxima = masDias(2); anota(o, 'Me contestaron (' + canal + ')', nota); });
    cierraHoja(); pinta(); aviso('Apuntado');
  },
  etapa(el) {
    let e = el.dataset.e;
    const l = lead(idActual()), vuelve = e === 'esperando';
    // Al reabrir un contacto cerrado vuelve a la etapa que tenía: si contestaron, a «Han contestado» o a «Propuesta enviada».
    if (vuelve && l && l.solicitud) e = l.log.some((x) => x.t === ETAPAS.propuesta) ? 'propuesta' : 'solicitud';
    cambia(idActual(), (o) => { o.etapa = e; o.proxima = e === 'propuesta' ? masDias(7) : e === 'solicitud' ? masDias(2) : e === 'esperando' ? masDias(14) : null; anota(o, vuelve ? 'Vuelve a seguimiento' : ETAPAS[e]); });
    pinta(); aviso(ETAPAS[e]);
  },
  descarta() { cambia(idActual(), (o, l) => (o.descartado = !l.descartado)); pinta(); },
  nocontactar() {
    const id = idActual(), l = lead(id);
    confirma('No contactar', `No volverás a ver acciones de contacto para «${l.nombre}». No se puede deshacer.`, 'Sí, no contactar', () => {
      E.noContactar.push({ clave: norm(l.nombre), nombre: l.nombre, f: iso() });
      cambia(id, (o) => { o.etapa = 'nocontactar'; o.personas = []; anota(o, 'No contactar'); });
      pinta();
    });
  },
  elimina() {
    const id = idActual(), l = lead(id);
    confirma('Eliminar', `Se borrará «${l.nombre}» y su historial.`, 'Eliminar', async () => {
      if (l.fotoId) { try { await bd.borrar('fotos', l.fotoId); } catch (e) { return aviso('No se pudo borrar. Cierra la app y vuelve a abrirla'); } delete fotos[l.fotoId]; }
      delete E.propios[id]; guardar(); ir('#/favoritos');
    });
  },
  persona() {
    hoja(`<h3>Añadir una persona</h3><p class="peq">Solo personas con las que has hablado o cuyo cargo es público.</p>
      <label for="p-nombre">Nombre</label><input id="p-nombre" type="text" autocomplete="off">
      <label for="p-cargo">Cargo</label><input id="p-cargo" type="text" autocomplete="off" placeholder="Responsable de comunidades">
      <label for="p-contacto">Contacto de trabajo</label><input id="p-contacto" type="text" autocomplete="off">
      <label for="p-origen">De dónde sale este dato</label><input id="p-origen" type="text" autocomplete="off" placeholder="Me dio su tarjeta en la oficina">
      <div id="h-err" class="err"></div>
      <button class="bt pri" data-a="persona-ok" data-id="${esc(idActual())}">Guardar</button><button class="bt sec" data-a="cerrar">Cancelar</button>`);
  },
  'persona-ok'(el) {
    const v = (i) => $('#' + i).value.trim();
    if (!v('p-nombre') || !v('p-origen')) return ($('#h-err').textContent = 'Hace falta el nombre y de dónde sale el dato.');
    cambia(el.dataset.id, (o) => o.personas.push({ nombre: v('p-nombre'), cargo: v('p-cargo'), contacto: v('p-contacto'), origen: v('p-origen'), f: iso() }));
    cierraHoja(); pinta();
  },
  'quita-persona'(el) { cambia(idActual(), (o) => o.personas.splice(Number(el.dataset.i), 1)); pinta(); },

  chip(el) {
    const g = el.dataset.g, v = el.dataset.v;
    if (g === 'idioma') { IDIOMA = v; return pinta(); }
    if (g === 'dos-tipo') { DOS.tipo = v; return pinta(); }
    if (g === 'dos-idioma') { DOS.idioma = v; return pinta(); }
    if (g === 'mf-vista') { MF.vista = v; return ir('#/mapa'); }
    if (g === 'mf-seg') { MF.seg = v; return pinta(); }
    if (g === 'sug') { SUG.seg = v; SUG.n = 15; return pinta(); }
    if (g === 'fv') { FV = v; return pinta(); }
    leeForm();
    FORM[g] = ['pintadas', 'noticia', 'referido'].includes(g) ? !FORM[g] : FORM[g] === v ? '' : v;
    pinta();
  },
  ubicacion() {
    if (!navigator.geolocation) return aviso('Este teléfono no da la ubicación');
    leeForm(); aviso('Buscando tu ubicación…');
    const dirAntes = FORM.dir;
    navigator.geolocation.getCurrentPosition(async (p) => {
      if (!location.hash.startsWith('#/calle')) return;
      const lat = +p.coords.latitude.toFixed(6), lng = +p.coords.longitude.toFixed(6);
      let dir = '', zona = '';
      const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), 6000);
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es`, { signal: ctl.signal });
        const d = (await r.json()).address || {};
        if (d.road) dir = [d.road, d.house_number].filter(Boolean).join(' ') + (d.postcode ? ', ' + d.postcode : '');
        zona = d.city_district || d.suburb || d.town || d.city || '';
      } catch (e) { /* sin red o tarda demasiado: se queda con las coordenadas */ }
      clearTimeout(reloj);
      if (!location.hash.startsWith('#/calle')) return;
      leeForm();  // lo que haya escrito mientras tanto no se pierde
      FORM.lat = lat; FORM.lng = lng; if (zona) FORM.zona = zona;
      if (dir && (FORM.dir || '') === (dirAntes || '')) FORM.dir = dir;
      pinta(); aviso(FORM.dir ? 'Ubicación añadida' : 'Ubicación guardada; escribe la dirección');
    }, () => aviso('No se pudo obtener la ubicación'), { enableHighAccuracy: true, timeout: 10000 });
  },
  async 'guarda-calle'() {
    leeForm();
    const dir = (FORM.dir || '').trim(), nom = (FORM.nom || '').trim();
    if (!dir && !nom) return ($('#err').textContent = 'Escribe al menos la dirección o un nombre.');
    const nombre = nom || (FORM.tipo === 'comunidad' ? 'Garaje · ' : '') + dir;
    if (E.noContactar.some((x) => x.clave === norm(nombre))) return ($('#err').textContent = 'Está en tu lista de No contactar.');
    // La web se guarda como enlace completo; si no parece una dirección web, no se guarda nada y se avisa.
    let web = (FORM.web || '').trim();
    if (web && !/^https?:\/\//i.test(web)) web = 'https://' + web;
    if (web && !/^https?:\/\/[^\s/?#:@]+\.[^\s/?#:@]+(:\d+)?([/?#]\S*)?$/i.test(web)) return ($('#err').textContent = 'La web no parece correcta. Corrígela o déjala vacía.');
    let fotoId = null;
    if (FORM.foto) try { fotoId = await guardaFoto(FORM.foto); } catch (e) { return aviso('No se pudo guardar la foto. Vuelve a intentarlo'); }
    const id = 'p-' + Date.now().toString(36);
    const seg = ['restaurante', 'hotel'].includes(FORM.tipo) ? 'hosteleria' : FORM.tipo === 'tienda' ? 'comercio' : 'garajes';
    E.propios[id] = { ...BASE(), id, nombre, tipo: FORM.tipo, segmento: seg, zona: FORM.zona || '', direccion: dir, cp: cpDe(dir), telefono: (FORM.tel || '').trim(), web, instagram: igLimpio(FORM.ig), lat: FORM.lat, lng: FORM.lng,
      superficie: FORM.superficie, tam: FORM.tam, pintadas: !!FORM.pintadas, noticia: !!FORM.noticia, referido: !!FORM.referido, viviendas: FORM.viv || '',
      notas: FORM.obs || '', fotoId, creado: iso(), fav: true };
    // «Volver» desde el contacto nuevo lleva a Favoritos, no al formulario vacío de Calle.
    guardar(); FORM = {}; history.replaceState(null, '', '#/favoritos'); location.hash = '#/lead/' + id; aviso('Guardado en favoritos');
  },
  async 'guarda-mural'() {
    leeForm();
    if (!(FORM.tit || '').trim()) return ($('#err').textContent = 'Ponle un título.');
    let fotoId = null;
    if (FORM.foto) try { fotoId = await guardaFoto(FORM.foto); } catch (e) { return aviso('No se pudo guardar la foto. Vuelve a intentarlo'); }
    E.murales.push({ id: 'm' + Date.now().toString(36), titulo: FORM.tit.trim(), direccion: (FORM.dir || '').trim(), cp: cpDe(FORM.dir), cliente: (FORM.cli || '').trim(),
      admin: (FORM.adm || '').trim(), testimonio: (FORM.tes || '').trim(), fotoId, f: iso() });
    guardar(); FORM = {}; ir('#/murales'); aviso('Mural añadido');
  },
  'quita-mural'(el) {
    const m = E.murales.find((x) => x.id === el.dataset.id);
    confirma('Quitar mural', `Se quitará «${m.titulo}» de tu lista.`, 'Quitar', async () => {
      if (m.fotoId) { try { await bd.borrar('fotos', m.fotoId); } catch (e) { return aviso('No se pudo quitar. Cierra la app y vuelve a abrirla'); } delete fotos[m.fotoId]; }
      E.murales = E.murales.filter((x) => x !== m); guardar(); pinta();
    });
  },
  filtro(el) { FILTRO.etapa = el.dataset.v; pinta(); },

  async copia() { try { await navigator.clipboard.writeText($('#txt').value); aviso('Texto copiado'); } catch (e) { $('#txt').select(); aviso('Selecciona y copia el texto'); } },
  registra(tipo) { const id = idActual.de(); if (id) espera(id, tipo); },
  'abre-correo'(el) { A.registra('Email'); location.href = `mailto:${el.dataset.to}?subject=${encodeURIComponent(location.hash.includes('/consulta/') ? 'Consulta' : 'Información sobre el mural')}&body=${encodeURIComponent($('#txt').value)}`; },
  'abre-wa'(el) { A.registra('WhatsApp'); window.open(`https://wa.me/${el.dataset.to}?text=${encodeURIComponent($('#txt').value)}`, '_blank', 'noopener'); },
  'imprime-carta'() { V.carta.txt = $('#txt').value; ir('#/carta'); },
  imprime() {
    // Desde el icono de la pantalla de inicio, iOS no abre la impresión y window.print() no hace nada.
    let abierta = false;
    const marca = () => { abierta = true; };
    window.addEventListener('beforeprint', marca, { once: true });
    window.print();
    setTimeout(() => {
      window.removeEventListener('beforeprint', marca);
      if (!abierta) hoja(`<h3>No se puede imprimir desde aquí</h3><p>El iPhone no deja imprimir desde una app abierta con el icono de la pantalla de inicio.</p>
        <p>De momento, haz una captura de pantalla de la hoja para enviarla.</p><button class="bt sec" data-a="cerrar">Entendido</button>`);
    }, 700);
  },

  'guarda-ajustes'() {
    const v = (i) => $('#' + i).value.trim(), a = E.ajustes;
    Object.assign(a, { nombre: v('a-nombre'), whatsapp: v('a-whatsapp'), web: v('a-web'), instagram: v('a-instagram').replace(/^@/, ''), email: v('a-email') });
    Object.assign(a.oferta, { precio: v('o-precio') || '1.800', duracion: v('o-duracion'), garantia: v('o-garantia').replace(/\.$/, ''), incluye: $('#o-incluye').value.trim() });
    guardar(); pinta(); aviso('Ajustes guardados');
  },
  async exporta() {
    const ahora = new Date().toISOString();
    const archivo = new File([JSON.stringify({ app: 'murales-clientes', estado: { ...E, copia: ahora, copiaLuego: null }, fotos })], `murales-copia-${iso()}.json`, { type: 'application/json' });
    let compartido = false;
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo] }); compartido = true; } catch (e) { if (e && e.name === 'AbortError') return; }  // cancelado: todo queda como estaba
    }
    if (compartido) { E.copia = ahora; E.copiaLuego = null; if (await guardar()) aviso('Copia guardada'); pinta(); return; }
    // Sin hoja de compartir no se sabe si el archivo se guardó: no se da la copia por hecha.
    const a = document.createElement('a'); a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    aviso('Comprueba que la copia está en Archivos > Descargas');
  },
  'borra-todo'() {
    confirma('Borrar todo', 'Se borrarán tus notas, fotos y contactos de este teléfono. La lista de No contactar también. No se puede deshacer.', 'Borrar todo', async () => {
      await bd.vaciar('kv'); await bd.vaciar('fotos'); E = NUEVO_ESTADO(); try { localStorage.removeItem('pendiente'); } catch (e) { /* sin almacenamiento */ } for (const k in fotos) delete fotos[k]; ir('#/favoritos'); aviso('Datos borrados');
    });
  },
};
idActual.de = () => decodeURIComponent(location.hash.split('/')[3] || '');

document.addEventListener('click', (ev) => {
  if (ev.target.id === 'hoja') return cierraHoja();
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  if (el.tagName === 'A' && el.getAttribute('href') === '#') ev.preventDefault();
  const f = A[el.dataset.a];
  if (f) f(el, ev);
});
document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.id === 'prox' && location.hash.startsWith('#/lead/')) {
    cambia(idActual(), (o) => (o.proxima = t.value || null)); aviso(t.value ? 'Fecha guardada' : 'Sin fecha');
    const c = $('[data-a="calendario"]'), l = lead(idActual());
    if (c && l) { c.href = urlCalendario(l); c.hidden = !l.proxima; preparaCalendario(l); }  // el botón sigue a la fecha nueva sin repintar la página
    return;
  }
  if (t.id === 'foto' && t.files[0]) { leeForm(); try { FORM.foto = await leeFoto(t.files[0]); } catch (e) { aviso('No se pudo leer la foto'); } pinta(); }
  if (t.id === 'importa' && t.files[0]) {
    try {
      const d = JSON.parse(await t.files[0].text());
      if (d.app !== 'murales-clientes' || !d.estado) throw new Error('formato');
      confirma('Recuperar copia', 'Se sustituirá todo lo que hay ahora en este teléfono por el contenido de la copia.', 'Recuperar', async () => {
        E = mezcla(d.estado);
        if (!(await guardar())) return aviso('No se pudo recuperar la copia. Cierra la app y vuelve a abrirla');
        // Primero se escriben las fotos nuevas; después se quitan las que no están en la copia.
        const nuevas = d.fotos || {};
        let bien = true;
        try {
          for (const [k, v] of Object.entries(nuevas)) await bd.guardar('fotos', k, v);
          for (const k of await bd.claves('fotos')) if (!(k in nuevas)) await bd.borrar('fotos', k);
        } catch (e) { bien = false; }
        for (const k in fotos) delete fotos[k];
        Object.assign(fotos, nuevas);
        ir('#/favoritos'); aviso(bien ? 'Copia recuperada' : 'No se pudieron guardar todas las fotos. Vuelve a recuperar la copia');
      });
    } catch (e) { aviso('Ese archivo no es una copia válida'); }
    t.value = '';
  }
});
document.addEventListener('focusout', (ev) => {
  if (ev.target.id === 'notas' && location.hash.startsWith('#/lead/')) { const v = ev.target.value, l = lead(idActual()); if (l && v !== l.notas) cambia(idActual(), (o) => (o.notas = v)); }
  if (ev.target.id === 'prox' && location.hash.startsWith('#/lead/')) pinta();  // al cerrar el selector de fecha, la página y el punto de la pestaña se ponen al día
});
// Al tocar el buscador de la lista, sube arriba del todo para que los resultados se vean entre él y el teclado.
document.addEventListener('focusin', (ev) => {
  if (ev.target.id !== 'q') return;
  const sube = () => document.activeElement === ev.target && window.scrollTo(0, window.scrollY + ev.target.getBoundingClientRect().top - parseFloat(getComputedStyle($('#vista')).paddingTop) + 8);
  sube();  // y otra vez cuando el teclado ya está abierto, porque iOS a veces centra el campo
  if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(sube, 0), { once: true });
});
document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'q') return;
  FILTRO.q = ev.target.value;
  const tmp = document.createElement('div'); tmp.innerHTML = listaHTML();
  $('#res').innerHTML = $('#res', tmp).innerHTML;
});
// Al volver atrás (entrada del historial ya vista) se recupera la posición; al ir a una pantalla nueva, arriba.
const POS = {};
window.addEventListener('hashchange', () => {
  POS[pinta.ruta] = window.scrollY;
  const vuelta = !!(history.state && history.state.vista);
  if (!vuelta) history.replaceState({ vista: 1 }, '');
  cierraHoja(); pinta(); window.scrollTo(0, vuelta ? POS[location.hash] || 0 : 0);
});

// ---------- arranque ----------
function limpiaAntiguos() {
  const limite = masDias(-365);
  let cambio = false;
  for (const o of [...Object.values(E.leads), ...Object.values(E.propios)]) {
    if (!o.solicitud && o.personas && o.personas.some((p) => p.f < limite)) { o.personas = o.personas.filter((p) => p.f >= limite); cambio = true; }
  }
  if (cambio) guardar();
}
async function carga(url) { try { const r = await fetch(url, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; } }

(async function inicio() {
  let leido = false;
  try {
    const g = await bd.leer('kv', 'estado'); leido = true;
    if (g) E = mezcla(g);
    for (const k of await bd.claves('fotos')) fotos[k] = await bd.leer('fotos', k);
  } catch (e) { SIN_LEER = !leido; aviso('No se pudo abrir el almacenamiento del teléfono. Cierra la app y vuelve a abrirla'); }
  const [semilla, senales] = await Promise.all([carga('data/semilla.json'), carga('data/senales.json')]);
  CATALOGO = [...((semilla && semilla.leads) || []), ...((senales && senales.leads) || [])];
  CATALOGO.forEach((c, i) => (c.orden = i));
  DATOS_FECHA = (senales && senales.actualizado) || (semilla && semilla.actualizado) || '';
  SEMILLA_FECHA = (semilla && semilla.actualizado) || '';
  limpiaAntiguos();
  if (!location.hash) history.replaceState({ vista: 1 }, '', '#/favoritos');  // sin «hashchange», que cerraría la pregunta «¿Has contactado?»
  if (!history.state) history.replaceState({ vista: 1 }, '');
  pinta();
  preguntaPendiente();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
