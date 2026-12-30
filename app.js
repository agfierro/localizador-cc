/* Localizador de CC, V20. Los planos y los puntos están en datos.js */
(() => {
'use strict';

const D = window.DATOS;
const INCRUSTADO = window.RECURSOS || null;                    // solo en la copia de un único archivo
const ruta = r => (INCRUSTADO && INCRUSTADO[r]) || r;
const EN_RED = /^https?:$/.test(location.protocol) && !INCRUSTADO;
const $ = id => document.getElementById(id);
const app = $('app');
if (!D || !Array.isArray(D.planos)) {
  document.body.textContent = 'No se han podido leer los planos. Revisa que datos.js no tenga ningún error.';
  document.body.style.cssText = 'padding:80px 24px;color:#fff';
  return;
}

/* ---------- Utilidades ---------- */

// Crea elementos sin pasar nunca texto por innerHTML
function h(etiqueta, props, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k.includes('-') || k === 'role') e.setAttribute(k, v);
    else e[k] = v;
  }
  e.append(...hijos.flat().filter(x => x != null && x !== false));
  return e;
}
function svg(dentro, caja = '0 0 24 24') {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="${caja}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dentro}</svg>`;
  return t.content.firstChild;
}
const ICONO = {
  lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5.5 5.5"/>',
  planos: '<path d="m12 3.5 9 4.75-9 4.75-9-4.75z"/><path d="m3.5 12.75 8.5 4.5 8.5-4.5M3.5 16.75l8.5 4.5 8.5-4.5"/>',
  mas: '<path d="M12 4.5v15M4.5 12h15"/>',
  menos: '<path d="M4.5 12h15"/>',
  atras: '<path d="m15 4.5-7.5 7.5 7.5 7.5"/>',
  cerrar: '<path d="m5.5 5.5 13 13M18.5 5.5l-13 13"/>',
  entero: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  puntos: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  hecho: '<path d="m4.5 12.5 5 5 10-11"/>',
  baja: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
};
const icono = n => svg(ICONO[n]);

// Tipos de punto, con el mismo símbolo que llevan dibujado en los planos
const TIPOS = {
  ccc: {corto: 'CCC', uno: 'CCC', varios: 'CCC', color: 'var(--ccc)', palabras: 'ccc centro cableado cuarto comunicaciones rack',
    dibujo: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5" fill="#d3121e" stroke="none"/><path d="M7.5 9.5h9v5h-9z" fill="#fff" stroke="none"/>'},
  sos: {corto: 'SOS', uno: 'teléfono SOS', varios: 'teléfonos SOS', color: 'var(--sos)', palabras: 'telefono sos galeria',
    dibujo: '<g stroke="#007682"><rect x="2.5" y="4" width="19" height="16" rx="1.5"/><path d="M8 4v16"/></g><path d="M11.5 7.5h6.5v4h-6.5z" fill="#007682" stroke="none"/><path d="M4.7 7h1.6v10H4.7z" fill="#007682" stroke="none"/>'},
  ap: {corto: 'AP', uno: 'AP', varios: 'APs', color: 'var(--ap)', palabras: 'ap access point wifi antena',
    dibujo: '<circle cx="12" cy="12" r="9.2" fill="#bdf29f" stroke="#12301b" stroke-width="2" stroke-dasharray="4.9 2.33" stroke-linecap="butt"/><circle cx="12" cy="12" r="2.7" fill="#12301b" stroke="none"/>'},
  nav: {corto: 'Nav. aérea', uno: 'instalación de navegación aérea', varios: 'instalaciones de navegación aérea', color: 'var(--nav)', palabras: 'radioayuda navegacion aerea na baliza',
    dibujo: '<g stroke="#4a3db8"><path d="m8 21.5 4-12.5 4 12.5M9.3 17.5h5.4"/><path d="M7.7 3.3a6.2 6.2 0 0 0 0 8.4M16.3 3.3a6.2 6.2 0 0 1 0 8.4"/></g><circle cx="12" cy="7.5" r="2" fill="#4a3db8" stroke="none"/>'},
  otro: {corto: 'Otro', uno: 'punto', varios: 'puntos', color: 'var(--otro)', palabras: 'otro',
    dibujo: '<path d="M12 3 21 12l-9 9-9-9z" fill="#9a4f07" stroke="none"/><circle cx="12" cy="12" r="2.6" fill="#fff" stroke="none"/>'},
};
const simbolo = t => svg((TIPOS[t] || TIPOS.otro).dibujo);

const llano = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const junto = s => llano(s).replace(/[^a-z0-9]/g, '');
const orden = new Intl.Collator('es', {numeric: true, sensitivity: 'base'}).compare;
const ORDEN_TIPO = {ccc: 0, sos: 1, ap: 2, nav: 3, otro: 4};
const parte = s => s.replace(/_/g, '_\u200b');
// «Intro» sin depender del envío del formulario, que algunas vistas previas bloquean
function alEnviar(form, campo, hacer) {
  form.addEventListener('submit', e => { e.preventDefault(); hacer(); });
  campo.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); hacer(); } });
}
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ---------- Lo que se guarda en este móvil ---------- */

const memoria = {};
function lee(clave, defecto) {
  try { const v = JSON.parse(localStorage.getItem(clave)); return v == null ? defecto : v; }
  catch { return clave in memoria ? memoria[clave] : defecto; }
}
function guarda(clave, valor) {
  memoria[clave] = valor;
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { return false; }
}
const K = {mios: 'localizadorCC.mios', recientes: 'localizadorCC.recientes', ultimo: 'localizadorCC.ultimoPlano', migrado: 'localizadorCC.migrado', puntos: 'localizadorCC.verPuntos'};

/* ---------- Datos ---------- */

const PLANOS = new Map(D.planos.map(p => [p.id, p]));
let mios = lee(K.mios, []).filter(valido);
let puntos = [], porId = new Map();

function valido(m) {
  return m && typeof m.n === 'string' && m.n.trim() && PLANOS.has(m.plano) &&
    [m.x, m.y].every(v => typeof v === 'number' && v >= 0 && v <= 100);
}

function prepara(p) {
  p.j = junto(p.n);
  p.num = (p.n.match(/(\d+)\s*$/) || [])[1] || '';
  const claves = new Set([p.j]);
  const con = (prefijos, resto) => resto && prefijos.forEach(a => claves.add(a + resto));
  if (p.t === 'ccc') con(['ccc', 'cc', 'c'], p.num);
  if (p.t === 'ap') con(['ap', 'wifi', 'antena', 'accesspoint'], p.num);
  if (p.t === 'sos') {
    const s = p.j.replace(/^t(?=tf|\d)/, '');
    con(['t', 'tel', 'telefono', 'sos', 'telefonosos'], s);
    if (/^tf/.test(s)) claves.add(s);                           // «TF1» a secas
  }
  if (p.t === 'nav') {
    llano(p.n).split(/[^a-z0-9]+/).forEach(w => w.length > 2 && claves.add(w));
    if (/^(LLZ|GP)/.test(p.n)) claves.add('ils');
  }
  p.claves = [...claves];
  p.antesJ = p.antes ? junto(p.antes) : '';
  p.texto = llano([p.n, p.plano.nombre, p.plano.detalle, p.plano.grupo, TIPOS[p.t].palabras, p.nota || '', p.mio ? 'mio mios tuyo' : ''].join(' '));
  // Rótulo corto para el plano
  p.rotulo = p.t === 'ap' ? p.n.replace(/^AP-(?=\d)/, '')
    : p.t === 'sos' ? p.n.replace(/^T-(?=TF|\d)/, '')
    : p.t === 'nav' ? (p.n.match(/^(GP\d+|LLZ\d+|GBAS|RIMMS|NDB\/\w+|DVOR \w+|Radar \w+|Emisores|Receptores)/) || [p.n])[0]
    : p.n;
  if (p.rotulo.length > 18) p.rotulo = p.rotulo.slice(0, 17) + '…';
  return p;
}
function monta() {
  puntos = [];
  for (const plano of D.planos)
    for (const [n, x, y, e = {}] of plano.puntos)
      puntos.push(prepara({id: plano.id + '/' + n, clave: n, plano, n, x, y, t: e.tipo || plano.tipo, nota: e.nota, zona: e.zona, antes: e.antes, tambien: PLANOS.has(e.tambien) && e.tambien}));
  for (const m of mios)
    puntos.push(prepara({id: m.plano + '/~' + m.id, clave: '~' + m.id, plano: PLANOS.get(m.plano), n: m.n, x: m.x, y: m.y, t: TIPOS[m.t] ? m.t : 'otro', nota: m.nota, mio: m}));
  porId = new Map(puntos.map(p => [p.id, p]));
  puntos.sort((a, b) => ORDEN_TIPO[a.t] - ORDEN_TIPO[b.t] || orden(a.n, b.n) || orden(a.plano.nombre, b.plano.nombre));
}

// Las versiones V13 a V19 guardaban una copia entera de los planos con lo añadido al final.
// De ahí se rescata solo lo que añadió la persona; lo demás ya viene corregido en datos.js.
function rescata() {
  if (lee(K.migrado, false)) return 0;
  const planoDe = id => PLANOS.has(id) ? id : (id = String(id).replace(/^ap-/, ''), PLANOS.has(id)) ? id
    : ['aa-p00', 'aa-p01', 'ag-p00', 'ag-p01', 'ag-ps1', 'pa-p00'].find(x => id.startsWith(x));
  const vistos = new Set(mios.map(m => m.plano + '|' + junto(m.n) + '|' + m.x + '|' + m.y));
  let nuevos = 0;
  for (let v = 19; v >= 13; v--) {
    let copia = null;
    try { copia = JSON.parse(localStorage.getItem('localizadorCCPWA_V' + v)); } catch { /* nada que rescatar */ }
    if (!Array.isArray(copia)) continue;
    for (const p of copia) {
      const id = p && planoDe(p.id);
      if (!id || !Array.isArray(p.locations)) continue;
      const plano = PLANOS.get(id);
      const deFabrica = new Set(plano.puntos.flatMap(([n, , , e]) => e && e.antes ? [junto(n), junto(e.antes)] : [junto(n)]));
      for (const l of p.locations) {
        if (!l || typeof l.name !== 'string' || !l.name.trim()) continue;
        const j = junto(l.name);
        if (deFabrica.delete(j)) continue;                      // el primero con ese nombre es el de fábrica
        const m = {id: idNuevo(), plano: id, n: l.name.trim().slice(0, 60), x: +l.x, y: +l.y, t: tipoPorNombre(l.name) || plano.tipo};
        const k = id + '|' + j + '|' + m.x + '|' + m.y;
        if (!valido(m) || vistos.has(k)) continue;
        vistos.add(k); mios.push(m); nuevos++;
      }
    }
  }
  if (nuevos) guarda(K.mios, mios);
  guarda(K.migrado, true);
  return nuevos;
}
let serie = 0;
const idNuevo = () => Date.now().toString(36) + (serie++).toString(36);
function tipoPorNombre(n) {
  const j = junto(n);
  return /^(p\d+)?ccc?\d/.test(j) ? 'ccc' : /^ap\d/.test(j) ? 'ap' : /^t(f?\d|tf\d)/.test(j) || /^(sos|tel)/.test(j) ? 'sos' : /^(dvor|vor|ndb|llz|gp\d|ils|gbas|radar)/.test(j) ? 'nav' : '';
}

/* ---------- Buscar ---------- */

const q = $('q');
let filtro = '';
const MAX = 60;

function puntua(p, j, palabras) {
  if (p.claves.includes(j)) return 100;
  if (p.antesJ && p.antesJ === j) return 95;
  if (/^\d+$/.test(j) && p.num && +p.num === +j) return 90;
  if (p.claves.some(k => k.startsWith(j))) return 70;
  if (p.j.includes(j)) return 50;
  if (palabras.length > 1 && palabras.every(w => p.texto.includes(w))) return palabras.some(w => p.num && w === p.num) ? 45 : 40;
  if (j.length > 2 && palabras.length === 1 && p.texto.includes(palabras[0])) return 20;
  return 0;
}
function busca(texto) {
  const j = junto(texto), palabras = llano(texto).split(/[\s,]+/).filter(Boolean);
  if (!j) return {puntos: filtro ? puntos.filter(p => p.t === filtro) : [], planos: [], seguro: []};
  const lista = [];
  for (const p of puntos) {
    if (filtro && p.t !== filtro) continue;
    const s = puntua(p, j, palabras);
    if (s) lista.push([s, p]);
  }
  lista.sort((a, b) => b[0] - a[0]);                            // sort es estable: a igualdad queda el orden natural
  const planos = filtro ? [] : D.planos.filter(p => {
    const n = junto(p.nombre), t = llano(p.nombre + ' ' + p.detalle + ' ' + p.grupo);
    return j.length > 1 && (n.startsWith(j) || (j.length > 2 && n.includes(j)) || (palabras.some(w => w.length > 2) && palabras.every(w => t.includes(w))));
  });
  return {puntos: lista.map(x => x[1]), planos, seguro: lista.filter(x => x[0] >= 90).map(x => x[1])};
}

function filaPunto(p, derecha) {
  return h('button', {type: 'button', class: 'fila', onclick: () => abre(p)},
    simbolo(p.t),
    h('span', {},
      h('span', {class: 'fila-n'}, p.n),
      h('span', {class: 'fila-d'}, p.nota && !p.mio ? `${p.plano.detalle}. ${p.nota}` : p.plano.detalle || p.plano.nombre),
      p.mio && h('span', {class: 'fila-d fila-a'}, 'Añadido por ti'),
      p.antes && h('span', {class: 'fila-d fila-a'}, 'En la V19 salía como ', h('span', {class: 'junto'}, p.antes)),
      p.tambien && h('span', {class: 'fila-d fila-a'}, `También sale en ${parte(PLANOS.get(p.tambien).nombre)}`)),
    derecha || (p.t === 'sos' || p.t === 'nav' ? null : h('span', {class: 'fila-p'}, parte(p.plano.nombre))));
}
function filaPlano(p, alPulsar) {
  return h('button', {type: 'button', class: 'plano', onclick: () => alPulsar(p)},
    h('img', {src: ruta(`miniaturas/${p.id}.webp`), alt: '', width: 96, height: 64, loading: 'lazy', decoding: 'async'}),
    h('span', {}, h('span', {class: 'fila-n'}, parte(p.nombre)), h('span', {class: 'fila-d'}, p.detalle)),
    h('span', {class: 'fila-p'}, cuantos(puntos.filter(x => x.plano === p).length, 'punto', 'puntos')));
}
const titulo = (texto, extra) => h('div', {class: 'titulo'}, h('h2', {}, texto), extra);

function pintaLeyenda() {
  const total = {};
  for (const p of puntos) total[p.t] = (total[p.t] || 0) + 1;
  $('leyenda').replaceChildren(...['ccc', 'sos', 'ap', 'nav'].map(t =>
    h('button', {type: 'button', 'aria-pressed': String(filtro === t), style: `--color:${TIPOS[t].color}`,
      onclick: () => { filtro = filtro === t ? '' : t; pintaLeyenda(); pintaResultados(true); }},
      simbolo(t), h('span', {}, TIPOS[t].corto), h('b', {}, String(total[t] || 0)))));
}

function pintaResultados(arriba) {
  const texto = q.value.trim(), zona = $('resultados');
  $('borrarQ').hidden = !q.value;
  // El símbolo del campo cambia en cuanto se reconoce qué se está escribiendo
  const t = tipoPorNombre(texto) || (/^(ap|ccc?|sos|tf?|dvor)$/.test(junto(texto)) ? {a: 'ap', c: 'ccc', s: 'sos', t: 'sos', d: 'nav'}[junto(texto)[0]] : '') || filtro;
  $('buscaSimbolo').replaceChildren(t ? simbolo(t) : icono('lupa'));

  $('cuenta').textContent = '';
  if (!texto && !filtro) { zona.replaceChildren(...portada()); if (arriba) $('hojaBuscar').scrollTop = 0; return; }

  const r = busca(texto), hijos = [];
  $('cuenta').textContent = r.puntos.length ? cuantos(r.puntos.length, 'punto encontrado', 'puntos encontrados') : 'Sin resultados';
  const deTipo = filtro ? TIPOS[filtro] : null;
  const quitar = filtro && h('button', {type: 'button', class: 'enlace', onclick: () => { filtro = ''; pintaLeyenda(); pintaResultados(true); }}, 'Quitar filtro');
  const nombra = n => deTipo ? cuantos(n, deTipo.uno, deTipo.varios) : cuantos(n, 'punto', 'puntos');
  const lista = (cuales, encabezado) => {
    if (!cuales.length) return;
    const tope = texto ? MAX : cuales.length;
    hijos.push(titulo(encabezado, quitar), ...cuales.slice(0, tope).map(p => filaPunto(p)));
    if (cuales.length > tope) hijos.push(h('p', {class: 'nota'}, `Hay ${cuales.length - tope} más. Escribe algo más para afinar.`));
  };
  if (r.planos.length) {
    // «T2» puede ser el teléfono T-2 o la terminal: primero lo exacto, luego los planos y al final lo demás
    const resto = r.puntos.slice(r.seguro.length);
    lista(r.seguro, nombra(r.seguro.length));
    hijos.push(titulo(cuantos(r.planos.length, 'plano', 'planos')), ...r.planos.map(p => filaPlano(p, x => ir('/plano/' + x.id))));
    lista(resto, r.seguro.length ? cuantos(resto.length, 'punto más', 'puntos más') : nombra(resto.length));
  } else lista(r.puntos, nombra(r.puntos.length));
  if (!hijos.length) {
    hijos.push(h('div', {class: 'nota'},
      h('p', {}, `No hay ${deTipo ? 'ningún ' + (filtro === 'nav' ? 'punto de navegación aérea' : deTipo.uno) : 'ningún punto'} que coincida con «${texto}».`),
      h('p', {}, 'Si existe y falta aquí, puedes añadirlo tú.')),
      h('div', {class: 'acciones'},
        filtro && h('button', {type: 'button', class: 'boton', onclick: () => { filtro = ''; pintaLeyenda(); pintaResultados(true); }}, 'Buscar en todo'),
        h('button', {type: 'button', class: 'boton', onclick: () => ir('/anadir')}, 'Añadir un punto')));
  }
  zona.replaceChildren(...hijos);
  if (arriba) $('hojaBuscar').scrollTop = 0;
}

function portada() {
  const recientes = lee(K.recientes, []).map(id => porId.get(id)).filter(Boolean).slice(0, 8), hijos = [];
  if (recientes.length) {
    hijos.push(titulo('Últimas consultas', h('button', {type: 'button', class: 'enlace', onclick: () => { guarda(K.recientes, []); pintaResultados(); }}, 'Borrar')));
    hijos.push(...recientes.map(p => filaPunto(p)));
  } else {
    hijos.push(titulo('Escribe el código como te salga'),
      h('p', {class: 'nota', style: 'padding-top:0'}, 'Da igual «ccc54», «CCC 54» o solo «54». También puedes buscar por nombre o por plano.'),
      h('div', {class: 'ejemplos'}, ['CCC54', 'TF1', '285', 'DVOR', 'Dique D'].map(e =>
        h('button', {type: 'button', onclick: () => { q.value = e; pintaResultados(true); }}, e))));
  }
  hijos.push(h('div', {class: 'estado', id: 'estado'}), h('div', {class: 'instalar', id: 'instalar'}));
  queueMicrotask(() => { pintaEstado(); pintaInstalar(); });
  return hijos;
}
function recuerda(p) {
  guarda(K.recientes, [p.id, ...lee(K.recientes, []).filter(id => id !== p.id)].slice(0, 8));
}

q.addEventListener('input', () => { if (app.dataset.panel !== 'buscar') ir('/', {cambiar: true, sinFoco: true}); pintaResultados(true); });
q.addEventListener('focus', () => { if (app.dataset.panel !== 'buscar') ir('/', {sinFoco: true}); });
alEnviar($('formBusca'), q, () => {
  const r = busca(q.value.trim());
  const uno = r.planos.length ? null : r.seguro.length === 1 ? r.seguro[0] : !r.seguro.length && r.puntos.length === 1 ? r.puntos[0] : null;
  q.blur();
  if (uno) abre(uno);
  else if (!r.puntos.length && r.planos.length === 1) ir('/plano/' + r.planos[0].id);
});
$('borrarQ').addEventListener('click', () => { q.value = ''; pintaResultados(true); q.focus(); });
$('hojaBuscar').addEventListener('touchmove', () => { if (document.activeElement === q) q.blur(); }, {passive: true});

/* ---------- Planos ---------- */

let eligiendo = false;                                          // se está eligiendo plano para añadir un punto
const ORDEN_GRUPO = ['Terminal 2', 'Terminal 3', 'Parkings', 'Otros edificios', 'Exterior y galerías'];

function pintaPlanos() {
  const alPulsar = p => ir((eligiendo ? '/poner/' : '/plano/') + p.id);
  const hijos = [];
  if (eligiendo) hijos.push(h('div', {class: 'guia'}, 'Elige en qué plano está el punto',
    h('button', {type: 'button', class: 'enlace', onclick: () => { eligiendo = false; ir('/anadir', {cambiar: true}); }}, 'Cancelar')));
  const grupos = [...new Set([...ORDEN_GRUPO, ...D.planos.map(p => p.grupo)])];
  for (const g of grupos) {
    const suyos = D.planos.filter(p => p.grupo === g);
    if (suyos.length) hijos.push(titulo(g), ...suyos.map(p => filaPlano(p, alPulsar)));
  }
  $('hojaPlanos').replaceChildren(...hijos);
}

/* ---------- Añadir ---------- */

function pintaAnadir() {
  const ultimo = PLANOS.get(lee(K.ultimo, ''));
  const suyos = puntos.filter(p => p.mio);
  $('hojaAnadir').replaceChildren(
    titulo('Añadir un punto'),
    h('p', {class: 'nota', style: 'padding-top:0'}, 'Elige el plano y marca el sitio exacto.'),
    h('div', {class: 'acciones'},
      h('button', {type: 'button', class: 'boton boton-fuerte', onclick: () => { eligiendo = true; ir('/planos'); }}, 'Elegir plano'),
      ultimo && h('button', {type: 'button', class: 'boton', onclick: () => ir('/poner/' + ultimo.id)}, `Usar ${ultimo.nombre}`)),
    titulo('Tus puntos'),
    ...(suyos.length ? suyos.map(p => filaPunto(p)) : [h('p', {class: 'nota', style: 'padding-top:0'}, 'Aún no has añadido ninguno. Los que añadas se guardan solo en este móvil.')]),
    ...(suyos.length ? [h('p', {class: 'nota'}, 'Se guardan solo en este móvil. Compártelos con quien mantiene la página para que los tenga todo el mundo.'),
      h('div', {class: 'acciones'}, h('button', {type: 'button', class: 'boton', onclick: comparte}, 'Compartir mis puntos'))] : []));
}

async function comparte() {
  const cita = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\s+/g, ' ') + "'";
  const lineas = ['Puntos añadidos en el Localizador de CC'];
  for (const p of D.planos) {
    const suyos = puntos.filter(x => x.mio && x.plano === p);
    if (!suyos.length) continue;
    lineas.push('', `Plano ${p.nombre} (id: ${p.id})`);
    for (const x of suyos) {
      const extra = [x.t !== p.tipo && `tipo: ${cita(x.t)}`, x.nota && `nota: ${cita(x.nota)}`].filter(Boolean).join(', ');
      lineas.push(`[${cita(x.n)}, ${x.x}, ${x.y}${extra ? `, {${extra}}` : ''}],`);
    }
  }
  const text = lineas.join('\n');
  if (navigator.share) {
    try { await navigator.share({title: 'Puntos del Localizador de CC', text}); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = h('textarea', {value: text, style: 'position:fixed;top:0;opacity:0'});
    document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove();
    if (!ok) return avisa('Este navegador no deja copiar.');
  }
  avisa('Copiado. Pégalo en un mensaje.');
}

/* ---------- Plano ---------- */

const quieto = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};
let mapa = null, imagen = null, capa = null, diana = null, marcas = [];
let plano = null, punto = null, modo = 'ver', moviendo = null, entero = true, vuelo = 0;

const aqui = (p, x, y) => L.latLng(-y * p.alto / 100, x * p.ancho / 100);
const enPlano = (p, ll) => ({x: +(ll.lng / p.ancho * 100).toFixed(2), y: +(-ll.lat / p.alto * 100).toFixed(2)});
const caja = p => { const [a, b, c, d] = p.vista; return L.latLngBounds(aqui(p, a, d), aqui(p, c, b)); };

// Zona aproximada de un punto cuyo sitio exacto no se conoce, y el centro de su borde de arriba para el rótulo
const cajaZona = p => L.latLngBounds(aqui(p.plano, p.x - p.zona[0] / 2, p.y + p.zona[1] / 2), aqui(p.plano, p.x + p.zona[0] / 2, p.y - p.zona[1] / 2));
const bordeZona = p => aqui(p.plano, p.x, p.y - p.zona[1] / 2);

function creaMapa() {
  mapa = L.map('mapa', {crs: L.CRS.Simple, zoomControl: false, attributionControl: false, zoomSnap: 0, zoomDelta: .8, minZoom: -5, maxZoom: 3,
    maxBoundsViscosity: 1, bounceAtZoomLimits: false, wheelPxPerZoomLevel: 100, zoomAnimationThreshold: 8});
  capa = L.layerGroup().addTo(mapa);
  mapa.on('zoomend', rotula);
  mapa.on('moveend', () => { if (plano) entero = Math.abs(mapa.getZoom() - zoomEntero()) < .03 && mapa.latLngToContainerPoint(caja(plano).getCenter()).distanceTo(mapa.getSize().divideBy(2)) < 12; });
  mapa.getContainer().addEventListener('pointerdown', () => clearTimeout(vuelo));
  let espera = 0;
  mapa.on('dblclick', () => clearTimeout(espera));
  mapa.on('click', e => {
    clearTimeout(espera);
    if (modo === 'poner') { mapa.panTo(e.latlng); return; }
    const c = mapa.latLngToContainerPoint(e.latlng);
    let cerca = null, d = 30;
    if (!mapa.getContainer().classList.contains('sin-puntos'))
      for (const m of marcas) { const k = mapa.latLngToContainerPoint(m.ll).distanceTo(c); if (k < d) { d = k; cerca = m; } }
    const zona = !mapa.getContainer().classList.contains('sin-puntos') && marcas.find(m => m.z && cajaZona(m.p).contains(e.latlng));
    if (zona) cerca = zona;
    if (cerca && cerca.anonimo) return preguntaNumero(cerca);
    if (cerca) return ir('/plano/' + plano.id + '/' + encodeURIComponent(cerca.p.clave), {cambiar: true});
    if (punto) espera = setTimeout(() => ir('/plano/' + plano.id, {cambiar: true}), 280);   // margen por si es un doble toque
  });
  new ResizeObserver(() => {
    const cabia = entero;
    mapa.invalidateSize({animate: false});
    if (!plano || !mapa.getSize().x) return;
    limites();
    if (cabia) encaja(false); else if (punto) mapa.panTo(aqui(plano, punto.x, punto.y), {animate: false});
  }).observe($('mapa'));
}
// Leaflet ignora lo que se le pide a mitad de una animación de zoom: se da por terminada antes de pedir otra cosa
function acaba() { if (mapa._animatingZoom) mapa._onZoomTransitionEnd(); }
function vista(ll, z, animar) { acaba(); mapa.setView(ll, z, {animate: !!animar && !quieto.matches}); }
function zoomEntero() { return mapa.getBoundsZoom(caja(plano), false, L.point(28, 28)); }
function limites() {
  mapa.setMinZoom(Math.min(zoomEntero() - .25, 1));
  const m = .35;
  mapa.setMaxBounds(L.latLngBounds([-plano.alto * (1 + m), -plano.ancho * m], [plano.alto * m, plano.ancho * (1 + m)]));
}
function encaja(animar) {
  vista(caja(plano).getCenter(), zoomEntero(), animar);
}
// Cuánto acercarse a un punto: que se lean los alrededores sin perder el sitio
function zoomCerca() {
  const ancho = (plano.vista[2] - plano.vista[0]) / 100 * plano.ancho;
  const fraccion = plano.puntos.length < 4 ? .75 : plano.tipo === 'ap' ? .3 : plano.tipo === 'sos' ? .26 : .5;
  const z = Math.log2(mapa.getSize().x / (ancho * fraccion));
  return Math.max(zoomEntero() + .5, Math.min(z, 1.5));
}

function ponPlano(p) {
  if (!mapa) creaMapa();
  mapa.invalidateSize({animate: false, pan: false});
  if (plano === p) return false;
  clearTimeout(vuelo);
  plano = p; entero = true;
  guarda(K.ultimo, p.id);
  $('planoNombre').textContent = parte(p.nombre);
  $('planoDetalle').textContent = p.detalle;
  $('credito').textContent = p.credito || ''; $('credito').hidden = !p.credito;
  if (imagen) imagen.remove();
  $('mensaje').hidden = true;
  const espera = setTimeout(() => mensaje('Cargando el plano…'), 400);
  imagen = L.imageOverlay(ruta(p.imagen), [[-p.alto, 0], [0, p.ancho]], {alt: `Plano ${p.nombre}`});
  const esta = imagen;
  imagen.on('load', () => { clearTimeout(espera); if (imagen === esta) $('mensaje').hidden = true; });
  imagen.on('error', () => {
    clearTimeout(espera);
    if (imagen === esta) mensaje(navigator.onLine === false ? 'Este plano no está guardado en el móvil y ahora no hay conexión.' : 'No se ha podido abrir este plano.',
      'Reintentar', () => { const x = plano; plano = null; ponPlano(x); if (punto) apunta(false); });
  });
  imagen.addTo(mapa);
  limites(); encaja(false);
  pintaPlantas(); pintaMarcas();
  return true;
}
function mensaje(texto, accion, hacer) {
  $('mensaje').replaceChildren(h('p', {}, texto), ...(accion ? [h('button', {type: 'button', class: 'boton', onclick: hacer}, accion)] : []));
  $('mensaje').hidden = false;
}
function pintaPlantas() {
  const zona = $('plantas'), hermanos = plano.edificio ? D.planos.filter(p => p.edificio === plano.edificio) : [];
  zona.hidden = hermanos.length < 2;
  zona.replaceChildren(...hermanos.map(p => h('button', {type: 'button', 'aria-pressed': String(p === plano), 'aria-label': `${p.planta}, ${p.detalle}`,
    onclick: () => ir((modo === 'poner' ? '/poner/' : '/plano/') + p.id, {cambiar: true})}, p.planta)));
  const activo = zona.querySelector('[aria-pressed=true]');
  if (activo) zona.scrollLeft = activo.offsetLeft - zona.clientWidth / 2 + activo.offsetWidth / 2;
}

/* Puntos del plano: rótulo si cabe, bolita si no */
function pintaMarcas() {
  capa.clearLayers(); marcas = [];
  const pon = (ll, clase, texto, color, resto) => {
    const e = h('span', {style: `--color:${color}`}, texto);
    const m = L.marker(ll, {interactive: false, keyboard: false, icon: L.divIcon({className: 'pt ' + clase, html: e, iconSize: [0, 0]})}).addTo(capa);
    marcas.push({ll, m, e, ...resto});
  };
  const yaPuesto = (x, y) => puntos.some(p => p.plano === plano && Math.hypot((p.x - x) * plano.ancho, (p.y - y) * plano.alto) < 900);
  for (const [x, y] of plano.sinNumero || []) if (!yaPuesto(x, y)) pon(aqui(plano, x, y), 'anonimo', '?', 'var(--tinta-2)', {anonimo: true, x, y});
  for (const p of puntos) {
    if (p.plano !== plano) continue;
    if (!p.zona) { pon(aqui(plano, p.x, p.y), p.mio ? 'mio' : '', p.rotulo, TIPOS[p.t].color, {p}); continue; }
    const z = ['zona zona-fondo', 'zona'].map(className => L.rectangle(cajaZona(p), {className, interactive: false, fill: false}).addTo(capa));
    z[1].getElement().style.setProperty('--color', TIPOS[p.t].color);
    pon(bordeZona(p), 'de-zona', p.rotulo, TIPOS[p.t].color, {p, z});
  }
  mide(); rotula();
}
function mide() {
  for (const m of marcas) { m.m.getElement().classList.remove('corto'); }
  for (const m of marcas) { m.w = m.e.offsetWidth / 2; m.h = m.e.offsetHeight / 2; }
}
function rotula() {
  if (!plano || !marcas.length) return;
  const z = mapa.getZoom(), sitios = marcas.map(m => mapa.project(m.ll, z)), puestos = [];
  // De cerca, los planos de CCC y de navegación aérea ya se leen solos: bastan las bolitas
  const seLee = (plano.tipo === 'ccc' || plano.tipo === 'nav') && 2 ** z > .75;
  marcas.forEach((m, i) => {
    const el = m.m.getElement();
    const elegido = !!punto && m.p === punto;
    el.style.display = elegido ? 'none' : '';
    if (m.z) m.z.forEach(r => r.getElement().classList.toggle('elegida', elegido));
    if (m.anonimo || elegido || m.z) return;
    const c = sitios[i], w = m.w + 1, a = m.h + 1;
    const cabe = !(seLee && !m.p.mio) && sitios.every((s, k) => k === i || Math.abs(s.x - c.x) > w + 6 || Math.abs(s.y - c.y) > a + 6) &&
      puestos.every(r => Math.abs(r.x - c.x) > r.w + w || Math.abs(r.y - c.y) > r.a + a);
    el.classList.toggle('corto', !cabe);
    if (cabe) puestos.push({x: c.x, y: c.y, w, a});
  });
}

/* El punto buscado */
function apunta(volar) {
  clearTimeout(vuelo);
  if (diana) { diana.remove(); diana = null; }
  rotula();
  if (!punto) return;
  const ll = aqui(plano, punto.x, punto.y);
  const dentro = h('div', {class: punto.zona ? 'de-zona' : ''}, !punto.zona && h('i'), h('b', {}, punto.n.length > 26 ? punto.n.slice(0, 25) + '…' : punto.n));
  diana = L.marker(punto.zona ? bordeZona(punto) : ll, {interactive: false, keyboard: false, zIndexOffset: 5000, icon: L.divIcon({className: 'diana', html: dentro, iconSize: [0, 0]})}).addTo(mapa);
  if (volar) {
    // Primero el edificio entero con el punto marcado, y enseguida se acerca
    encaja(false);
    vuelo = setTimeout(() => { if (punto) vista(ll, zoomCerca(), true); }, quieto.matches ? 0 : 520);
  } else if (!mapa.getBounds().pad(-.12).contains(ll)) mapa.panTo(ll, {animate: !quieto.matches});
}

function zoom(d) {
  clearTimeout(vuelo); acaba();
  const z = Math.max(mapa.getMinZoom(), Math.min(mapa.getMaxZoom(), mapa.getZoom() + d));
  const ll = modo === 'ver' && punto && aqui(plano, punto.x, punto.y);
  // Con un punto marcado se acerca hacia él, para que no se salga de la pantalla
  const op = {animate: !quieto.matches};
  if (ll && mapa.getBounds().contains(ll)) mapa.setZoomAround(ll, z, op); else mapa.setZoom(z, op);
}
$('acercar').addEventListener('click', () => zoom(.8));
$('alejar').addEventListener('click', () => zoom(-.8));
$('entero').addEventListener('click', () => { clearTimeout(vuelo); encaja(true); });
$('verPuntos').addEventListener('click', () => verPuntos($('verPuntos').getAttribute('aria-pressed') !== 'true'));
function verPuntos(si) {
  $('verPuntos').setAttribute('aria-pressed', String(si));
  $('mapa').classList.toggle('sin-puntos', !si);
  guarda(K.puntos, si);
}
$('cambiarPlano').addEventListener('click', () => { eligiendo = modo === 'poner'; ir('/planos'); });
$('buscarOtro').addEventListener('click', () => { q.value = ''; ir('/'); pintaResultados(true); q.focus(); });
$('atras').addEventListener('click', atras);

/* Ficha */
function pintaFicha() {
  const f = $('ficha');
  if (modo === 'poner') {
    f.replaceChildren(h('h2', {class: 'resumen'}, moviendo ? `Mueve el plano hasta el nuevo sitio de ${moviendo.n}` : 'Mueve el plano hasta dejar la cruz en el sitio exacto'),
      h('div', {class: 'acciones', style: 'padding-left:0'},
        h('button', {type: 'button', class: 'boton boton-fuerte', onclick: () => { const {x, y} = enPlano(plano, mapa.getCenter()); if (x < 0 || y < 0 || x > 100 || y > 100) return avisa('La cruz está fuera del plano.'); moviendo ? mueve(x, y) : formulario({plano, x, y}); }}, moviendo ? 'Mover aquí' : 'Poner aquí'),
        h('button', {type: 'button', class: 'boton', onclick: atras}, 'Cancelar')));
    return;
  }
  if (!punto) {
    const n = puntos.filter(p => p.plano === plano).length, t = TIPOS[plano.tipo];
    f.replaceChildren(h('h2', {class: 'resumen'}, `${cuantos(n, t.uno, t.varios)}. Toca ${n === 1 ? 'el' : 'un'} punto para ver cuál es.`),
      ...(plano.nota ? [h('p', {class: 'ficha-d'}, plano.nota)] : []),
      h('div', {class: 'acciones', style: 'padding-left:0'}, h('button', {type: 'button', class: 'boton', onclick: () => ir('/poner/' + plano.id)}, 'Añadir un punto aquí')));
    return;
  }
  const p = punto, otro = p.tambien && PLANOS.get(p.tambien);
  f.replaceChildren(
    h('div', {class: 'ficha-c'}, simbolo(p.t),
      h('div', {}, h('h2', {class: p.n.length > 12 ? 'largo' : ''}, p.n), h('p', {class: 'ficha-d'}, plano.detalle.includes(plano.nombre) ? plano.detalle : `${parte(plano.nombre)}. ${plano.detalle}`)),
      h('button', {type: 'button', class: 'cerrar', 'aria-label': 'Quitar la marca', onclick: () => ir('/plano/' + plano.id, {cambiar: true})}, icono('cerrar'))),
    ...[
      p.nota && h('p', {class: 'ficha-n'}, p.nota),
      p.zona && h('p', {class: 'ficha-n ojo'}, 'Zona aproximada. El plano original no marcaba el punto exacto.'),
      p.mio && h('p', {class: 'ficha-n ojo'}, 'Añadido por ti'),
      p.antes && h('p', {class: 'ficha-n ojo'}, 'En la V19 salía como ', h('span', {class: 'junto'}, p.antes + ','), ' que no existe en el plano.'),
      otro && h('p', {class: 'ficha-n ojo'}, `El ${p.n} sale en dos planos. Comprueba en sitio cuál es. `,
        h('button', {type: 'button', class: 'enlace', onclick: () => ir('/plano/' + otro.id + '/' + encodeURIComponent(p.clave), {cambiar: true})}, `Ver en ${otro.nombre}`)),
      p.t === 'sos' && !p.mio && plano.nota && h('p', {class: 'ficha-n'}, plano.nota),
      p.mio && h('div', {class: 'acciones'},
        h('button', {type: 'button', class: 'boton', onclick: () => formulario({plano, x: p.x, y: p.y, mio: p.mio})}, 'Editar'),
        h('button', {type: 'button', class: 'boton', onclick: () => ir('/poner/' + plano.id + '/' + encodeURIComponent(p.clave))}, 'Mover'),
        h('button', {type: 'button', class: 'boton boton-riesgo', onclick: () => borra(p.mio)}, 'Borrar')),
    ].filter(Boolean));
}

/* ---------- Formulario de un punto propio ---------- */

let borrador = null, volverA = null;
$('fTipos').replaceChildren(...Object.entries(TIPOS).map(([t, d]) =>
  h('label', {}, h('input', {type: 'radio', name: 'tipo', value: t}), simbolo(t), d.corto)));
const tipoElegido = () => ($('fTipos').querySelector('input:checked') || {}).value;
const eligeTipo = t => { $('fTipos').querySelector(`input[value=${t}]`).checked = true; };
let tipoTocado = false;
$('fTipos').addEventListener('change', () => { tipoTocado = true; });

function formulario(b) {
  borrador = b; volverA = document.activeElement; tipoTocado = !!b.mio;
  $('formTitulo').textContent = b.mio ? `Editar ${b.mio.n}` : `Nuevo punto en ${parte(b.plano.nombre)}`;
  $('fNombre').value = b.mio ? b.mio.n : '';
  $('fNota').value = b.mio && b.mio.nota || '';
  $('fNombre').placeholder = {ccc: 'CCC111', sos: 'T-104', ap: 'AP-805', nav: 'DVOR'}[b.plano.tipo] || '';
  eligeTipo(b.mio ? b.mio.t : b.plano.tipo);
  aviso('');
  $('fVolver').textContent = b.mio ? 'Cancelar' : 'Volver al plano';
  $('capa').hidden = false; $('capa').scrollTop = 0;
  $('fNombre').focus();
}
function cierraFormulario() {
  if ($('capa').hidden) return;
  $('capa').hidden = true; borrador = null;
  if (volverA && volverA.isConnected) volverA.focus({preventScroll: true});
}
function aviso(t, leve) { $('fAviso').textContent = t; $('fAviso').classList.toggle('leve', !!leve); }
$('fNombre').addEventListener('input', () => {
  const n = $('fNombre').value.trim(), t = tipoPorNombre(n);
  if (t && !tipoTocado) eligeTipo(t);
  const ya = n && puntos.find(p => p.j === junto(n) && !(borrador.mio && p.mio === borrador.mio));
  aviso(ya ? `Ya hay un ${ya.n} en ${ya.plano.nombre}. Si guardas este, saldrán los dos.` : '', true);
});
$('fVolver').addEventListener('click', cierraFormulario);
$('capa').addEventListener('keydown', e => {
  if (e.key === 'Escape') return cierraFormulario();
  if (e.key !== 'Tab') return;
  const f = [...$('formPunto').querySelectorAll('input,textarea,button')], a = document.activeElement;
  if (e.shiftKey && a === f[0]) { e.preventDefault(); f.at(-1).focus(); }
  else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
});
alEnviar($('formPunto'), $('fNombre'), guardaPunto);
$('fGuardar').addEventListener('click', guardaPunto);
function guardaPunto() {
  const n = $('fNombre').value.trim().replace(/\s+/g, ' '), nota = $('fNota').value.trim();
  if (!n) { aviso('Ponle un código o un nombre.'); $('fNombre').focus(); return; }
  const b = borrador, m = b.mio || {id: idNuevo(), plano: b.plano.id, x: b.x, y: b.y};
  m.n = n; m.t = tipoElegido() || 'otro';
  if (nota) m.nota = nota; else delete m.nota;
  if (!b.mio) mios.push(m);
  volverA = null; cierraFormulario();
  graba('Punto guardado en este móvil.');
  ir('/plano/' + m.plano + '/' + encodeURIComponent('~' + m.id), {cambiar: true, quieto: true});
}
function graba(texto) {
  const ok = guarda(K.mios, mios);
  monta(); pintaLeyenda(); pintaAnadir(); pintaResultados();
  if (plano) pintaMarcas();
  avisa(ok ? texto : 'Este navegador no deja guardar. El punto se perderá al cerrar.');
}
function mueve(x, y) {
  const m = moviendo.mio; m.x = x; m.y = y;
  graba(`${m.n} cambiado de sitio.`);
  ir('/plano/' + m.plano + '/' + encodeURIComponent('~' + m.id), {cambiar: true, quieto: true});
}
function borra(m) {
  const i = mios.indexOf(m);
  if (i < 0) return;
  mios.splice(i, 1);
  graba('');
  ir('/plano/' + m.plano, {cambiar: true});
  avisa(`${m.n} borrado.`, 'Deshacer', () => { mios.splice(i, 0, m); graba(`${m.n} recuperado.`); ir('/plano/' + m.plano + '/' + encodeURIComponent('~' + m.id), {cambiar: true, quieto: true}); });
}
function preguntaNumero(m) {
  punto = null; apunta(false);
  $('ficha').replaceChildren(h('h2', {class: 'resumen'}, 'Este AP no lleva número en el plano'),
    h('p', {class: 'ficha-d'}, 'Si lo sabes, pónselo y ya podrás buscarlo.'),
    h('div', {class: 'acciones', style: 'padding-left:0'}, h('button', {type: 'button', class: 'boton boton-fuerte', onclick: () => formulario({plano, x: m.x, y: m.y})}, 'Ponerle número')));
  mapa.panTo(m.ll);
}

/* ---------- Avisos ---------- */

let reloj = 0;
function avisa(texto, accion, hacer) {
  clearTimeout(reloj);
  const a = $('aviso');
  if (!texto) { a.hidden = true; return; }
  a.replaceChildren(h('span', {}, texto), ...(accion ? [h('button', {type: 'button', onclick: () => { a.hidden = true; hacer(); }}, accion)] : []));
  a.hidden = false;
  colocaAviso();
  reloj = setTimeout(() => { a.hidden = true; }, accion ? 12000 : 4000);
}

// Siempre por encima de la ficha o de las pestañas, sin taparlas
function colocaAviso() {
  if ($('aviso').hidden) return;
  const abajo = [$('ficha'), document.querySelector('.pestanas')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect())
    .filter(c => c.left < innerWidth / 2 && c.right > innerWidth / 2).map(c => innerHeight - c.top);
  $('aviso').style.bottom = Math.max(0, ...abajo) + 12 + 'px';
}

/* ---------- Navegación: el botón de atrás del móvil funciona ---------- */

const pila = ['/'];
let conHistorial = true;
const rutaActual = () => { const r = location.hash.replace(/^#/, ''); return r.startsWith('/') ? r : '/'; };

function ir(r, op = {}) {
  if (conHistorial) {
    try {
      const n = (history.state && history.state.n || 0) + (op.cambiar ? 0 : 1);
      history[op.cambiar ? 'replaceState' : 'pushState']({n}, '', '#' + r);
    } catch { conHistorial = false; }
  }
  if (op.cambiar) pila.pop();
  pila.push(r);
  pinta(r, op);
}
function atras() {
  if (conHistorial && history.state && history.state.n > 0) return history.back();
  if (!conHistorial && pila.length > 1) { pila.pop(); return pinta(pila.at(-1), {volviendo: true}); }
  ir('/', {cambiar: true});
}
addEventListener('popstate', () => { pila.pop(); pinta(rutaActual(), {volviendo: true}); });
const abre = p => ir('/plano/' + p.plano.id + '/' + encodeURIComponent(p.clave));

function pinta(r, op = {}) {
  let [, que, id, clave] = r.split('/');
  try { clave = clave && decodeURIComponent(clave); } catch { clave = ''; }
  cierraFormulario();
  if ((que === 'plano' || que === 'poner') && PLANOS.has(id)) {
    modo = que === 'poner' ? 'poner' : 'ver';
    app.dataset.vista = 'plano'; app.dataset.plano = id;
    const p = clave ? porId.get(id + '/' + clave) : null;
    moviendo = modo === 'poner' && p && p.mio ? p : null;
    punto = modo === 'ver' ? p : null;
    eligiendo = false;
    pintaFichaCon(PLANOS.get(id));
    const nuevo = ponPlano(PLANOS.get(id));
    $('cruz').hidden = modo !== 'poner';
    if (!nuevo) pintaPlantas();
    if (moviendo) { apunta(false); vista(aqui(plano, moviendo.x, moviendo.y), Math.max(mapa.getZoom(), zoomCerca())); }
    else apunta(!!punto && !op.quieto && (nuevo || !op.cambiar));
    if (punto) recuerda(punto);
    document.title = (punto ? `${punto.n} en ` : '') + `${plano.nombre} - Localizador de CC`;
  } else {
    app.dataset.vista = 'panel';
    app.dataset.panel = que === 'planos' ? 'planos' : que === 'anadir' ? 'anadir' : 'buscar';
    if (que !== 'planos') eligiendo = false;
    if (que === 'planos') pintaPlanos(); else if (que === 'anadir') pintaAnadir(); else if (!op.sinFoco) pintaResultados();
    document.title = 'Localizador de CC';
  }
  document.querySelectorAll('.pestanas button').forEach(b => {
    if (b.dataset.tab === app.dataset.panel) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  colocaAviso();
}
// La ficha se pinta antes que el plano para que el mapa mida ya el hueco definitivo
function pintaFichaCon(p) { const antes = plano; plano = p; pintaFicha(); plano = antes; }
document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => {
  eligiendo = false;
  const r = b.dataset.ir;
  if (b.dataset.tab === app.dataset.panel && app.dataset.vista === 'panel') {
    if (r === '/') { q.value = ''; filtro = ''; pintaLeyenda(); pintaResultados(true); q.focus(); }
    return;
  }
  ir(r);
}));

/* ---------- Sin cobertura ---------- */

const CAJON = 'localizador-cc-planos';
let bajada = {estado: 'nada', hechos: 0, total: 0};

function pintaEstado() {
  const e = $('estado');
  if (!e) return;
  const {estado, hechos, total} = bajada;
  e.hidden = estado === 'nada';
  e.classList.toggle('listo', estado === 'listo');
  if (estado === 'bajando') e.replaceChildren(h('progress', {max: total, value: hechos, 'aria-label': 'Planos guardados'}), `Guardando planos para usarlos sin cobertura: ${hechos} de ${total}`);
  else if (estado === 'listo') e.replaceChildren(icono('hecho'), 'Todo guardado en el móvil. Funciona sin cobertura.');
  else if (estado === 'falta') e.replaceChildren(icono('baja'), `Faltan ${total - hechos} planos por guardar. Se bajarán cuando haya conexión.`);
}
async function guardaPlanos() {
  if (!EN_RED || !('caches' in window) || bajada.estado === 'bajando') return;
  let cajon, ya;
  const abs = r => new URL(r, location.href).href;
  const grandes = D.planos.map(p => abs(p.imagen)), minis = D.planos.map(p => abs(`miniaturas/${p.id}.webp`));
  try { cajon = await caches.open(CAJON); ya = new Set((await cajon.keys()).map(r => r.url)); } catch { return; }
  const cuenta = () => grandes.filter(u => ya.has(u)).length;
  const pendientes = [...minis, ...grandes].filter(u => !ya.has(u));
  const di = estado => { bajada = {estado, hechos: cuenta(), total: grandes.length}; pintaEstado(); };
  if (pendientes.length) {
    di('bajando');
    const trabaja = async () => {
      for (let u; (u = pendientes.shift());) {
        try { const r = await fetch(u); if (r.ok) { await cajon.put(u, r); ya.add(u); di('bajando'); } } catch { return; }
      }
    };
    await Promise.all([trabaja(), trabaja(), trabaja()]);
  }
  di(cuenta() === grandes.length ? 'listo' : 'falta');
  if (bajada.estado === 'listo') {
    const vale = new Set([...minis, ...grandes]);
    for (const r of await cajon.keys()) if (!vale.has(r.url)) cajon.delete(r);
    // Lo que dejaran a medias las versiones V13 a V19
    const cajones = await caches.keys();
    if (cajones.includes('localizador-cc-app')) for (const k of cajones) if (/^localizador-cc-v\d+$/.test(k)) caches.delete(k);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
}
addEventListener('online', guardaPlanos);
document.addEventListener('visibilitychange', () => { if (!document.hidden && bajada.estado === 'falta') guardaPlanos(); });

if (EN_RED && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js').then(r => {
    const mira = () => { if (!document.hidden) r.update().catch(() => {}); };
    mira(); document.addEventListener('visibilitychange', mira);
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data === 'version-nueva') avisa('Hay una versión nueva.', 'Actualizar', () => location.reload());
  });
}

let invitacion = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitacion = e; pintaInstalar(); });
addEventListener('appinstalled', () => { invitacion = null; pintaInstalar(); });
function pintaInstalar() {
  const z = $('instalar');
  if (!z) return;
  const instalada = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  z.replaceChildren();
  if (!EN_RED || instalada) return;
  if (invitacion) z.append(h('button', {type: 'button', class: 'boton', onclick: () => { invitacion.prompt(); invitacion = null; pintaInstalar(); }}, 'Instalar en el móvil'));
  else if (iphone) z.append('Para tenerla como app, toca Compartir y luego «Añadir a pantalla de inicio».');
}

/* ---------- Arranque ---------- */

document.querySelectorAll('[data-icono]').forEach(e => e.replaceWith(icono(e.dataset.icono)));
$('borrarQ').append(icono('cerrar'));
$('version').textContent = D.version;
const rescatados = rescata();
monta();
pintaLeyenda(); pintaPlanos(); pintaAnadir(); pintaResultados();
if (lee(K.puntos, true) === false) verPuntos(false);
pinta(rutaActual(), {volviendo: true});
if (rescatados) avisa(rescatados === 1 ? 'Recuperado el punto que añadiste en la versión anterior.' : `Recuperados ${rescatados} puntos que añadiste en la versión anterior.`);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (plano) { mide(); rotula(); } });
if (EN_RED) setTimeout(guardaPlanos, 1200);
})();
