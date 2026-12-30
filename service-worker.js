/*
  Hace que la app abra al instante aunque no haya cobertura.

  - Todo sale primero de lo guardado en el móvil. La red solo se usa por detrás, para traer cambios.
  - Los cambios se guardan de golpe y solo si han llegado todos los archivos bien. Un error 404
    o una bajada a medias nunca pisan lo que ya funciona.
  - No hace falta tocar este archivo al publicar cambios: los detecta solo.
*/
const APP = 'localizador-cc-app';
const PLANOS = 'localizador-cc-planos';
const ARCHIVOS = [
  './', 'index.html', 'estilos.css', 'datos.js', 'app.js', 'manifest.json',
  'lib/leaflet.js', 'lib/leaflet.css', 'fuentes/b612-400.woff2', 'fuentes/b612-700.woff2',
  'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png',
];

const iguales = (a, b) => {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
};

let ultima = 0, enCurso = null;
function refresca() {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const respuestas = await Promise.all(ARCHIVOS.map(a => fetch(a, {cache: 'no-cache'})));
    if (respuestas.some(r => !r.ok || r.redirected)) throw new Error('No han llegado todos los archivos');
    // Un error al editar datos.js no debe llegar a los móviles: se quedan con lo que tenían
    const prueba = {};
    new Function('window', await respuestas[ARCHIVOS.indexOf('datos.js')].clone().text())(prueba);
    if (!prueba.DATOS.planos.length) throw new Error('datos.js no trae planos');
    const cajon = await caches.open(APP);
    const habia = (await cajon.keys()).length > 0;
    let cambia = false;
    for (let i = 0; i < ARCHIVOS.length && !cambia; i++) {
      const antes = await cajon.match(ARCHIVOS[i], {ignoreVary: true});
      cambia = !antes || !iguales(await antes.arrayBuffer(), await respuestas[i].clone().arrayBuffer());
    }
    if (cambia) await Promise.all(ARCHIVOS.map((a, i) => cajon.put(a, respuestas[i])));
    ultima = Date.now();
    if (cambia && habia) for (const c of await self.clients.matchAll({includeUncontrolled: true})) c.postMessage('version-nueva');
  })().finally(() => { enCurso = null; });
  return enCurso;
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(refresca());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Fuera las copias de las versiones V13 a V19
    for (const k of await caches.keys()) if (/^localizador-cc-v\d+$/.test(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  if (e.request.mode === 'navigate') {
    if (Date.now() - ultima > 60000) e.waitUntil(refresca().catch(() => {}));
    e.respondWith(caches.open(APP).then(c => c.match('index.html', {ignoreVary: true})).then(r => r || fetch(e.request)));
    return;
  }

  const esPlano = /\/(planos|miniaturas)\/[^/]+$/.test(url.pathname);
  e.respondWith((async () => {
    const cajon = await caches.open(esPlano ? PLANOS : APP);
    const guardado = await cajon.match(e.request, {ignoreSearch: true, ignoreVary: true});
    if (!esPlano) return guardado || fetch(e.request);
    const pide = fetch(e.request, {cache: 'no-cache'}).then(async r => { if (r.ok) await cajon.put(e.request, r.clone()); return r; });
    if (!guardado) return pide;
    e.waitUntil(pide.catch(() => {}));                         // si han cambiado el plano, la próxima vez sale el nuevo
    return guardado;
  })());
});
