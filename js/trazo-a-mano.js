// El "trazo a mano": convierte cada elemento en líneas un poco irregulares.
//
// La idea: cada lado de una forma es una curva que se desvía unos píxeles de la línea recta
// y se repasa una segunda vez con desviaciones distintas, como cuando dibujas con boli.
// Las desviaciones salen de un generador pseudoaleatorio con la SEMILLA guardada en el
// elemento: con la misma semilla salen siempre los mismos números, así que la forma
// no "tiembla" al redibujar ni al exportar.
//
// Este archivo no dibuja: devuelve listas de órdenes de dibujo (mover, curva, línea...).
// Así las mismas órdenes sirven para el <canvas> de la pantalla, para el PNG y para el SVG.
//   ["M", x, y]                     mover el lápiz sin pintar
//   ["L", x, y]                     línea recta
//   ["Q", cx, cy, x, y]             curva con un punto de control
//   ["C", c1x, c1y, c2x, c2y, x, y] curva con dos puntos de control
//   ["Z"]                           cerrar la figura

import { recorridoDe, angulosDeLosExtremos, largoDe } from "./conectores.js";

/** Generador pseudoaleatorio (mulberry32): misma semilla, misma serie de números entre 0 y 1. */
export function crearAzar(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Semilla nueva para un elemento recién creado. */
export function nuevaSemilla() {
  return Math.floor(Math.random() * 2 ** 31);
}

/**
 * Órdenes de dibujo de un elemento:
 *   relleno: silueta exacta para pintar el relleno (o null)
 *   trazo:   líneas a mano del contorno
 *   punta:   las puntas de flecha en forma de rayitas (se pintan aparte para que nunca sean discontinuas)
 *   puntasRellenas: las puntas en forma de punto (círculos que se rellenan con el color del trazo), o null
 */
export function trazadosDe(el) {
  // Se crea el generador en cada dibujo para que empiece siempre por el mismo número.
  const azar = crearAzar(el.semilla);
  // Una línea discontinua repasada dos veces queda confusa: se dibuja una sola pasada.
  const pasadas = el.linea === "discontinua" ? 1 : 2;

  if (el.tipo === "rectangulo" || el.tipo === "rombo") {
    return { relleno: contornoExacto(el), trazo: poligonoAMano(esquinas(el), azar, pasadas), punta: null };
  }
  if (el.tipo === "elipse") {
    const cx = el.x + el.ancho / 2;
    const cy = el.y + el.alto / 2;
    const trazo = [];
    for (let i = 0; i < pasadas; i++) trazo.push(...pasadaDeElipse(cx, cy, el.ancho / 2, el.alto / 2, azar));
    return { relleno: contornoExacto(el), trazo, punta: null };
  }
  if (el.tipo === "flecha") {
    const recorrido = recorridoDe(el);
    const trazo = [];
    if (recorrido.curva) {
      for (let i = 0; i < pasadas; i++) trazo.push(...pasadaDeCurva(recorrido.curva, azar));
    } else {
      // Cada tramo (uno en la recta, varios con esquinas) se dibuja a mano por separado.
      const p = recorrido.puntos;
      for (let i = 1; i < p.length; i++) trazo.push(...lineaAMano(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], azar, pasadas));
    }
    return { relleno: null, trazo, ...puntasDe(el, recorrido, azar, pasadas) };
  }
  if (el.tipo === "lapiz" || el.tipo === "resaltador") {
    // El trazo libre ya es "a mano": se dibuja tal cual, suavizado, en una sola pasada.
    return { relleno: null, trazo: trazoLibre(puntosDelLapiz(el)), punta: null };
  }
  return { relleno: null, trazo: [], punta: null }; // el texto y la imagen no tienen trazo a mano
}

/**
 * Puntos de un trazo libre en coordenadas del mundo. Se guardan "normalizados"
 * (de 0 a 1 dentro de su caja), así moverlo o redimensionarlo solo cambia la caja.
 */
export function puntosDelLapiz(el) {
  return el.puntos.map(([u, v]) => [el.x + u * el.ancho, el.y + v * el.alto]);
}

// Curva suave que pasa cerca de cada punto: cada tramo es una curva cuyo punto de
// control es un punto del trazo y que termina a medio camino del siguiente.
function trazoLibre(puntos) {
  if (puntos.length === 0) return [];
  const [x0, y0] = puntos[0];
  // Un solo toque: un puntito (una línea mínima con punta redonda).
  if (puntos.length === 1) return [["M", x0, y0], ["L", x0 + 0.01, y0]];
  const ordenes = [["M", x0, y0]];
  for (let i = 1; i < puntos.length - 1; i++) {
    const [x, y] = puntos[i];
    const [sx, sy] = puntos[i + 1];
    ordenes.push(["Q", x, y, (x + sx) / 2, (y + sy) / 2]);
  }
  ordenes.push(["L", ...puntos[puntos.length - 1]]);
  return ordenes;
}

/** Silueta geométrica exacta (sin temblor): se usa para el relleno y para resaltar formas. */
export function contornoExacto(el) {
  if (el.tipo === "elipse") return elipseExacta(el.x + el.ancho / 2, el.y + el.alto / 2, el.ancho / 2, el.alto / 2);
  const puntos = esquinas(el);
  return [["M", ...puntos[0]], ...puntos.slice(1).map((p) => ["L", ...p]), ["Z"]];
}

/** Pasa las órdenes a un contexto de <canvas>. Después hay que llamar a fill() o stroke(). */
export function trazarEnCanvas(ctx, ordenes) {
  ctx.beginPath();
  for (const o of ordenes) {
    if (o[0] === "M") ctx.moveTo(o[1], o[2]);
    else if (o[0] === "L") ctx.lineTo(o[1], o[2]);
    else if (o[0] === "Q") ctx.quadraticCurveTo(o[1], o[2], o[3], o[4]);
    else if (o[0] === "C") ctx.bezierCurveTo(o[1], o[2], o[3], o[4], o[5], o[6]);
    else if (o[0] === "Z") ctx.closePath();
  }
}

/** Pasa las órdenes al atributo "d" de un <path> de SVG (con 2 decimales para que pese poco). */
export function ordenesASVG(ordenes) {
  return ordenes.map(([letra, ...numeros]) => letra + numeros.map((n) => Math.round(n * 100) / 100).join(" ")).join(" ");
}

/** Órdenes del logo de Boceto (dos cuadraditos unidos por una línea ondulada) en una caja de 64 × 64. */
export function trazadosDelLogo() {
  const azar = crearAzar(2024); // semilla fija: el logo sale siempre igual
  const cuadrados = [
    ...poligonoAMano([[6, 26], [20, 26], [20, 40], [6, 40]], azar, 2),
    ...poligonoAMano([[44, 24], [58, 24], [58, 38], [44, 38]], azar, 2),
  ];
  const onda = [...ondaAMano(20, 33, 44, 31, azar), ...ondaAMano(20, 33, 44, 31, azar)];
  return { cuadrados, onda };
}

// ---------------------------------------------------------------------------
// Piezas internas
// ---------------------------------------------------------------------------

// Esquinas de un rectángulo o de un rombo (los rombos tienen las esquinas en el centro de cada lado).
function esquinas(el) {
  const { x, y, ancho: w, alto: h } = el;
  if (el.tipo === "rombo") return [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]];
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

// Número entre -d y d.
function desvio(azar, d) {
  return (azar() * 2 - 1) * d;
}

// Una pasada de línea a mano: los extremos se mueven un poco y el centro se "comba".
function pasadaDeLinea(x1, y1, x2, y2, azar) {
  const largo = Math.hypot(x2 - x1, y2 - y1) || 1;
  const d = Math.min(2.4, 0.5 + largo / 160); // en líneas largas se nota más el pulso, pero con tope
  const comba = desvio(azar, Math.min(largo * 0.03, 4));
  // Vector perpendicular a la línea (de largo 1), para combar hacia un lado.
  const nx = -(y2 - y1) / largo;
  const ny = (x2 - x1) / largo;
  const t = 0.35 + azar() * 0.3; // el punto de control no siempre está en el centro exacto
  const cx = x1 + (x2 - x1) * t + nx * comba + desvio(azar, d);
  const cy = y1 + (y2 - y1) * t + ny * comba + desvio(azar, d);
  return [
    ["M", x1 + desvio(azar, d * 0.7), y1 + desvio(azar, d * 0.7)],
    ["Q", cx, cy, x2 + desvio(azar, d * 0.7), y2 + desvio(azar, d * 0.7)],
  ];
}

/** Línea a mano entre dos puntos, repasada las veces indicadas. */
export function lineaAMano(x1, y1, x2, y2, azar, pasadas = 2) {
  const ordenes = [];
  for (let i = 0; i < pasadas; i++) ordenes.push(...pasadaDeLinea(x1, y1, x2, y2, azar));
  return ordenes;
}

// Un polígono cerrado (rectángulo, rombo) lado a lado.
function poligonoAMano(puntos, azar, pasadas) {
  const ordenes = [];
  puntos.forEach(([ax, ay], i) => {
    const [bx, by] = puntos[(i + 1) % puntos.length];
    ordenes.push(...lineaAMano(ax, ay, bx, by, azar, pasadas));
  });
  return ordenes;
}

// Una vuelta de elipse a mano: 10 puntos alrededor con el radio un poco alterado,
// unidos por curvas suaves que pasan entre ellos.
function pasadaDeElipse(cx, cy, rx, ry, azar) {
  const n = 10;
  const inicio = azar() * Math.PI * 2; // cada pasada empieza en un sitio distinto
  const d = Math.min(3, 0.6 + Math.max(rx, ry) * 0.03);
  const puntos = [];
  for (let i = 0; i < n; i++) {
    const angulo = inicio + (i / n) * Math.PI * 2;
    // 1,025: las curvas suaves "recortan" un poco la figura; así compensamos.
    puntos.push([
      cx + Math.cos(angulo) * (rx * 1.025 + desvio(azar, d)),
      cy + Math.sin(angulo) * (ry * 1.025 + desvio(azar, d)),
    ]);
  }
  const medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const ordenes = [["M", ...medio(puntos[n - 1], puntos[0])]];
  for (let i = 0; i < n; i++) {
    const p = puntos[i];
    ordenes.push(["Q", p[0], p[1], ...medio(p, puntos[(i + 1) % n])]);
  }
  return ordenes;
}

// Elipse exacta con 4 curvas (0,5523 es la constante que hace que parezca un círculo perfecto).
function elipseExacta(cx, cy, rx, ry) {
  const k = 0.5523;
  return [
    ["M", cx + rx, cy],
    ["C", cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry],
    ["C", cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy],
    ["C", cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry],
    ["C", cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy],
    ["Z"],
  ];
}

// Puntas de una flecha según su recorrido. Se calcula primero la del final y luego
// la del inicio: así las flechas antiguas (solo punta al final) salen idénticas.
function puntasDe(el, recorrido, azar, pasadas) {
  const largo = largoDe(recorrido.puntos);
  if (largo < 1) return { punta: null, puntasRellenas: null };
  const angulos = angulosDeLosExtremos(recorrido);
  const primero = recorrido.puntos[0];
  const ultimo = recorrido.puntos[recorrido.puntos.length - 1];
  const rayas = [];
  const puntos = [];
  const extremos = [
    { tipo: el.puntaFin, x: ultimo[0], y: ultimo[1], angulo: angulos.fin },
    { tipo: el.puntaInicio, x: primero[0], y: primero[1], angulo: angulos.inicio },
  ];
  for (const e of extremos) {
    if (e.tipo === "flecha") rayas.push(...puntaDeFlecha(e.x, e.y, e.angulo, largo, el.grosor, azar, pasadas));
    else if (e.tipo === "punto") {
      const r = 2.5 + el.grosor * 1.2;
      puntos.push(...elipseExacta(e.x, e.y, r, r));
    }
  }
  return { punta: rayas.length ? rayas : null, puntasRellenas: puntos.length ? puntos : null };
}

// Punta de flecha: dos rayitas que salen del extremo hacia atrás, según la dirección de llegada.
function puntaDeFlecha(x, y, angulo, largo, grosor, azar, pasadas) {
  const tamano = Math.min(largo * 0.4, 10 + grosor * 3);
  const abertura = Math.PI / 7; // unos 25 grados a cada lado
  const ordenes = [];
  for (const lado of [-1, 1]) {
    const a = angulo + Math.PI + lado * abertura;
    ordenes.push(...lineaAMano(x, y, x + Math.cos(a) * tamano, y + Math.sin(a) * tamano, azar, pasadas));
  }
  return ordenes;
}

// Una pasada de curva a mano: los extremos y los puntos de control se mueven un poco.
function pasadaDeCurva({ p0, c1, c2, p3 }, azar) {
  const largo = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) || 1;
  const d = Math.min(2.4, 0.5 + largo / 160);
  const j = (v, f = 1) => v + desvio(azar, d * f);
  return [
    ["M", j(p0[0], 0.7), j(p0[1], 0.7)],
    ["C", j(c1[0]), j(c1[1]), j(c2[0]), j(c2[1]), j(p3[0], 0.7), j(p3[1], 0.7)],
  ];
}

// Línea ondulada del logo: una ola hacia arriba y otra hacia abajo.
function ondaAMano(x1, y1, x2, y2, azar) {
  const j = () => desvio(azar, 0.8);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return [
    ["M", x1 + j(), y1 + j()],
    ["Q", (x1 + mx) / 2 + j(), my - 10 + j(), mx + j(), my + j()],
    ["Q", (mx + x2) / 2 + j(), my + 10 + j(), x2 + j(), y2 + j()],
  ];
}
