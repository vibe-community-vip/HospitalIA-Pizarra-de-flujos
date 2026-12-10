// Todo lo que la app "recuerda" en un momento dado vive en un solo objeto: `estado`.
// Los demás archivos lo leen y lo cambian; después llaman a `cambio()` para que
// la pantalla se redibuje y el dibujo se guarde.

import { TINTA, TAMANO_TEXTO, COLOR_RESALTADOR } from "./constantes.js";
import { nuevaSemilla } from "./trazo-a-mano.js";

export const estado = {
  // Lo que hay dibujado, de atrás hacia delante (el último se pinta encima de todos).
  elementos: [],
  // Ids de los elementos seleccionados. Un Set no admite repetidos.
  seleccion: new Set(),
  herramienta: "seleccionar",
  // La cámara: desplazamiento en píxeles de pantalla y zoom (1 = 100 %).
  camara: { x: 0, y: 0, zoom: 1 },
  // Estilo con el que se crean los elementos nuevos.
  estilo: { trazo: TINTA, relleno: "ninguno", grosor: 2, linea: "continua" },
  // El resaltador recuerda su propio color y grosor (amarillo por defecto), aparte del resto.
  estiloResaltador: { trazo: COLOR_RESALTADOR, grosor: 2 },
  // Preferencias que se guardan en el navegador. Las de la flecha (tipo de línea y puntas)
  // recuerdan lo último que se eligió para usarlo en las flechas siguientes.
  preferencias: { cuadricula: true, oscuro: false, conector: "recta", puntaInicio: "ninguna", puntaFin: "flecha" },
  presentacion: false, // modo presentación: pantalla completa, marcos como diapositivas y solo la barrita
  camaraAntes: null, // cámara de antes de presentar (se restaura al salir y es la que se guarda mientras tanto)
  // Lo dibujado con el lápiz durante la presentación: temporal (no se guarda ni entra en el historial).
  trazosPresentacion: [],
  // Puntero láser: rastros que se borran solos. No forman parte del dibujo (ni se guardan ni se deshacen).
  laser: [], // [{ puntos: [{ x, y, t }] }] en coordenadas del mundo; t = momento en milisegundos
  punteroLaser: null, // punto rojo donde está el ratón con el láser activo
  editando: null, // id del elemento cuyo texto se está escribiendo
  resaltado: null, // id de la forma a la que se engancharía la flecha
  recuadro: null, // recuadro de selección mientras se arrastra en vacío
  borrando: new Set(), // elementos que la goma va a borrar al soltar
};

// Funciones que quieren enterarse de cada cambio (redibujar, guardar...).
const oyentes = [];

export function alCambiar(funcion) {
  oyentes.push(funcion);
}

/** Avisa de que algo ha cambiado. */
export function cambio() {
  for (const funcion of oyentes) funcion();
}

// El dibujo vive en el "mundo" (coordenadas que no cambian al hacer zoom) y se ve
// en la "pantalla". Estas dos funciones pasan de una a otra usando la cámara.
export function aMundo(xPantalla, yPantalla) {
  const { x, y, zoom } = estado.camara;
  return { x: (xPantalla - x) / zoom, y: (yPantalla - y) / zoom };
}

export function aPantalla(xMundo, yMundo) {
  const { x, y, zoom } = estado.camara;
  return { x: xMundo * zoom + x, y: yMundo * zoom + y };
}

export function buscar(id) {
  return estado.elementos.find((el) => el.id === id) ?? null;
}

export function seleccionados() {
  return estado.elementos.filter((el) => estado.seleccion.has(el.id));
}

/** Identificador único y corto para cada elemento. */
export function nuevoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Crea un elemento nuevo con el estilo actual. `propiedades` añade o cambia lo que haga falta. */
export function crearElemento(tipo, propiedades) {
  return {
    id: nuevoId(),
    tipo,
    ...estado.estilo,
    texto: "",
    tamano: TAMANO_TEXTO,
    semilla: nuevaSemilla(),
    ...propiasDelTipo(tipo),
    ...propiedades,
  };
}

// Campos que solo tienen algunos tipos de elemento, con su valor inicial.
// Para un tipo de elemento nuevo, añade aquí sus campos.
function propiasDelTipo(tipo) {
  const p = estado.preferencias;
  if (tipo === "flecha") return { conector: p.conector, puntaInicio: p.puntaInicio, puntaFin: p.puntaFin, ajustes: [], doblez: 0 };
  if (tipo === "imagen") return { relleno: "ninguno", linea: "continua", borde: "ninguno", esquinas: "rectas" };
  if (tipo === "marco") return { relleno: "ninguno", linea: "discontinua", grosor: 1, nombre: siguienteNombreMarco() };
  return {};
}

// ---------------------------------------------------------------------------
// Marcos
// ---------------------------------------------------------------------------

/** Nombre automático para un marco nuevo: «Marco N», con un número que no esté usado. */
export function siguienteNombreMarco(elementos = estado.elementos) {
  let mayor = 0;
  let cuantos = 0;
  for (const el of elementos) {
    if (el.tipo !== "marco") continue;
    cuantos++;
    const m = /^Marco (\d+)$/.exec(el.nombre || "");
    if (m) mayor = Math.max(mayor, Number(m[1]));
  }
  return `Marco ${Math.max(mayor, cuantos) + 1}`;
}

/**
 * Pone los marcos al principio de la lista (se pintan al fondo, detrás de todo),
 * sin cambiar el orden entre ellos: ese orden es el de la presentación.
 */
export function marcosAlFondo(elementos) {
  return [...elementos.filter((el) => el.tipo === "marco"), ...elementos.filter((el) => el.tipo !== "marco")];
}

/** Los marcos, en orden de presentación. */
export function marcosDe(elementos = estado.elementos) {
  return elementos.filter((el) => el.tipo === "marco");
}
