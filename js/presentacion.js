// Modo presentación: los marcos son las diapositivas.
// Al presentar se pasa a pantalla completa, se oculta la interfaz (salvo una barrita abajo)
// y la cámara viaja de un marco a otro con una animación suave.
// El lápiz de la presentación dibuja trazos temporales: no se guardan ni se pueden deshacer
// con el historial normal, y desaparecen al salir.

import { estado, cambio, buscar, marcosDe } from "./estado.js";
import { ZOOM_MIN, ZOOM_MAX, DURACION_TRANSICION, MARGEN_PRESENTACION } from "./constantes.js";
import { limitesDe } from "./geometria.js";
import { terminarEdicion } from "./editor-texto.js";

let pasos = []; // rectángulos { x1, y1, x2, y2 } a mostrar, en orden (uno por marco)
let indice = 0; // paso actual
let herramientaAntes = "seleccionar";
let animacion = null; // id de requestAnimationFrame de la animación de cámara en curso
let temporizadorReposo = null;

// ---------------------------------------------------------------------------
// Cámara: encajar un rectángulo en la pantalla y animar el viaje
// ---------------------------------------------------------------------------

/** Cámara que muestra el rectángulo `r` entero y centrado, con `margen` píxeles de aire. */
export function camaraParaRect(r, margen, zoomMaximo = ZOOM_MAX) {
  const ancho = window.innerWidth;
  const alto = window.innerHeight;
  const libreX = Math.max(50, ancho - margen * 2);
  const libreY = Math.max(50, alto - margen * 2);
  const zoomIdeal = Math.min(libreX / Math.max(1, r.x2 - r.x1), libreY / Math.max(1, r.y2 - r.y1));
  const zoom = Math.min(zoomMaximo, Math.max(ZOOM_MIN, zoomIdeal));
  return {
    zoom,
    x: ancho / 2 - ((r.x1 + r.x2) / 2) * zoom,
    y: alto / 2 - ((r.y1 + r.y2) / 2) * zoom,
  };
}

// Suave al empezar y al terminar (ease-in-out).
const suavizar = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Punto del dibujo que queda en el centro de la pantalla con una cámara dada.
function centroDelMundo(camara) {
  return { x: (window.innerWidth / 2 - camara.x) / camara.zoom, y: (window.innerHeight / 2 - camara.y) / camara.zoom };
}

export function detenerAnimacion() {
  if (animacion) cancelAnimationFrame(animacion);
  animacion = null;
}

/**
 * Lleva la cámara hasta `destino` en `duracion` ms. Se interpola el punto central (en el
 * dibujo) y el zoom en escala logarítmica: así acercar y alejar se ven igual de naturales.
 */
export function animarCamara(destino, duracion = DURACION_TRANSICION) {
  detenerAnimacion();
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (sinMovimiento || duracion <= 0) {
    Object.assign(estado.camara, destino);
    cambio();
    return;
  }
  const origen = { ...estado.camara };
  const c0 = centroDelMundo(origen);
  const c1 = centroDelMundo(destino);
  const z0 = Math.log(origen.zoom);
  const z1 = Math.log(destino.zoom);
  const inicio = performance.now();
  const paso = (ahora) => {
    const t = Math.min(1, (ahora - inicio) / duracion);
    const s = suavizar(t);
    const zoom = Math.exp(z0 + (z1 - z0) * s);
    const cx = c0.x + (c1.x - c0.x) * s;
    const cy = c0.y + (c1.y - c0.y) * s;
    estado.camara.zoom = zoom;
    estado.camara.x = window.innerWidth / 2 - cx * zoom;
    estado.camara.y = window.innerHeight / 2 - cy * zoom;
    if (t >= 1) Object.assign(estado.camara, destino); // al final, exactamente el destino
    animacion = t < 1 ? requestAnimationFrame(paso) : null;
    cambio();
  };
  animacion = requestAnimationFrame(paso);
}

/** Fuera de la presentación: lleva la vista (animada) hasta un marco y lo selecciona. */
export function irAMarco(id) {
  const m = buscar(id);
  if (!m) return;
  estado.herramienta = "seleccionar";
  estado.seleccion = new Set([id]);
  animarCamara(camaraParaRect({ x1: m.x, y1: m.y - 30, x2: m.x + m.ancho, y2: m.y + m.alto }, 70));
}

// ---------------------------------------------------------------------------
// Entrar y salir
// ---------------------------------------------------------------------------

// Un paso por marco; si no hay marcos, un solo paso con todo el dibujo.
function calcularPasos() {
  const marcos = marcosDe();
  if (marcos.length > 0) return marcos.map((m) => ({ x1: m.x, y1: m.y, x2: m.x + m.ancho, y2: m.y + m.alto }));
  const b = limitesDe(estado.elementos);
  return b ? [{ x1: b.x1 - 20, y1: b.y1 - 20, x2: b.x2 + 20, y2: b.y2 + 20 }] : [];
}

export function entrarPresentacion() {
  if (estado.presentacion) return;
  terminarEdicion();
  // Que ningún botón se quede con el foco: si no, la barra espaciadora lo "pulsaría".
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  estado.camaraAntes = { ...estado.camara };
  herramientaAntes = estado.herramienta;
  estado.presentacion = true;
  estado.herramienta = "seleccionar"; // en la presentación significa "clic = avanzar o retroceder"
  estado.seleccion.clear();
  estado.resaltado = null;
  estado.recuadro = null;
  estado.laser = [];
  estado.punteroLaser = null;
  estado.trazosPresentacion = [];
  pasos = calcularPasos();
  indice = 0;
  encajar(false);
  despertar();
  // Pantalla completa (si el navegador no la permite, se sigue sin ella).
  const raiz = document.documentElement;
  if (raiz.requestFullscreen && !document.fullscreenElement) {
    try {
      raiz.requestFullscreen().catch(() => {});
    } catch {
      // navegadores antiguos que no devuelven promesa
    }
  }
  cambio();
}

export function salirPresentacion() {
  if (!estado.presentacion) return;
  detenerAnimacion();
  estado.presentacion = false;
  estado.trazosPresentacion = []; // lo dibujado en la presentación desaparece
  estado.laser = [];
  estado.punteroLaser = null;
  estado.herramienta = herramientaAntes;
  if (estado.camaraAntes) Object.assign(estado.camara, estado.camaraAntes); // vuelve a donde estaba
  estado.camaraAntes = null;
  clearTimeout(temporizadorReposo);
  document.documentElement.dataset.reposo = "no";
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  cambio();
}

// ---------------------------------------------------------------------------
// Navegar entre marcos
// ---------------------------------------------------------------------------

function encajar(animar) {
  const r = pasos[indice];
  if (!r) {
    cambio();
    return;
  }
  // Al presentar se permite acercar un poco más que en la pizarra, por si el marco es pequeño.
  const destino = camaraParaRect(r, MARGEN_PRESENTACION, ZOOM_MAX * 2);
  if (animar) animarCamara(destino);
  else {
    detenerAnimacion();
    Object.assign(estado.camara, destino);
    cambio();
  }
}

export function irAPaso(i) {
  if (!estado.presentacion || pasos.length === 0) return;
  const nuevo = Math.min(pasos.length - 1, Math.max(0, i));
  if (nuevo === indice) return;
  indice = nuevo;
  encajar(true);
}

export const siguiente = () => irAPaso(indice + 1);
export const anterior = () => irAPaso(indice - 1);
export const primero = () => irAPaso(0);
export const ultimo = () => irAPaso(pasos.length - 1);

/** Al cambiar el tamaño de la ventana (o entrar en pantalla completa) se vuelve a encajar el marco actual. */
export function reencajar() {
  if (estado.presentacion) encajar(false);
}

/** Para el contador «3 / 8» de la barrita. */
export function infoPresentacion() {
  return { actual: pasos.length ? indice + 1 : 0, total: pasos.length };
}

// ---------------------------------------------------------------------------
// Láser y lápiz temporales
// ---------------------------------------------------------------------------

/** Activa o desactiva el láser o el lápiz. Desactivados, el clic vuelve a avanzar/retroceder. */
export function alternarHerramientaPresentacion(nombre) {
  if (!estado.presentacion) return;
  estado.herramienta = estado.herramienta === nombre ? "seleccionar" : nombre;
  if (estado.herramienta !== "laser") estado.punteroLaser = null;
  cambio();
}

export function deshacerTrazoTemporal() {
  if (estado.trazosPresentacion.length === 0) return;
  estado.trazosPresentacion = estado.trazosPresentacion.slice(0, -1);
  cambio();
}

export function borrarTrazosTemporales() {
  if (estado.trazosPresentacion.length === 0 && estado.laser.length === 0) return;
  estado.trazosPresentacion = [];
  estado.laser = [];
  cambio();
}

// ---------------------------------------------------------------------------
// Reposo: la barrita y el cursor se esconden a los 2 s sin mover el ratón
// ---------------------------------------------------------------------------

export function despertar() {
  if (!estado.presentacion) return;
  document.documentElement.dataset.reposo = "no";
  clearTimeout(temporizadorReposo);
  temporizadorReposo = setTimeout(() => {
    if (!estado.presentacion) return;
    // Mientras el puntero está encima de la barrita, no se esconde.
    const barra = document.getElementById("barra-presentacion");
    if (barra && barra.matches(":hover")) {
      despertar();
      return;
    }
    document.documentElement.dataset.reposo = "si";
  }, 2000);
}

window.addEventListener("pointermove", (e) => {
  if (estado.presentacion && e.pointerType !== "touch") despertar();
});
window.addEventListener("pointerdown", () => {
  if (estado.presentacion) despertar();
});
