// Los paneles flotantes: barra de herramientas, panel de estilo, zoom, deshacer, menú,
// panel de marcos, botón Presentar y la barrita del modo presentación.
// `prepararInterfaz` conecta cada botón con su acción una sola vez;
// `actualizarInterfaz` pone cada botón en su estado (activo, desactivado...) tras cada cambio.

import { estado, seleccionados, buscar, marcosDe } from "./estado.js";
import { PALETA, TINTA, ACENTO, TEMAS, FORMAS, HERRAMIENTAS_DE_DIBUJO } from "./constantes.js";
import { trazadosDelLogo, trazarEnCanvas } from "./trazo-a-mano.js";
import { puedeDeshacer, puedeRehacer } from "./historial.js";
import { abrirExportar } from "./exportar.js";
import * as acciones from "./acciones.js";
import * as presentacion from "./presentacion.js";
import { editarTexto } from "./editor-texto.js";

const $ = (id) => document.getElementById(id);

const panelEstilo = $("panel-estilo");
const listaMenu = $("menu-lista");
const botonMenu = $("boton-menu");
const entradaArchivo = $("entrada-archivo");
const entradaImagen = $("entrada-imagen");
const panelMarcos = $("panel-marcos");
const botonMarcos = $("boton-marcos");
const listaMarcos = $("lista-marcos");

export function prepararInterfaz() {
  // Barra de herramientas
  for (const boton of document.querySelectorAll("[data-herramienta]")) {
    boton.addEventListener("click", () => acciones.elegirHerramienta(boton.dataset.herramienta));
  }

  // Botón de imagen (no es una herramienta: abre el selector de archivos)
  $("boton-imagen").addEventListener("click", abrirSelectorImagen);
  entradaImagen.addEventListener("change", () => {
    const archivos = [...entradaImagen.files];
    entradaImagen.value = ""; // así se puede volver a elegir el mismo archivo
    if (archivos.length > 0) acciones.insertarImagenes(archivos);
  });

  // Muestras de color: se crean desde la paleta para no repetir los colores en el HTML.
  // Hay dos juegos: el del panel de estilo y el de la barra del modo presentación.
  for (const contenedor of [$("colores"), $("colores-presentacion")]) {
    for (const { nombre, color } of PALETA) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "muestra";
      boton.dataset.estilo = "trazo";
      boton.dataset.valor = color;
      boton.title = nombre;
      boton.setAttribute("aria-label", nombre);
      // La tinta se ve clara en modo oscuro: la muestra usa la variable CSS que cambia con el tema.
      boton.style.setProperty("--muestra", color === TINTA ? "var(--tinta)" : color);
      contenedor.append(boton);
    }
  }

  // Botones de estilo (color, relleno, grosor, línea): todos llevan data-estilo y data-valor.
  for (const boton of document.querySelectorAll("[data-estilo]")) {
    boton.addEventListener("click", () => {
      const { estilo, valor } = boton.dataset;
      acciones.aplicarEstilo(estilo, estilo === "grosor" ? Number(valor) : valor);
    });
  }

  // Acciones sobre la selección
  $("accion-duplicar").addEventListener("click", acciones.duplicar);
  $("accion-borrar").addEventListener("click", acciones.borrarSeleccion);
  $("accion-frente").addEventListener("click", acciones.traerAlFrente);
  $("accion-fondo").addEventListener("click", acciones.enviarAlFondo);

  // Zoom, deshacer y rehacer
  $("zoom-menos").addEventListener("click", () => acciones.zoomPaso(-1));
  $("zoom-mas").addEventListener("click", () => acciones.zoomPaso(1));
  $("zoom-valor").addEventListener("click", acciones.zoomAl100);
  $("deshacer").addEventListener("click", acciones.deshacer);
  $("rehacer").addEventListener("click", acciones.rehacer);

  // Presentar y panel de marcos (arriba a la derecha)
  $("boton-presentar").addEventListener("click", presentacion.entrarPresentacion);
  botonMarcos.addEventListener("click", () => (panelMarcosAbierto() ? cerrarPanelMarcos() : abrirPanelMarcos()));
  listaMarcos.addEventListener("click", alPulsarEnListaMarcos);

  // Barrita del modo presentación
  const barra = $("barra-presentacion");
  // Los botones de la barrita no toman el foco: así la barra espaciadora sigue pasando de marco.
  barra.addEventListener("mousedown", (evento) => evento.preventDefault());
  $("presentacion-anterior").addEventListener("click", presentacion.anterior);
  $("presentacion-siguiente").addEventListener("click", presentacion.siguiente);
  $("presentacion-laser").addEventListener("click", () => presentacion.alternarHerramientaPresentacion("laser"));
  $("presentacion-lapiz").addEventListener("click", () => presentacion.alternarHerramientaPresentacion("lapiz"));
  $("presentacion-deshacer").addEventListener("click", presentacion.deshacerTrazoTemporal);
  $("presentacion-salir").addEventListener("click", presentacion.salirPresentacion);

  // Menú
  botonMenu.addEventListener("click", () => (menuAbierto() ? cerrarMenu() : abrirMenu()));
  listaMenu.addEventListener("click", (evento) => {
    const opcion = evento.target.closest("[data-menu]");
    if (!opcion) return;
    cerrarMenu();
    switch (opcion.dataset.menu) {
      case "abrir":
        entradaArchivo.click();
        break;
      case "guardar":
        acciones.guardarArchivo();
        break;
      case "exportar":
        abrirExportar();
        break;
      case "presentacion":
        presentacion.entrarPresentacion();
        break;
      case "cuadricula":
        acciones.alternarCuadricula();
        break;
      case "oscuro":
        acciones.alternarModoOscuro();
        break;
      case "vaciar":
        acciones.vaciarLienzo();
        break;
    }
  });
  // Un clic fuera del menú o del panel de marcos los cierra. No se cancela el clic:
  // sigue haciendo lo suyo (seleccionar, dibujar...), así no hay que hacer dos clics.
  document.addEventListener("pointerdown", (evento) => {
    if (menuAbierto() && !evento.target.closest(".menu")) cerrarMenu();
    if (panelMarcosAbierto() && !evento.target.closest(".marcos-contenedor")) cerrarPanelMarcos();
  });

  // Abrir archivo con el selector del sistema
  entradaArchivo.addEventListener("change", () => {
    const archivo = entradaArchivo.files[0];
    entradaArchivo.value = ""; // así se puede volver a elegir el mismo archivo
    if (archivo) acciones.abrirArchivo(archivo);
  });

  pintarLogos();
}

/** Abre el selector de archivos del sistema para insertar imágenes (botón o tecla I). */
export function abrirSelectorImagen() {
  entradaImagen.click();
}

export function menuAbierto() {
  return !listaMenu.hidden;
}

export function abrirMenu() {
  listaMenu.hidden = false;
  botonMenu.setAttribute("aria-expanded", "true");
}

export function cerrarMenu() {
  listaMenu.hidden = true;
  botonMenu.setAttribute("aria-expanded", "false");
}

// ---------------------------------------------------------------------------
// Panel de marcos: la lista de diapositivas en orden de presentación
// ---------------------------------------------------------------------------

export function panelMarcosAbierto() {
  return !panelMarcos.hidden;
}

export function abrirPanelMarcos() {
  cerrarMenu();
  panelMarcos.hidden = false;
  botonMarcos.setAttribute("aria-expanded", "true");
  pintarListaMarcos();
}

export function cerrarPanelMarcos() {
  panelMarcos.hidden = true;
  botonMarcos.setAttribute("aria-expanded", "false");
}

// Iconos de los botones de cada fila (texto fijo, sin datos de la persona).
const ICONOS_MARCO = {
  renombrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5h4l10-10-4-4-10 10Zm9-13 4 4"/></svg>',
  subir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>',
  bajar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6 6 6-6"/></svg>',
  borrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.8h4V7M7 7l.8 12.2h8.4L17 7"/></svg>',
};
const TITULOS_MARCO = { renombrar: "Cambiar nombre", subir: "Subir", bajar: "Bajar", borrar: "Borrar marco" };

let ordenPintado = ""; // ids de los marcos de la lista pintada, para no rehacerla si no cambia

// Crea una fila: [número y nombre = ir al marco] [cambiar nombre] [subir] [bajar] [borrar].
function crearFilaMarco(id) {
  const fila = document.createElement("li");
  fila.dataset.id = id;
  const ir = document.createElement("button");
  ir.type = "button";
  ir.className = "marco-ir";
  ir.dataset.accion = "ir";
  ir.title = "Ir al marco";
  const numero = document.createElement("span");
  numero.className = "marco-numero";
  const nombre = document.createElement("span");
  nombre.className = "marco-nombre";
  ir.append(numero, nombre);
  fila.append(ir);
  for (const accion of ["renombrar", "subir", "bajar", "borrar"]) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton-icono";
    boton.dataset.accion = accion;
    boton.title = TITULOS_MARCO[accion];
    boton.setAttribute("aria-label", TITULOS_MARCO[accion]);
    boton.innerHTML = ICONOS_MARCO[accion];
    fila.append(boton);
  }
  return fila;
}

/**
 * Pone la lista al día. Si los marcos y su orden no cambian, solo se actualizan los textos
 * (así un botón no desaparece entre pulsarlo y soltarlo).
 */
function pintarListaMarcos() {
  const marcos = marcosDe();
  $("marcos-vacio").hidden = marcos.length > 0;
  const orden = marcos.map((m) => m.id).join(",");
  if (orden !== ordenPintado) {
    ordenPintado = orden;
    listaMarcos.textContent = ""; // vacía la lista
    for (const m of marcos) listaMarcos.append(crearFilaMarco(m.id));
  }
  marcos.forEach((m, i) => {
    const fila = listaMarcos.children[i];
    fila.querySelector(".marco-numero").textContent = `${i + 1}.`;
    fila.querySelector(".marco-nombre").textContent = m.nombre;
    fila.querySelector('[data-accion="subir"]').disabled = i === 0;
    fila.querySelector('[data-accion="bajar"]').disabled = i === marcos.length - 1;
    fila.classList.toggle("seleccionado", estado.seleccion.has(m.id));
  });
}

function alPulsarEnListaMarcos(evento) {
  const boton = evento.target.closest("[data-accion]");
  const fila = evento.target.closest("li");
  if (!boton || !fila) return;
  const id = fila.dataset.id;
  switch (boton.dataset.accion) {
    case "ir":
      presentacion.irAMarco(id);
      break;
    case "renombrar": {
      // Se va al marco y se escribe el nombre en su sitio (el mismo cuadro de texto de siempre).
      presentacion.irAMarco(id);
      const marco = buscar(id);
      if (marco) editarTexto(marco);
      break;
    }
    case "subir":
      acciones.moverMarco(id, -1);
      break;
    case "bajar":
      acciones.moverMarco(id, 1);
      break;
    case "borrar":
      acciones.borrarElementos(new Set([id]));
      break;
  }
}

/** Pone cada control en su sitio según el estado. Se llama tras cada cambio. */
export function actualizarInterfaz() {
  // Tema claro u oscuro: el CSS cambia de colores con el atributo data-tema.
  const tema = estado.preferencias.oscuro ? "oscuro" : "claro";
  if (document.documentElement.dataset.tema !== tema) {
    document.documentElement.dataset.tema = tema;
    document.querySelector('meta[name="theme-color"]').content = TEMAS[tema].fondo;
    pintarLogos();
  }

  // Modo presentación: el CSS oculta los paneles normales con data-presentacion en <html>.
  const presentando = estado.presentacion ? "si" : "no";
  if (document.documentElement.dataset.presentacion !== presentando) {
    document.documentElement.dataset.presentacion = presentando;
    if (estado.presentacion) {
      cerrarMenu();
      cerrarPanelMarcos();
    }
  }
  $("barra-presentacion").hidden = !estado.presentacion;
  if (estado.presentacion) {
    const { actual, total } = presentacion.infoPresentacion();
    $("presentacion-contador").textContent = `${actual} / ${total}`;
    $("presentacion-anterior").disabled = actual <= 1;
    $("presentacion-siguiente").disabled = actual >= total;
    $("presentacion-laser").setAttribute("aria-pressed", String(estado.herramienta === "laser"));
    $("presentacion-lapiz").setAttribute("aria-pressed", String(estado.herramienta === "lapiz"));
    $("presentacion-deshacer").disabled = estado.trazosPresentacion.length === 0;
    for (const boton of $("barra-presentacion").querySelectorAll("[data-estilo]")) {
      boton.setAttribute("aria-pressed", String(acciones.estiloEnUso().trazo === boton.dataset.valor));
    }
  }

  // Panel de marcos
  if (panelMarcosAbierto()) pintarListaMarcos();

  // Herramienta activa
  for (const boton of document.querySelectorAll("[data-herramienta]")) {
    boton.setAttribute("aria-pressed", String(boton.dataset.herramienta === estado.herramienta));
  }

  // Panel de estilo: visible con algo seleccionado o con una herramienta de dibujo.
  const sel = seleccionados();
  const tipos = new Set(sel.map((el) => el.tipo));
  // Las herramientas de dibujo se llaman igual que el tipo de elemento que crean.
  if (sel.length === 0 && HERRAMIENTAS_DE_DIBUJO.includes(estado.herramienta)) tipos.add(estado.herramienta);
  panelEstilo.hidden = tipos.size === 0;
  if (!panelEstilo.hidden) {
    // Un marco no tiene estilo (color, grosor...): con solo marcos quedan las acciones.
    $("grupo-trazo").hidden = tipos.size === 1 && tipos.has("marco");
    const hayForma = [...tipos].some((tipo) => FORMAS.includes(tipo));
    const hayTipoLinea = hayForma || tipos.has("flecha") || tipos.has("lapiz");
    const hayImagen = tipos.has("imagen");
    $("grupo-relleno").hidden = !hayForma;
    $("grupo-grosor").hidden = !(hayTipoLinea || tipos.has("resaltador") || hayImagen);
    $("grupo-linea").hidden = !hayTipoLinea; // el resaltador siempre es continuo
    $("grupo-conector").hidden = !tipos.has("flecha"); // tipo de línea y puntas
    $("grupo-imagen").hidden = !hayImagen; // borde y esquinas
    $("grupo-acciones").hidden = sel.length === 0;
    for (const boton of panelEstilo.querySelectorAll("[data-estilo]")) {
      const actual = valorActual(sel, boton.dataset.estilo);
      boton.setAttribute("aria-pressed", String(String(actual) === boton.dataset.valor));
    }
  }

  // Zoom, deshacer y rehacer
  $("zoom-valor").textContent = `${Math.round(estado.camara.zoom * 100)} %`;
  $("deshacer").disabled = !puedeDeshacer();
  $("rehacer").disabled = !puedeRehacer();

  // Casillas del menú
  $("menu-cuadricula").setAttribute("aria-checked", String(estado.preferencias.cuadricula));
  $("menu-oscuro").setAttribute("aria-checked", String(estado.preferencias.oscuro));
}

// Valor que muestra el panel: el del primer elemento seleccionado que tenga esa
// propiedad o, si no hay ninguno, el estilo de los elementos nuevos.
function valorActual(sel, propiedad) {
  const el = sel.find((x) => acciones.admiteEstilo(x, propiedad));
  if (el) return el[propiedad];
  // Tipo de línea y puntas de las flechas nuevas: se recuerdan en las preferencias.
  if (propiedad in estado.preferencias) return estado.preferencias[propiedad];
  const estilo = acciones.estiloEnUso();
  return propiedad in estilo ? estilo[propiedad] : estado.estilo[propiedad];
}

// Logo de Boceto dibujado con el mismo trazo a mano: en la esquina y como icono de la pestaña.
function pintarLogos() {
  // HospitalIA: el logo y el icono de la pestaña son imágenes fijas (logo-hospitalia.png e icon-192.png).
}

function pintarLogo(canvas, tamano, tinta, conFondo, dpr = window.devicePixelRatio || 1) {
  canvas.width = Math.round(tamano * dpr);
  canvas.height = Math.round(tamano * dpr);
  const ctx = canvas.getContext("2d");
  const escala = (tamano * dpr) / 64; // el logo está diseñado en una caja de 64 × 64
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  if (conFondo) {
    ctx.fillStyle = TEMAS.claro.fondo;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(0, 0, 64, 64, 14);
    else ctx.rect(0, 0, 64, 64);
    ctx.fill();
  }
  const { cuadrados, onda } = trazadosDelLogo();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = tinta;
  trazarEnCanvas(ctx, cuadrados);
  ctx.stroke();
  ctx.strokeStyle = ACENTO;
  trazarEnCanvas(ctx, onda);
  ctx.stroke();
}
