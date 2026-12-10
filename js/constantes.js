// Valores fijos de Boceto: colores de la identidad, medidas y nombres que usan varios archivos.
// Tenerlos en un solo sitio permite cambiar el aspecto de la app tocando solo este archivo.

/** Las 9 herramientas, en el orden de sus atajos de teclado (1 a 9). */
export const HERRAMIENTAS = ["seleccionar", "mano", "rectangulo", "rombo", "elipse", "flecha", "texto", "lapiz", "goma"];

/** Herramientas con atajo de letra (además de los números). */
export const ATAJOS_LETRA = { m: "resaltador", l: "laser", f: "marco" };

/** Herramientas que crean algo nuevo: con ellas activas se muestra el panel de estilo. */
export const HERRAMIENTAS_DE_DIBUJO = ["rectangulo", "rombo", "elipse", "flecha", "texto", "lapiz", "resaltador"];

/** Tipos de elemento que son trazos libres (una lista de puntos dibujada a mano alzada). */
export const TRAZOS_LIBRES = ["lapiz", "resaltador"];

// Resaltador (tipo marcatextos): ancho y semitransparente.
export const OPACIDAD_RESALTADOR = 0.4;
export const COLOR_RESALTADOR = "#FFD400"; // amarillo marcatextos, su color de inicio

/** Ancho real de la línea de un elemento: el resaltador es mucho más ancho que el lápiz. */
export function anchoDeLinea(el) {
  return el.tipo === "resaltador" ? el.grosor * 5 + 6 : el.grosor;
}

// Puntero láser: el rastro se desvanece y desaparece solo.
export const COLOR_LASER = "#FF2D2D";
export const DURACION_LASER = 2500; // milisegundos que tarda en borrarse un tramo del rastro

/** Tipos de elemento que son "formas": se pueden rellenar y las flechas se enganchan a ellas. */
export const FORMAS = ["rectangulo", "rombo", "elipse"];

/**
 * Tipos de elemento a los que se enganchan las flechas (con su borde).
 * Para añadir un tipo de elemento nuevo que admita flechas, súmalo aquí.
 */
export const ENGANCHABLES = [...FORMAS, "imagen"];

// Marcos (diapositivas del modo presentación)
export const PROPORCION_MARCO = 16 / 9; // ancho / alto al dibujarlos (con Mayús, libre)
export const TAMANO_NOMBRE_MARCO = 12; // tamaño del nombre en píxeles de pantalla (no cambia con el zoom)
export const FUENTE_MARCO = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export const DURACION_TRANSICION = 600; // milisegundos del paso de un marco a otro
export const MARGEN_PRESENTACION = 12; // aire (en píxeles de pantalla) alrededor del marco al presentar

// Imágenes
export const MAX_LADO_IMAGEN = 1600; // píxeles por lado al guardarla (las más grandes se reducen)
export const ANCHO_IMAGEN_NUEVA = 600; // tamaño máximo (en el dibujo) con el que aparece una imagen
export const COLOR_IMAGEN_CARGANDO = "#E4E8EE"; // recuadro gris claro mientras carga

// Colores de la identidad (sección 8 de la ficha).
export const TINTA = "#072E53"; // azul HospitalIA
export const ACENTO = "#67A434"; // verde HospitalIA

export const PALETA = [
  { nombre: "Azul HospitalIA", color: "#072E53" },
  { nombre: "Verde HospitalIA", color: "#67A434" },
  { nombre: "Azul claro", color: "#1F8FD0" },
  { nombre: "Rojo", color: "#C8553D" },
  { nombre: "Mostaza", color: "#D4A017" },
  { nombre: "Gris", color: "#8A8F98" },
  { nombre: "Amarillo marcatextos", color: "#FFD400" },
];

/** Grosores de línea en píxeles: fino, medio y grueso. */
export const GROSORES = [1, 2, 4];

// Cada tema dice cómo se ve el lienzo. La tinta cambia en modo oscuro porque
// el azul noche no se vería sobre fondo oscuro; los demás colores se mantienen.
export const TEMAS = {
  claro: {
    fondo: "#F6F8FB",
    tinta: "#072E53",
    baseRelleno: "#FFFFFF", // los rellenos son el color mezclado con blanco: tonos muy claros
    fuerzaRelleno: 0.2,
    puntos: "rgba(7, 46, 83, 0.16)",
    marco: "rgba(7, 46, 83, 0.4)", // borde discontinuo y nombre de los marcos
  },
  oscuro: {
    fondo: "#0B1E33",
    tinta: "#E6EEF6",
    baseRelleno: "#0B1E33", // en oscuro se mezcla con el fondo para que el relleno no deslumbre
    fuerzaRelleno: 0.3,
    puntos: "rgba(233, 228, 216, 0.16)",
    marco: "rgba(230, 238, 246, 0.45)",
  },
};

// Texto del dibujo: fuentes manuscritas que suelen venir con el sistema (Windows, Mac),
// con "cursive" como respaldo. Así no hay que descargar ninguna fuente.
export const FUENTE_DIBUJO = "'Segoe Print', 'Bradley Hand', 'Chalkboard SE', 'Comic Sans MS', 'Marker Felt', cursive";
export const TAMANO_TEXTO = 20; // en píxeles del mundo (a zoom 100 %)
export const ALTO_LINEA = 1.25; // separación entre líneas, como múltiplo del tamaño

// Cámara
export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
/** Escalones de los botones + y − (de 10 % a 400 %). */
export const PASOS_ZOOM = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];

// Datos y archivos
export const CLAVE_GUARDADO = "hospitalia-pizarra:dibujo"; // nombre del hueco en localStorage
// Súbelo si cambia la forma de guardar los datos (y añade la conversión en archivos.js).
// 1: primera versión. 2: conectores (recta, esquinas, curva), puntas y elemento imagen.
// 3: elemento marco (diapositivas del modo presentación).
export const VERSION_FORMATO = 3;
export const MAX_HISTORIAL = 100; // pasos de deshacer
export const MARGEN_EXPORTAR = 24; // aire alrededor del dibujo al exportar
export const DESPLAZAMIENTO_DUPLICADO = 10;

/** Color con el que se ve un trazo en el tema actual (la tinta se aclara en modo oscuro). */
export function colorTrazo(color, tema) {
  return color.toUpperCase() === TINTA ? tema.tinta : color;
}

/** Relleno "suave": el color del trazo mezclado con la base del tema. */
export function colorRelleno(color, tema) {
  return mezclar(colorTrazo(color, tema), tema.baseRelleno, tema.fuerzaRelleno);
}

/** Patrón de guiones para la línea discontinua: más largo cuanto más gruesa es la línea. */
export function patronDiscontinuo(grosor) {
  return [grosor * 4 + 4, grosor * 3 + 6];
}

// Mezcla dos colores "#RRGGBB": fuerza 1 = solo el primero, 0 = solo el segundo.
function mezclar(color, base, fuerza) {
  const a = hexARgb(color);
  const b = hexARgb(base);
  const canal = (i) => Math.round(a[i] * fuerza + b[i] * (1 - fuerza));
  return `rgb(${canal(0)}, ${canal(1)}, ${canal(2)})`;
}

function hexARgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
