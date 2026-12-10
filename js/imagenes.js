// Imágenes de la pizarra: dónde se guardan sus datos y cómo se preparan al insertarlas.
//
// Una imagen pesa mucho más que el resto del dibujo, así que sus datos se guardan APARTE,
// en IndexedDB (una pequeña base de datos del navegador con mucho más espacio que localStorage).
// El elemento "imagen" del dibujo solo guarda el identificador de sus datos (`imagenId`).
// Mientras se usa la app, cada imagen ya leída se recuerda en memoria (`cache`) para no
// leerla de la base de datos en cada redibujo.

import { MAX_LADO_IMAGEN } from "./constantes.js";

const NOMBRE_BASE = "hospitalia-pizarra-imagenes";
const ALMACEN = "imagenes"; // clave = id de la imagen; valor = la imagen como dataURL ("data:image/...;base64,...")

// id -> { estado: "cargando" | "lista" | "falta", imagen: HTMLImageElement, url: dataURL, promesa }
const cache = new Map();
let avisarCarga = () => {};

/** Función a la que se avisa cuando termina de cargar una imagen (para redibujar). */
export function alCargarImagen(funcion) {
  avisarCarga = funcion;
}

/** ¿Este archivo parece una imagen? */
export function esArchivoDeImagen(archivo) {
  return (archivo.type || "").startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(archivo.name || "");
}

/** Ids de los datos de imagen que usa una lista de elementos (sin repetir). */
export function idsDeImagenes(elementos) {
  return [...new Set(elementos.filter((el) => el.tipo === "imagen").map((el) => el.imagenId))];
}

// ---------------------------------------------------------------------------
// Base de datos (IndexedDB)
// ---------------------------------------------------------------------------

let promesaBase = null;

function abrirBase() {
  if (!promesaBase) {
    promesaBase = new Promise((resolver, rechazar) => {
      if (!window.indexedDB) {
        rechazar(new Error("Este navegador no tiene IndexedDB"));
        return;
      }
      const pedido = indexedDB.open(NOMBRE_BASE, 1);
      // La primera vez se crea el "almacén" donde van las imágenes.
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(ALMACEN);
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
      pedido.onblocked = () => rechazar(new Error("La base de imágenes está bloqueada"));
    });
    // Si falla, la próxima vez se vuelve a intentar.
    promesaBase.catch(() => {
      promesaBase = null;
    });
  }
  return promesaBase;
}

/**
 * Hace una operación en la base y espera a que termine del todo.
 * `accion(almacen)` puede devolver un pedido: su resultado es lo que devuelve la promesa.
 */
async function operar(modo, accion) {
  const base = await abrirBase();
  return new Promise((resolver, rechazar) => {
    const transaccion = base.transaction(ALMACEN, modo);
    const pedido = accion(transaccion.objectStore(ALMACEN));
    transaccion.oncomplete = () => resolver(pedido ? pedido.result : undefined);
    transaccion.onerror = () => rechazar(transaccion.error);
    transaccion.onabort = () => rechazar(transaccion.error || new Error("Operación cancelada"));
  });
}

/**
 * Borra de la base las imágenes que ya no usa el dibujo. Solo se llama al arrancar:
 * durante la sesión, una imagen borrada puede volver con Deshacer.
 */
export async function limpiarNoUsadas(idsEnUso) {
  const enUso = new Set(idsEnUso);
  try {
    await operar("readwrite", (almacen) => {
      const cursor = almacen.openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        if (!enUso.has(c.key)) c.delete();
        c.continue();
      };
      return null;
    });
  } catch {
    // Sin base de datos no hay nada que limpiar.
  }
}

// ---------------------------------------------------------------------------
// Memoria (caché) de imágenes
// ---------------------------------------------------------------------------

function crearImagen(url) {
  return new Promise((resolver, rechazar) => {
    const imagen = new Image();
    imagen.onload = () => resolver(imagen);
    imagen.onerror = () => rechazar(new Error("No se pudo leer la imagen"));
    imagen.src = url;
  });
}

function cargar(id) {
  const entrada = { estado: "cargando", imagen: null, url: null, promesa: null };
  cache.set(id, entrada);
  entrada.promesa = operar("readonly", (almacen) => almacen.get(id))
    .then(async (url) => {
      if (typeof url !== "string") throw new Error("No está guardada");
      entrada.imagen = await crearImagen(url);
      entrada.url = url;
      entrada.estado = "lista";
    })
    .catch(() => {
      entrada.estado = "falta";
    })
    .finally(() => avisarCarga());
  return entrada.promesa;
}

/** La imagen lista para dibujar, o null si aún está cargando (entonces empieza a cargarla). */
export function imagenDe(id) {
  const entrada = cache.get(id);
  if (!entrada) {
    cargar(id);
    return null;
  }
  return entrada.estado === "lista" ? entrada.imagen : null;
}

/** "lista", "cargando" o "falta" (no se encuentran sus datos). */
export function estadoDeImagen(id) {
  const entrada = cache.get(id);
  return entrada ? entrada.estado : "cargando";
}

/** Espera a que estén cargadas todas estas imágenes (antes de exportar). */
export async function asegurarImagenes(ids) {
  await Promise.all(ids.map((id) => (cache.has(id) ? cache.get(id).promesa : cargar(id))));
}

/** Los datos (dataURL) de una imagen ya cargada, o null. */
export function datosDeImagen(id) {
  const entrada = cache.get(id);
  return entrada && entrada.estado === "lista" ? entrada.url : null;
}

/** Datos de varias imágenes como { id: dataURL } (para el archivo .json). Las que falten no aparecen. */
export async function leerDatos(ids) {
  await asegurarImagenes(ids);
  const datos = {};
  for (const id of ids) {
    const url = datosDeImagen(id);
    if (url) datos[id] = url;
  }
  return datos;
}

/**
 * Guarda los datos de una imagen (en memoria y en la base).
 * Devuelve { guardada: true } o, si la base falla, { guardada: false, sinEspacio }:
 * en ese caso la imagen se sigue viendo mientras no se cierre la pestaña.
 * Lanza un error si los datos no son una imagen válida.
 */
export async function guardarImagen(id, url) {
  const imagen = await crearImagen(url);
  cache.set(id, { estado: "lista", imagen, url, promesa: Promise.resolve() });
  try {
    await operar("readwrite", (almacen) => almacen.put(url, id));
    return { guardada: true, sinEspacio: false };
  } catch (error) {
    return { guardada: false, sinEspacio: Boolean(error && error.name === "QuotaExceededError") };
  }
}

// ---------------------------------------------------------------------------
// Preparar un archivo de imagen al insertarlo
// ---------------------------------------------------------------------------

/**
 * Lee un archivo de imagen y lo prepara para guardarlo:
 *  - si mide más de MAX_LADO_IMAGEN píxeles por algún lado, se reduce;
 *  - si no tiene transparencia se guarda como JPEG (calidad 0,9), que pesa menos; si la tiene, como PNG;
 *  - un SVG se convierte en PNG (así se ve igual en todas partes).
 * Devuelve { url, ancho, alto }: los datos y el tamaño original de la imagen.
 */
export async function prepararArchivoDeImagen(archivo) {
  const direccion = URL.createObjectURL(archivo);
  try {
    const imagen = await crearImagen(direccion);
    const esSVG = archivo.type === "image/svg+xml" || /\.svg$/i.test(archivo.name || "");
    // Un SVG sin tamaño propio puede medir 0: le damos uno razonable.
    const ancho = imagen.naturalWidth || 800;
    const alto = imagen.naturalHeight || 600;
    const mayor = Math.max(ancho, alto);
    // El SVG se puede ampliar sin perder nitidez (hasta el doble); el resto solo se reduce.
    const escala = esSVG ? Math.min(2, MAX_LADO_IMAGEN / mayor) : Math.min(1, MAX_LADO_IMAGEN / mayor);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(ancho * escala));
    lienzo.height = Math.max(1, Math.round(alto * escala));
    const ctx = lienzo.getContext("2d");
    ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const opaca = archivo.type === "image/jpeg" || !tieneTransparencia(ctx, lienzo.width, lienzo.height);
    const url = opaca ? lienzo.toDataURL("image/jpeg", 0.9) : lienzo.toDataURL("image/png");
    return { url, ancho, alto };
  } finally {
    URL.revokeObjectURL(direccion);
  }
}

// ¿Hay algún píxel que no sea del todo opaco?
function tieneTransparencia(ctx, ancho, alto) {
  const datos = ctx.getImageData(0, 0, ancho, alto).data;
  // Cada píxel ocupa 4 números (rojo, verde, azul y opacidad): miramos el cuarto.
  for (let i = 3; i < datos.length; i += 4) if (datos[i] < 255) return true;
  return false;
}
