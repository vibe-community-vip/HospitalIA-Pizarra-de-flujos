// Guardar y abrir: el guardado automático en el navegador (localStorage),
// la descarga de archivos y la lectura (con comprobación) de dibujos .json.

import { CLAVE_GUARDADO, VERSION_FORMATO, TINTA, TAMANO_TEXTO, GROSORES, ZOOM_MIN, ZOOM_MAX } from "./constantes.js";
import { nuevoId, marcosAlFondo } from "./estado.js";
import { nuevaSemilla } from "./trazo-a-mano.js";
import { TIPOS_CONECTOR, TIPOS_PUNTA } from "./conectores.js";

// Tipos de elemento que entiende la pizarra. Para añadir uno nuevo: súmalo aquí y
// limpia sus campos propios en limpiarElemento().
const TIPOS = ["rectangulo", "rombo", "elipse", "flecha", "texto", "lapiz", "resaltador", "imagen", "marco"];

/**
 * Datos que se guardan. `vista` añade la cámara y las preferencias (solo en el navegador).
 * Las imágenes NO van aquí: en el navegador viven en IndexedDB y en el archivo .json
 * se añaden aparte, en el campo `imagenes` (lo hace acciones.guardarArchivo).
 */
export function empaquetar(estado, vista) {
  const datos = { formato: "trazo", version: VERSION_FORMATO, elementos: estado.elementos };
  if (vista) {
    // Mientras se presenta se guarda la cámara de antes de presentar (a la que se volverá).
    datos.camara = estado.camaraAntes ?? estado.camara;
    datos.preferencias = estado.preferencias;
  }
  return datos;
}

/** Guarda en el navegador. Devuelve false si no se puede (modo privado, sin espacio...). */
export function guardarEnNavegador(datos) {
  try {
    localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(datos));
    return true;
  } catch {
    return false;
  }
}

/** Lee lo guardado en el navegador, o null si no hay nada (o está dañado). */
export function cargarDelNavegador() {
  let texto = null;
  try {
    texto = localStorage.getItem(CLAVE_GUARDADO);
  } catch {
    return null; // algunos navegadores bloquean localStorage: empezamos con la pizarra vacía
  }
  if (!texto) return null;
  const resultado = leerDibujo(texto);
  return resultado.ok ? resultado : null;
}

/**
 * Comprueba y limpia un dibujo en texto JSON.
 * Devuelve { ok: true, elementos, camara, preferencias, imagenes } o { ok: false, mensaje } con un mensaje amable.
 * `imagenes` es { id: dataURL } (solo viene en los archivos .json que llevan imágenes).
 */
export function leerDibujo(texto) {
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    return { ok: false, mensaje: "No se puede leer este archivo. ¿Seguro que es un dibujo guardado con Hospitalia-Pizarra-Flujos?" };
  }
  if (!datos || datos.formato !== "trazo" || !Array.isArray(datos.elementos)) {
    return { ok: false, mensaje: "Este archivo no es un dibujo de Hospitalia-Pizarra-Flujos." };
  }
  if (typeof datos.version !== "number" || datos.version > VERSION_FORMATO) {
    return { ok: false, mensaje: "Este dibujo se guardó con una versión más nueva de Hospitalia-Pizarra-Flujos y no se puede abrir aquí." };
  }
  // Conversión de versiones antiguas. (Versión 2 → 3 solo añade el elemento marco: no hay nada que convertir.)
  // Versión 1 → 2: las flechas eran siempre rectas y con punta solo al final.
  if (datos.version < 2) {
    for (const o of datos.elementos) {
      if (o && o.tipo === "flecha") Object.assign(o, { conector: "recta", puntaInicio: "ninguna", puntaFin: "flecha" });
    }
  }

  const vistos = new Set();
  const elementos = [];
  for (const bruto of datos.elementos) {
    const el = limpiarElemento(bruto);
    if (!el) continue;
    if (vistos.has(el.id)) el.id = nuevoId(); // dos elementos con el mismo id darían problemas
    vistos.add(el.id);
    elementos.push(el);
  }
  if (datos.elementos.length > 0 && elementos.length === 0) {
    return { ok: false, mensaje: "El archivo no tiene ningún elemento que la pizarra entienda." };
  }
  return {
    ok: true,
    elementos: marcosAlFondo(elementos), // los marcos siempre al fondo, en su orden
    camara: limpiarCamara(datos.camara),
    preferencias: limpiarPreferencias(datos.preferencias),
    imagenes: limpiarImagenes(datos.imagenes),
  };
}

/** Descarga un archivo creado en el navegador (por ejemplo, un dibujo o una imagen). */
export function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // Se libera la memoria un poco después, cuando la descarga ya ha empezado.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Fecha de hoy como AAAA-MM-DD (hora local), para los nombres de archivo. */
export function fechaHoy() {
  const hoy = new Date();
  const dos = (n) => String(n).padStart(2, "0");
  return `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}`;
}

// ---------------------------------------------------------------------------
// Limpieza: nunca nos fiamos de un archivo de fuera. Lo que no tenga sentido
// se descarta o se cambia por un valor por defecto.
// ---------------------------------------------------------------------------

function numero(valor, porDefecto = 0) {
  return Number.isFinite(valor) ? valor : porDefecto;
}

function limpiarElemento(o) {
  if (!o || typeof o !== "object" || !TIPOS.includes(o.tipo)) return null;
  const el = {
    id: typeof o.id === "string" && o.id ? o.id : nuevoId(),
    tipo: o.tipo,
    trazo: typeof o.trazo === "string" && /^#[0-9a-f]{6}$/i.test(o.trazo) ? o.trazo.toUpperCase() : TINTA,
    relleno: o.relleno === "suave" ? "suave" : "ninguno",
    grosor: GROSORES.includes(o.grosor) ? o.grosor : 2,
    linea: o.linea === "discontinua" ? "discontinua" : "continua",
    texto: typeof o.texto === "string" ? o.texto : "",
    tamano: Math.min(400, Math.max(6, numero(o.tamano, TAMANO_TEXTO))),
    semilla: Number.isInteger(o.semilla) ? o.semilla : nuevaSemilla(),
  };
  if (el.tipo === "flecha") {
    el.x1 = numero(o.x1);
    el.y1 = numero(o.y1);
    el.x2 = numero(o.x2);
    el.y2 = numero(o.y2);
    el.desde = typeof o.desde === "string" ? o.desde : null;
    el.hasta = typeof o.hasta === "string" ? o.hasta : null;
    el.conector = TIPOS_CONECTOR.includes(o.conector) ? o.conector : "recta";
    el.puntaInicio = TIPOS_PUNTA.includes(o.puntaInicio) ? o.puntaInicio : "ninguna";
    el.puntaFin = TIPOS_PUNTA.includes(o.puntaFin) ? o.puntaFin : "flecha";
    // Ajustes de la persona: desplazamiento de cada tramo (esquinas) y doblez (curva).
    el.ajustes = Array.isArray(o.ajustes) ? o.ajustes.slice(0, 20).map((n) => numero(n)) : [];
    el.doblez = numero(o.doblez);
    // `camino` y `controles` no se leen: se recalculan solos al abrir.
  } else {
    el.x = numero(o.x);
    el.y = numero(o.y);
    el.ancho = Math.abs(numero(o.ancho));
    el.alto = Math.abs(numero(o.alto));
  }
  if (el.tipo === "lapiz" || el.tipo === "resaltador") {
    // Puntos del trazo libre: pares de números entre 0 y 1. Sin ninguno válido, el trazo se descarta.
    const puntos = Array.isArray(o.puntos) ? o.puntos : [];
    el.puntos = puntos
      .filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
      .map(([u, v]) => [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))]);
    if (el.puntos.length === 0) return null;
    el.texto = ""; // un trazo libre no lleva texto
  }
  if (el.tipo === "imagen") {
    // Sin identificador de datos, la imagen no se podría mostrar: se descarta.
    if (typeof o.imagenId !== "string" || !o.imagenId) return null;
    el.imagenId = o.imagenId;
    el.borde = o.borde === "linea" ? "linea" : "ninguno";
    el.esquinas = o.esquinas === "redondas" ? "redondas" : "rectas";
    el.relleno = "ninguno";
    el.linea = "continua";
    el.texto = ""; // una imagen no lleva texto dentro
  }
  if (el.tipo === "marco") {
    // Marco (diapositiva): solo su caja y su nombre. Sin relleno ni texto dentro.
    el.nombre = typeof o.nombre === "string" && o.nombre.trim() ? o.nombre.replace(/\s+/g, " ").trim().slice(0, 120) : "Marco";
    el.texto = "";
    el.relleno = "ninguno";
    el.linea = "discontinua";
    el.grosor = 1;
    if (el.ancho < 1 || el.alto < 1) return null; // un marco sin tamaño no sirve
  }
  // Un texto suelto vacío no se ve ni se puede seleccionar: se descarta.
  if (el.tipo === "texto" && !el.texto.trim()) return null;
  return el;
}

function limpiarCamara(c) {
  if (!c || typeof c !== "object") return null;
  return { x: numero(c.x), y: numero(c.y), zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, numero(c.zoom, 1))) };
}

function limpiarPreferencias(p) {
  if (!p || typeof p !== "object") return null;
  return {
    cuadricula: typeof p.cuadricula === "boolean" ? p.cuadricula : true,
    oscuro: typeof p.oscuro === "boolean" ? p.oscuro : false,
    // Último tipo de línea y puntas elegidos para las flechas.
    conector: TIPOS_CONECTOR.includes(p.conector) ? p.conector : "recta",
    puntaInicio: TIPOS_PUNTA.includes(p.puntaInicio) ? p.puntaInicio : "ninguna",
    puntaFin: TIPOS_PUNTA.includes(p.puntaFin) ? p.puntaFin : "flecha",
  };
}

// Imágenes incrustadas en un archivo .json: solo se aceptan dataURL de imagen.
function limpiarImagenes(imagenes) {
  const limpias = {};
  if (!imagenes || typeof imagenes !== "object") return limpias;
  for (const [id, url] of Object.entries(imagenes)) {
    if (id && typeof url === "string" && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(url)) limpias[id] = url;
  }
  return limpias;
}
