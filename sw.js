// Funcionamiento sin internet de Hospitalia-Pizarra-Flujos.
// Generado por .claude/skills/apps-hospitalia/scripts/pwa.py. Si cambias archivos, vuelve a ejecutarlo.
const VERSION = "hospitalia-pizarra-flujos-v5";
const ARCHIVOS = [
  "./",
  "./app.js",
  "./icon-192.png",
  "./icon-512.png",
  "./index.html",
  "./js/acciones.js",
  "./js/archivos.js",
  "./js/avisos.js",
  "./js/conectores.js",
  "./js/constantes.js",
  "./js/editor-texto.js",
  "./js/ejemplo.js",
  "./js/estado.js",
  "./js/exportar.js",
  "./js/geometria.js",
  "./js/historial.js",
  "./js/imagenes.js",
  "./js/interfaz.js",
  "./js/lienzo.js",
  "./js/presentacion.js",
  "./js/trazo-a-mano.js",
  "./logo-hospitalia.png",
  "./manifest.webmanifest",
  "./style.css"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Primero lo guardado (rápido y sin internet); en segundo plano se actualiza desde la red.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(e.request, { ignoreSearch: true }).then((guardado) => {
        const red = fetch(e.request)
          .then((resp) => { if (resp.ok) cache.put(e.request, resp.clone()); return resp; })
          .catch(() => guardado);
        return guardado || red;
      }),
    ),
  );
});
