/* Guarda la app para que abra sin conexión. Primero se pide siempre la versión
   nueva; la guardada solo se usa si no hay respuesta. */
const CACHE = 'vacaciones-0.1.2';
const ARCHIVOS = ['./', 'index.html', 'manifest.json', 'css/variables.css', 'css/app.css', 'css/ficha.css',
  'js/config.js', 'js/app.js', 'js/nucleo/fechas.js', 'js/nucleo/calculos.js',
  'js/datos/almacenLocal.js', 'js/datos/almacenFirebase.js', 'js/datos/datos.js', 'js/datos/ejemplo.js',
  'js/salidas/logo.js', 'js/salidas/xlsx.js', 'js/salidas/excel.js', 'js/ui/ui.js', 'js/ui/meses.js',
  'js/paginas/vacaciones.js', 'js/paginas/calendario.js', 'js/paginas/empleados.js', 'js/paginas/ajustes.js', 'js/paginas/ficha.js',
  'assets/logo-odon.svg', 'assets/icons/icon.svg', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(claves => Promise.all(claves.filter(k => k.startsWith('vacaciones-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
