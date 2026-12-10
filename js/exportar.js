// Exportar imagen: PNG (dibujando en un <canvas> aparte) o SVG (escrito como texto),
// recortado al contenido con un margen, y la ventana de exportar con su vista previa.
//
// La exportación usa siempre los colores "de papel" (fondo crema y tinta azul noche),
// aunque estés en modo oscuro: así la imagen respeta los colores que elegiste.
// Los marcos nunca se dibujan en la imagen; con "Cada marco por separado" sirven para
// recortar: un PNG por marco, exactamente del tamaño del marco.

import { estado, seleccionados, marcosDe } from "./estado.js";
import { TEMAS, MARGEN_EXPORTAR, FUENTE_DIBUJO, colorTrazo, colorRelleno, patronDiscontinuo, anchoDeLinea, OPACIDAD_RESALTADOR, COLOR_IMAGEN_CARGANDO } from "./constantes.js";
import { limites, limitesDe, cajaEtiqueta, lineasDeTexto, radioDeImagen } from "./geometria.js";
import { asegurarImagenes, datosDeImagen, idsDeImagenes } from "./imagenes.js";
import { trazadosDe, ordenesASVG } from "./trazo-a-mano.js";
import { dibujarElemento } from "./lienzo.js";
import { descargar, fechaHoy } from "./archivos.js";
import { avisar } from "./avisos.js";

const TEMA = TEMAS.claro;
// Límite de píxeles por imagen: algunos navegadores (sobre todo en móvil) no crean canvas más grandes.
const MAX_PIXELES = 16_000_000;

// ---------------------------------------------------------------------------
// Crear las imágenes
// ---------------------------------------------------------------------------

// Zona a exportar: lo que ocupan los elementos + margen, en números enteros.
function zonaExportar(elementos) {
  const b = limitesDe(elementos);
  const m = MARGEN_EXPORTAR + 4; // + 4: el temblor del trazo puede salirse un poco de la forma
  const x1 = Math.floor(b.x1 - m);
  const y1 = Math.floor(b.y1 - m);
  return { x: x1, y: y1, ancho: Math.ceil(b.x2 + m) - x1, alto: Math.ceil(b.y2 + m) - y1 };
}

// Zona exacta de un marco (para exportar cada marco por separado).
const zonaDeMarco = (m) => ({ x: m.x, y: m.y, ancho: Math.max(1, m.ancho), alto: Math.max(1, m.alto) });

/**
 * Crea un PNG. Devuelve una promesa con el archivo (Blob).
 * `zona` (opcional) recorta a un rectángulo fijo en lugar de ajustarse al contenido.
 */
export async function crearPNG(elementos, { fondo, escala, zona: zonaFija = null }) {
  await asegurarImagenes(idsDeImagenes(elementos)); // las imágenes tienen que estar cargadas para dibujarlas
  const zona = zonaFija ?? zonaExportar(elementos);
  // Si la imagen fuera enorme, se reduce la escala para que el navegador pueda crearla.
  const escalaReal = Math.min(escala, Math.sqrt(MAX_PIXELES / (zona.ancho * zona.alto)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(zona.ancho * escalaReal));
  canvas.height = Math.max(1, Math.round(zona.alto * escalaReal));
  const ctx = canvas.getContext("2d");
  if (fondo) {
    ctx.fillStyle = TEMA.fondo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  // Misma idea que la cámara de la pantalla: escala y desplazamiento para que la zona empiece en (0, 0).
  ctx.setTransform(escalaReal, 0, 0, escalaReal, -zona.x * escalaReal, -zona.y * escalaReal);
  for (const el of elementos) dibujarElemento(ctx, el, TEMA);
  return new Promise((resolver, rechazar) => {
    canvas.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error("No se pudo crear el PNG"))), "image/png");
  });
}

/**
 * Crea un SVG (texto). Se ve nítido a cualquier tamaño y se puede editar en otros programas.
 * Las imágenes tienen que estar cargadas antes (asegurarImagenes): van incrustadas como dataURL.
 */
export function crearSVG(elementos, { fondo }) {
  const zona = zonaExportar(elementos);
  const partes = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${zona.ancho}" height="${zona.alto}" viewBox="${zona.x} ${zona.y} ${zona.ancho} ${zona.alto}">`,
  ];
  if (fondo) partes.push(`<rect x="${zona.x}" y="${zona.y}" width="${zona.ancho}" height="${zona.alto}" fill="${TEMA.fondo}"/>`);
  elementos.forEach((el, i) => partes.push(elementoASVG(el, i)));
  partes.push("</svg>");
  return partes.join("\n");
}

function elementoASVG(el, indice) {
  if (el.tipo === "marco") return ""; // los marcos no salen en la imagen
  const color = colorTrazo(el.trazo, TEMA);
  if (el.tipo === "imagen") return imagenASVG(el, indice, color);
  let svg = "";
  if (el.tipo !== "texto") {
    const t = trazadosDe(el); // las mismas órdenes que en pantalla: el dibujo sale idéntico
    if (t.relleno && el.relleno === "suave") svg += `<path d="${ordenesASVG(t.relleno)}" fill="${colorRelleno(el.trazo, TEMA)}"/>`;
    const opacidad = el.tipo === "resaltador" ? ` stroke-opacity="${OPACIDAD_RESALTADOR}"` : "";
    const lapiz = `fill="none" stroke="${color}" stroke-width="${anchoDeLinea(el)}" stroke-linecap="round" stroke-linejoin="round"${opacidad}`;
    const guiones = el.linea === "discontinua" ? ` stroke-dasharray="${patronDiscontinuo(el.grosor).join(" ")}"` : "";
    let mascara = "";
    if (el.tipo === "flecha" && el.texto) {
      // Igual que en pantalla, la línea no pasa por debajo de la etiqueta:
      // una máscara blanca (se ve) con un agujero negro (no se ve) donde va el texto.
      const id = `etiqueta-${indice}`;
      const b = limites(el);
      const c = cajaEtiqueta(el);
      svg +=
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="${b.x1 - 100}" y="${b.y1 - 100}" width="${b.x2 - b.x1 + 200}" height="${b.y2 - b.y1 + 200}">` +
        `<rect x="${b.x1 - 100}" y="${b.y1 - 100}" width="${b.x2 - b.x1 + 200}" height="${b.y2 - b.y1 + 200}" fill="white"/>` +
        `<rect x="${c.x1}" y="${c.y1}" width="${c.x2 - c.x1}" height="${c.y2 - c.y1}" fill="black"/></mask>`;
      mascara = ` mask="url(#${id})"`;
    }
    svg += `<g${mascara}><path d="${ordenesASVG(t.trazo)}" ${lapiz}${guiones}/>`;
    if (t.punta) svg += `<path d="${ordenesASVG(t.punta)}" ${lapiz}/>`;
    if (t.puntasRellenas) svg += `<path d="${ordenesASVG(t.puntasRellenas)}" fill="${color}"/>`;
    svg += "</g>";
  }
  if (el.texto) {
    const { alinear, lineas } = lineasDeTexto(el);
    const ancla = alinear === "center" ? "middle" : "start";
    for (const linea of lineas) {
      svg +=
        `<text x="${redondear(linea.x)}" y="${redondear(linea.y)}" font-family="${FUENTE_DIBUJO}" font-size="${el.tamano}" ` +
        `fill="${color}" text-anchor="${ancla}" dominant-baseline="central" xml:space="preserve">${escapar(linea.texto)}</text>`;
    }
  }
  return svg;
}

// Una imagen: <image> con los datos incrustados, recortada si tiene esquinas redondeadas, y su borde.
function imagenASVG(el, indice, color) {
  const x = redondear(el.x);
  const y = redondear(el.y);
  const w = redondear(el.ancho);
  const h = redondear(el.alto);
  const r = redondear(radioDeImagen(el));
  const rx = r ? ` rx="${r}"` : "";
  const url = datosDeImagen(el.imagenId);
  let svg = "";
  if (url) {
    let recorte = "";
    if (r) {
      const id = `imagen-${indice}`;
      svg += `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"${rx}/></clipPath>`;
      recorte = ` clip-path="url(#${id})"`;
    }
    svg += `<image href="${url}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${recorte}/>`;
  } else {
    svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx} fill="${COLOR_IMAGEN_CARGANDO}"/>`;
  }
  if (el.borde === "linea") svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx} fill="none" stroke="${color}" stroke-width="${el.grosor}" stroke-linejoin="round"/>`;
  return svg;
}

const redondear = (n) => Math.round(n * 100) / 100;

// Los símbolos < > & y comillas tienen significado en SVG: se escriben "escapados".
function escapar(texto) {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** ¿Deja este navegador copiar imágenes al portapapeles? (necesita https o localhost) */
export function puedeCopiarImagen() {
  return Boolean(window.isSecureContext && navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);
}

// ---------------------------------------------------------------------------
// Ventana de exportar
// ---------------------------------------------------------------------------

const dialogo = document.getElementById("dialogo-exportar");
const formulario = document.getElementById("formulario-exportar");
const vistaPrevia = document.getElementById("vista-previa");
const mensaje = document.getElementById("exportar-mensaje");
const botonDescargar = document.getElementById("exportar-descargar");
const botonCopiar = document.getElementById("exportar-copiar");
const opcionSeleccion = formulario.querySelector('input[name="alcance"][value="seleccion"]');
const opcionMarcos = formulario.querySelector('input[name="alcance"][value="marcos"]');
const opcionTodo = formulario.querySelector('input[name="alcance"][value="todo"]');
const opcionPNG = formulario.querySelector('input[name="formato"][value="png"]');
const opcionSVG = formulario.querySelector('input[name="formato"][value="svg"]');
const grupoEscala = document.getElementById("grupo-escala");

let urlVistaPrevia = null;
let turno = 0; // para ignorar vistas previas antiguas si las opciones cambian rápido

/** Opciones elegidas en la ventana. */
function opciones() {
  const datos = new FormData(formulario);
  return {
    formato: datos.get("formato"),
    alcance: datos.get("alcance"),
    fondo: datos.get("fondo") === "con",
    escala: Number(datos.get("escala")) || 1,
  };
}

// Lo que sale en la imagen: nunca los marcos (ni su borde ni su nombre).
function elementosAExportar(o) {
  const lista = o.alcance === "seleccion" ? seleccionados() : estado.elementos;
  return lista.filter((el) => el.tipo !== "marco");
}

export function abrirExportar() {
  // "Solo la selección" solo tiene sentido si hay algo seleccionado.
  const haySeleccion = estado.seleccion.size > 0;
  opcionSeleccion.disabled = !haySeleccion;
  if (!haySeleccion && opcionSeleccion.checked) opcionTodo.checked = true;
  // "Cada marco por separado" solo aparece si hay marcos.
  const hayMarcos = marcosDe().length > 0;
  opcionMarcos.closest("label").hidden = !hayMarcos;
  if (!hayMarcos && opcionMarcos.checked) opcionTodo.checked = true;
  // Si el navegador no permite copiar imágenes, el botón no aparece.
  botonCopiar.hidden = !puedeCopiarImagen();
  mensaje.textContent = "";
  dialogo.showModal();
  actualizarVistaPrevia();
}

async function actualizarVistaPrevia() {
  const miTurno = ++turno;
  // Cada marco por separado: solo PNG.
  const porMarcos = opcionMarcos.checked;
  if (porMarcos) opcionPNG.checked = true;
  opcionSVG.disabled = porMarcos;
  // La escala solo cuenta en PNG. Se decide antes de leer las opciones porque
  // un grupo desactivado no entra en el formulario.
  grupoEscala.disabled = new FormData(formulario).get("formato") !== "png";
  const o = opciones();
  const elementos = elementosAExportar(o);
  const marcos = marcosDe();
  const vacio = porMarcos ? marcos.length === 0 : elementos.length === 0;
  botonDescargar.disabled = vacio;
  botonCopiar.disabled = vacio || porMarcos; // copiar solo copia una imagen
  if (vacio) {
    vistaPrevia.hidden = true;
    mensaje.textContent = "Todavía no hay nada que exportar: dibuja algo primero.";
    return;
  }
  mensaje.textContent = porMarcos ? `Se descargará un PNG por marco (${marcos.length}). Vista previa: «${marcos[0].nombre}».` : "";
  try {
    // En "cada marco", la vista previa es el primer marco.
    const archivo = porMarcos ? await crearPNG(elementos, { ...o, zona: zonaDeMarco(marcos[0]) }) : await crearArchivo(o, elementos);
    if (miTurno !== turno) return; // mientras tanto se cambió alguna opción
    if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia);
    urlVistaPrevia = URL.createObjectURL(archivo);
    vistaPrevia.src = urlVistaPrevia;
    vistaPrevia.hidden = false;
  } catch {
    mensaje.textContent = "No se ha podido preparar la vista previa.";
  }
}

async function crearArchivo(o, elementos) {
  if (o.formato === "svg") {
    await asegurarImagenes(idsDeImagenes(elementos));
    return new Blob([crearSVG(elementos, o)], { type: "image/svg+xml" });
  }
  return crearPNG(elementos, o);
}

formulario.addEventListener("change", actualizarVistaPrevia);

botonDescargar.addEventListener("click", async () => {
  const o = opciones();
  if (o.alcance === "marcos") {
    descargarCadaMarco(o);
    return;
  }
  const elementos = elementosAExportar(o);
  if (elementos.length === 0) return;
  try {
    const archivo = await crearArchivo(o, elementos);
    descargar(archivo, `trazo-${fechaHoy()}.${o.formato}`);
    dialogo.close();
    avisar("Imagen descargada.");
  } catch {
    mensaje.textContent = "No se ha podido crear la imagen. Prueba con una escala más pequeña.";
  }
});

botonCopiar.addEventListener("click", async () => {
  const o = opciones();
  const elementos = elementosAExportar(o);
  if (elementos.length === 0) return;
  const opcionesPNG = { fondo: o.fondo, escala: o.escala };
  try {
    // Safari exige crear el ClipboardItem en el mismo clic, con la imagen como "promesa".
    await navigator.clipboard.write([new ClipboardItem({ "image/png": crearPNG(elementos, opcionesPNG) })]);
  } catch {
    // Algunos navegadores no aceptan promesas: segundo intento con la imagen ya creada.
    try {
      const blob = await crearPNG(elementos, opcionesPNG);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    } catch {
      mensaje.textContent = "El navegador no ha dejado copiar la imagen. Puedes descargarla en su lugar.";
      return;
    }
  }
  dialogo.close();
  avisar("Imagen PNG copiada. Ya puedes pegarla en un documento o un correo.");
});

// Nombre de archivo sin caracteres que los sistemas no admiten (\ / : * ? " < > |).
function nombreDeArchivo(texto) {
  const limpio = texto
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");
  return limpio || "marco";
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/** Descarga un PNG por marco, recortado exactamente al marco, espaciados para que el navegador no los bloquee. */
async function descargarCadaMarco(o) {
  const marcos = marcosDe();
  if (marcos.length === 0) return;
  const elementos = elementosAExportar(o);
  const usados = new Map(); // nombres repetidos: «pizarra Portada (2).png»
  botonDescargar.disabled = true;
  try {
    for (let i = 0; i < marcos.length; i++) {
      mensaje.textContent = `Preparando ${i + 1} de ${marcos.length}…`;
      const blob = await crearPNG(elementos, { fondo: o.fondo, escala: o.escala, zona: zonaDeMarco(marcos[i]) });
      const base = `pizarra ${nombreDeArchivo(marcos[i].nombre)}`;
      const veces = (usados.get(base) || 0) + 1;
      usados.set(base, veces);
      descargar(blob, veces > 1 ? `${base} (${veces}).png` : `${base}.png`);
      if (i < marcos.length - 1) await esperar(300);
    }
    dialogo.close();
    avisar(marcos.length === 1 ? "Imagen del marco descargada." : `${marcos.length} imágenes descargadas, una por marco.`);
  } catch {
    mensaje.textContent = "No se han podido crear las imágenes. Prueba con una escala más pequeña.";
  } finally {
    botonDescargar.disabled = false;
  }
}

// Al cerrar la ventana se libera la memoria de la vista previa.
dialogo.addEventListener("close", () => {
  turno++;
  if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia);
  urlVistaPrevia = null;
  vistaPrevia.removeAttribute("src");
});
