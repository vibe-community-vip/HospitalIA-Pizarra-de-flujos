// Acciones de la app: lo que se puede hacer con un botón o con un atajo de teclado.
// Tanto los botones (interfaz.js) como el teclado (app.js) llaman a estas funciones,
// así cada acción está escrita una sola vez.

import { estado, cambio, seleccionados, nuevoId, aMundo, crearElemento, marcosAlFondo, siguienteNombreMarco } from "./estado.js";
import { ZOOM_MIN, ZOOM_MAX, PASOS_ZOOM, DESPLAZAMIENTO_DUPLICADO, ANCHO_IMAGEN_NUEVA } from "./constantes.js";
import { recalcularFlechas, limitesDe, ajustarAlTexto, esForma, conContenidoDeMarcos } from "./geometria.js";
import * as historial from "./historial.js";
import { empaquetar, descargar, fechaHoy, leerDibujo } from "./archivos.js";
import { avisar, preguntar } from "./avisos.js";
import { esArchivoDeImagen, prepararArchivoDeImagen, guardarImagen, idsDeImagenes, leerDatos } from "./imagenes.js";

/** Da por terminado un cambio: lo apunta en el historial (para deshacer) y avisa. */
export function confirmarCambio() {
  estado.elementos = marcosAlFondo(estado.elementos); // los marcos siempre detrás de todo
  historial.confirmar(estado.elementos);
  cambio();
}

// ---------------------------------------------------------------------------
// Herramientas y estilo
// ---------------------------------------------------------------------------

export function elegirHerramienta(nombre) {
  estado.herramienta = nombre;
  // Con una herramienta que no es "seleccionar" se suelta la selección:
  // así el panel de estilo decide cómo serán los elementos nuevos.
  if (nombre !== "seleccionar") estado.seleccion.clear();
  estado.resaltado = null;
  if (nombre !== "laser") estado.punteroLaser = null;
  cambio();
}

// Opciones del panel que solo tienen las flechas y las imágenes.
const ESTILO_FLECHA = ["conector", "puntaInicio", "puntaFin"];
const ESTILO_IMAGEN = ["borde", "esquinas"];

/** ¿Tiene sentido esta propiedad de estilo en este elemento? (un texto no tiene relleno ni grosor) */
export function admiteEstilo(el, propiedad) {
  if (el.tipo === "marco") return false; // un marco no tiene estilo: siempre borde fino discontinuo
  if (propiedad === "trazo") return true; // en la imagen, el color de su borde
  if (ESTILO_FLECHA.includes(propiedad)) return el.tipo === "flecha";
  if (ESTILO_IMAGEN.includes(propiedad)) return el.tipo === "imagen";
  if (propiedad === "relleno") return esForma(el);
  // Un marcatextos discontinuo no tiene sentido; el borde de una imagen siempre es continuo.
  if (propiedad === "linea") return !["texto", "resaltador", "imagen"].includes(el.tipo);
  return el.tipo !== "texto"; // grosor (en la imagen, el de su borde)
}

/**
 * Estilo que se está editando sin selección: el del resaltador si es la herramienta activa
 * (tiene su propio color amarillo), o el general.
 */
export function estiloEnUso() {
  return estado.seleccion.size === 0 && estado.herramienta === "resaltador" ? estado.estiloResaltador : estado.estilo;
}

/** Cambia el estilo de lo seleccionado y también el de los próximos elementos. */
export function aplicarEstilo(propiedad, valor) {
  if (ESTILO_FLECHA.includes(propiedad)) {
    // El tipo de línea y las puntas se recuerdan en las preferencias (se guardan) para las flechas siguientes.
    estado.preferencias[propiedad] = valor;
  } else if (!ESTILO_IMAGEN.includes(propiedad)) {
    const conResaltador = estado.herramienta === "resaltador" || seleccionados().some((el) => el.tipo === "resaltador");
    if (conResaltador && propiedad in estado.estiloResaltador) estado.estiloResaltador[propiedad] = valor;
    if (estiloEnUso() === estado.estilo) estado.estilo[propiedad] = valor;
  }
  for (const el of seleccionados()) {
    if (admiteEstilo(el, propiedad)) el[propiedad] = valor;
  }
  recalcularFlechas(estado.elementos); // el grosor cambia el hueco entre flecha y forma
  confirmarCambio();
}

// ---------------------------------------------------------------------------
// Editar la selección
// ---------------------------------------------------------------------------

export function seleccionarTodo() {
  estado.herramienta = "seleccionar";
  estado.seleccion = new Set(estado.elementos.map((el) => el.id));
  cambio();
}

export function borrarElementos(ids) {
  if (ids.size === 0) return;
  estado.elementos = estado.elementos.filter((el) => !ids.has(el.id));
  estado.seleccion = new Set([...estado.seleccion].filter((id) => !ids.has(id)));
  recalcularFlechas(estado.elementos); // las flechas enganchadas a lo borrado se sueltan
  confirmarCambio();
}

export function borrarSeleccion() {
  borrarElementos(new Set(estado.seleccion));
}

/** Copia lo seleccionado 10 px más abajo y a la derecha, y selecciona la copia. */
export function duplicar() {
  const originales = seleccionados();
  if (originales.length === 0) return;
  const idNuevo = new Map(); // id original -> id de su copia
  const copias = originales.map((el) => {
    const copia = structuredClone(el);
    copia.id = nuevoId();
    idNuevo.set(el.id, copia.id);
    return copia;
  });
  for (const copia of copias) {
    if (copia.tipo === "flecha") {
      // Si su forma también se ha copiado, la copia de la flecha se engancha a la copia de la forma.
      // Si no, se suelta (si no, se quedaría encima de la original).
      copia.desde = (copia.desde && idNuevo.get(copia.desde)) || null;
      copia.hasta = (copia.hasta && idNuevo.get(copia.hasta)) || null;
    }
    // La copia de un marco recibe un nombre nuevo («Marco N»).
    if (copia.tipo === "marco") copia.nombre = siguienteNombreMarco([...estado.elementos, ...copias]);
    moverElemento(copia, DESPLAZAMIENTO_DUPLICADO, DESPLAZAMIENTO_DUPLICADO);
  }
  estado.elementos.push(...copias);
  estado.seleccion = new Set(copias.map((c) => c.id));
  recalcularFlechas(estado.elementos);
  confirmarCambio();
}

// Los marcos no se reordenan con frente/fondo: siempre están al fondo y su orden es el de la presentación.
const seleccionSinMarcos = () => seleccionados().filter((el) => el.tipo !== "marco");

/** Lleva lo seleccionado encima de todo (al final de la lista, que se pinta lo último). */
export function traerAlFrente() {
  const mover = seleccionSinMarcos();
  const resto = estado.elementos.filter((el) => !mover.includes(el));
  estado.elementos = [...resto, ...mover];
  confirmarCambio(); // confirmarCambio vuelve a dejar los marcos al fondo
}

/** Lleva lo seleccionado debajo de todo (al principio de la lista, pero por delante de los marcos). */
export function enviarAlFondo() {
  const mover = seleccionSinMarcos();
  const resto = estado.elementos.filter((el) => !mover.includes(el));
  estado.elementos = [...mover, ...resto];
  confirmarCambio();
}

/** Sube (-1) o baja (+1) un marco en el orden de presentación. */
export function moverMarco(id, direccion) {
  const lista = estado.elementos;
  const i = lista.findIndex((el) => el.id === id);
  if (i < 0) return;
  // Busca el marco vecino en esa dirección y se intercambian.
  let j = i + direccion;
  while (j >= 0 && j < lista.length && lista[j].tipo !== "marco") j += direccion;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  confirmarCambio();
}

export function moverElemento(el, dx, dy) {
  if (el.tipo === "flecha") {
    el.x1 += dx;
    el.y1 += dy;
    el.x2 += dx;
    el.y2 += dy;
  } else {
    el.x += dx;
    el.y += dy;
  }
}

/**
 * Al mover o redimensionar una flecha sin su forma, el extremo enganchado se suelta;
 * si no, la forma tiraría de él y la flecha no se podría mover.
 */
export function soltarFlechasQueSeMuevenSolas(idsQueSeMueven = estado.seleccion) {
  for (const el of estado.elementos) {
    if (el.tipo !== "flecha" || !idsQueSeMueven.has(el.id)) continue;
    if (el.desde && !idsQueSeMueven.has(el.desde)) el.desde = null;
    if (el.hasta && !idsQueSeMueven.has(el.hasta)) el.hasta = null;
  }
}

/** Mueve la selección con el teclado. El paso al historial se hace al soltar la tecla. */
export function moverSeleccion(dx, dy) {
  // Con un marco se mueve también lo que tiene dentro.
  const sel = conContenidoDeMarcos(seleccionados(), estado.elementos);
  if (sel.length === 0) return;
  soltarFlechasQueSeMuevenSolas(new Set(sel.map((el) => el.id)));
  for (const el of sel) moverElemento(el, dx, dy);
  recalcularFlechas(estado.elementos);
  cambio();
}

// ---------------------------------------------------------------------------
// Deshacer y rehacer
// ---------------------------------------------------------------------------

export function deshacer() {
  historial.confirmar(estado.elementos); // por si quedaba un cambio sin apuntar
  const elementos = historial.deshacer();
  if (elementos) restaurar(elementos);
}

export function rehacer() {
  const elementos = historial.rehacer();
  if (elementos) restaurar(elementos);
}

function restaurar(elementos) {
  estado.elementos = elementos;
  // La selección solo puede contener elementos que existan.
  const existen = new Set(elementos.map((el) => el.id));
  estado.seleccion = new Set([...estado.seleccion].filter((id) => existen.has(id)));
  cambio();
}

// ---------------------------------------------------------------------------
// Cámara: desplazamiento y zoom
// ---------------------------------------------------------------------------

export function desplazar(dx, dy) {
  estado.camara.x += dx;
  estado.camara.y += dy;
  cambio();
}

/** Cambia el zoom manteniendo quieto el punto de la pantalla indicado (donde está el puntero). */
export function zoomHacia(zoomNuevo, punto) {
  const camara = estado.camara;
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomNuevo));
  const mundo = aMundo(punto.x, punto.y); // qué punto del dibujo hay bajo el puntero...
  camara.zoom = zoom;
  camara.x = punto.x - mundo.x * zoom; // ...y lo volvemos a poner bajo el puntero
  camara.y = punto.y - mundo.y * zoom;
  cambio();
}

const centroVentana = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

/** Botones + y −: saltan al siguiente escalón de zoom, acercando hacia el centro de la ventana. */
export function zoomPaso(direccion) {
  const actual = estado.camara.zoom;
  const siguiente =
    direccion > 0
      ? PASOS_ZOOM.find((paso) => paso > actual + 0.001) ?? ZOOM_MAX
      : [...PASOS_ZOOM].reverse().find((paso) => paso < actual - 0.001) ?? ZOOM_MIN;
  zoomHacia(siguiente, centroVentana());
}

export function zoomAl100() {
  zoomHacia(1, centroVentana());
}

/** Centra el dibujo en la ventana (y lo aleja si no cabe). Se usa al abrir un archivo. */
export function encuadrar() {
  const camara = estado.camara;
  const b = limitesDe(estado.elementos);
  if (!b) {
    Object.assign(camara, { x: 0, y: 0, zoom: 1 });
  } else {
    const margen = 80;
    const libreX = Math.max(100, window.innerWidth - margen * 2);
    const libreY = Math.max(100, window.innerHeight - margen * 2);
    const zoom = Math.min(1, libreX / Math.max(1, b.x2 - b.x1), libreY / Math.max(1, b.y2 - b.y1));
    camara.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
    camara.x = window.innerWidth / 2 - ((b.x1 + b.x2) / 2) * camara.zoom;
    camara.y = window.innerHeight / 2 - ((b.y1 + b.y2) / 2) * camara.zoom;
  }
  cambio();
}

// ---------------------------------------------------------------------------
// Menú: archivos y preferencias
// ---------------------------------------------------------------------------

export async function guardarArchivo() {
  const datos = empaquetar(estado, false);
  // Las imágenes van incrustadas en el archivo (como dataURL), aparte de los elementos.
  const ids = idsDeImagenes(estado.elementos);
  let faltan = 0;
  if (ids.length > 0) {
    datos.imagenes = await leerDatos(ids);
    faltan = ids.filter((id) => !datos.imagenes[id]).length;
  }
  const texto = JSON.stringify(datos, null, 2);
  descargar(new Blob([texto], { type: "application/json" }), `diagrama-${fechaHoy()}.json`);
  if (faltan > 0) avisar(`Dibujo guardado, pero ${faltan === 1 ? "una imagen no se ha encontrado" : `${faltan} imágenes no se han encontrado`} en este navegador.`);
  else avisar("Dibujo guardado en tu carpeta de descargas.");
}

/** Abre un archivo .json (elegido en el menú o arrastrado a la pizarra). */
export async function abrirArchivo(archivo) {
  if (!/\.json$/i.test(archivo.name) && archivo.type !== "application/json") {
    avisar("Ese archivo no es un dibujo de Hospitalia-Pizarra-Flujos (.json) ni una imagen.");
    return;
  }
  let resultado;
  try {
    resultado = leerDibujo(await archivo.text());
  } catch {
    resultado = { ok: false, mensaje: "No se ha podido leer el archivo. Prueba otra vez." };
  }
  // Si algo falla, avisamos y el dibujo actual no se toca.
  if (!resultado.ok) {
    avisar(resultado.mensaje);
    return;
  }
  if (estado.elementos.length > 0) {
    const aceptar = await preguntar(`Ya hay un dibujo en la pizarra. ¿Quieres sustituirlo por «${archivo.name}»?`, "Sustituir");
    if (!aceptar) return;
  }
  // Las imágenes incrustadas en el archivo se guardan en este navegador.
  let sinGuardar = 0;
  for (const [id, url] of Object.entries(resultado.imagenes)) {
    try {
      const r = await guardarImagen(id, url);
      if (!r.guardada) sinGuardar++;
    } catch {
      sinGuardar++; // datos dañados: esa imagen se verá como un recuadro gris
    }
  }
  // Las medidas de los textos dependen de las fuentes de cada ordenador: se recalculan.
  for (const el of resultado.elementos) ajustarAlTexto(el);
  recalcularFlechas(resultado.elementos);
  estado.elementos = resultado.elementos;
  estado.seleccion.clear();
  estado.herramienta = "seleccionar";
  confirmarCambio(); // abrir también se puede deshacer
  encuadrar();
  if (sinGuardar > 0) avisar(`Abierto «${archivo.name}», pero algunas imágenes no se han podido guardar en este navegador (¿sin espacio?): se verán hasta que cierres la pestaña o saldrán en gris.`);
  else avisar(`Abierto «${archivo.name}».`);
}

// ---------------------------------------------------------------------------
// Imágenes
// ---------------------------------------------------------------------------

/**
 * Inserta imágenes (elegidas con el botón, arrastradas o pegadas).
 * `puntoPantalla`: dónde colocarlas (donde se soltaron); si no se indica, en el centro de la vista.
 */
export async function insertarImagenes(archivos, puntoPantalla = null) {
  const lista = [...archivos];
  const validos = lista.filter(esArchivoDeImagen);
  if (validos.length === 0) {
    avisar("Ese archivo no es una imagen. Puedes insertar PNG, JPG, GIF, WEBP o SVG.");
    return;
  }
  const punto = puntoPantalla ?? centroVentana();
  const centro = aMundo(punto.x, punto.y);
  const nuevos = [];
  let sinEspacio = false;
  let sinGuardar = false;
  let fallidas = lista.length - validos.length;
  for (const archivo of validos) {
    let datos;
    let resultado;
    const imagenId = nuevoId();
    try {
      datos = await prepararArchivoDeImagen(archivo);
      resultado = await guardarImagen(imagenId, datos.url);
    } catch {
      fallidas++; // no se ha podido leer (archivo dañado o formato que el navegador no entiende)
      continue;
    }
    if (!resultado.guardada) {
      sinGuardar = true;
      if (resultado.sinEspacio) sinEspacio = true;
    }
    // Aparece como mucho a ANCHO_IMAGEN_NUEVA píxeles por lado, sin deformarse.
    const escala = Math.min(1, ANCHO_IMAGEN_NUEVA / datos.ancho, ANCHO_IMAGEN_NUEVA / datos.alto);
    const ancho = datos.ancho * escala;
    const alto = datos.alto * escala;
    const desfase = nuevos.length * 24; // varias imágenes a la vez: un poco escalonadas
    const el = crearElemento("imagen", { x: centro.x - ancho / 2 + desfase, y: centro.y - alto / 2 + desfase, ancho, alto, imagenId });
    estado.elementos.push(el);
    nuevos.push(el.id);
  }
  if (nuevos.length > 0) {
    estado.herramienta = "seleccionar";
    estado.seleccion = new Set(nuevos);
    confirmarCambio();
  }
  // Un solo aviso, el más importante.
  if (sinEspacio) avisar("No queda espacio en este navegador para guardar la imagen. Se verá hasta que cierres la pestaña: usa Menú → Guardar archivo para conservarla.");
  else if (sinGuardar) avisar("Este navegador no deja guardar imágenes (¿ventana privada?). Se verán hasta que cierres la pestaña: usa Menú → Guardar archivo para conservarlas.");
  else if (fallidas > 0) avisar(fallidas === 1 ? "Un archivo no se ha podido leer como imagen. Prueba con PNG, JPG, GIF, WEBP o SVG." : `${fallidas} archivos no se han podido leer como imagen.`);
}

// ---------------------------------------------------------------------------
// Preferencias (el modo presentación vive en presentacion.js)
// ---------------------------------------------------------------------------

export function alternarCuadricula() {
  estado.preferencias.cuadricula = !estado.preferencias.cuadricula;
  cambio();
}

export function alternarModoOscuro() {
  estado.preferencias.oscuro = !estado.preferencias.oscuro;
  cambio();
}

export async function vaciarLienzo() {
  if (estado.elementos.length === 0) {
    avisar("El lienzo ya está vacío.");
    return;
  }
  const aceptar = await preguntar(
    "¿Vaciar el lienzo? Se borrará todo el dibujo. Podrás recuperarlo con Deshacer mientras no cierres la pestaña.",
    "Vaciar",
  );
  if (!aceptar) return;
  estado.elementos = [];
  estado.seleccion.clear();
  confirmarCambio();
}
