// Conectores: el recorrido de cada flecha. Hay tres tipos de línea:
//   recta     una línea de un extremo al otro (la de siempre)
//   esquinas  solo tramos horizontales y verticales con giros en ángulo recto
//   curva     una curva suave (Bézier cúbica: dos extremos y dos puntos de control)
//
// Este archivo no dibuja ni sabe nada de la pantalla: solo calcula puntos.
// Los puntos se guardan como pares [x, y] en coordenadas del mundo.
//
// Campos de una flecha que se usan aquí:
//   conector     "recta" | "esquinas" | "curva"
//   ajustes      (esquinas) cuánto ha desplazado la persona cada tramo intermedio
//   doblez       (curva) cuánto ha doblado la persona la curva, en píxeles, hacia un lado (+) u otro (−)
//   camino       (esquinas) puntos del recorrido ya calculado (se recalcula solo)
//   controles    (curva) los dos puntos de control ya calculados (se recalculan solos)

export const TIPOS_CONECTOR = ["recta", "esquinas", "curva"];
export const TIPOS_PUNTA = ["ninguna", "flecha", "punto"];

const SALIDA = 20; // tramo recto al salir de una forma o entrar en ella
const DIRECCIONES = { arriba: [0, -1], abajo: [0, 1], izquierda: [-1, 0], derecha: [1, 0] };
const LADOS = Object.keys(DIRECCIONES);

// ---------------------------------------------------------------------------
// Recorrido ya calculado (lo usan el dibujo, la selección y la exportación)
// ---------------------------------------------------------------------------

/**
 * Recorrido de una flecha:
 *   puntos: lista de puntos por los que pasa (en la curva, una muestra de la curva)
 *   curva:  { p0, c1, c2, p3 } si es una curva, o null
 */
export function recorridoDe(f) {
  if (f.conector === "esquinas" && Array.isArray(f.camino) && f.camino.length >= 2) {
    return { puntos: f.camino, curva: null };
  }
  if (f.conector === "curva" && Array.isArray(f.controles) && f.controles.length === 2) {
    const curva = { p0: [f.x1, f.y1], c1: f.controles[0], c2: f.controles[1], p3: [f.x2, f.y2] };
    return { puntos: muestrearCurva(curva, 32), curva };
  }
  return { puntos: [[f.x1, f.y1], [f.x2, f.y2]], curva: null };
}

/** Punto de una curva Bézier cúbica en t (0 = inicio, 1 = final). */
export function puntoDeCurva({ p0, c1, c2, p3 }, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]];
}

function muestrearCurva(curva, pasos) {
  const puntos = [];
  for (let i = 0; i <= pasos; i++) puntos.push(puntoDeCurva(curva, i / pasos));
  return puntos;
}

/** Largo total de una lista de puntos. */
export function largoDe(puntos) {
  let largo = 0;
  for (let i = 1; i < puntos.length; i++) largo += Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
  return largo;
}

/** Punto medio del recorrido: ahí va la etiqueta (y, en la curva, el tirador para doblarla). */
export function puntoMedio(f) {
  const { puntos, curva } = recorridoDe(f);
  if (curva) {
    const [x, y] = puntoDeCurva(curva, 0.5);
    return { x, y };
  }
  // Se recorre la línea hasta llegar a la mitad de su largo.
  let falta = largoDe(puntos) / 2;
  for (let i = 1; i < puntos.length; i++) {
    const [ax, ay] = puntos[i - 1];
    const [bx, by] = puntos[i];
    const tramo = Math.hypot(bx - ax, by - ay);
    if (tramo >= falta && tramo > 0) {
      const t = falta / tramo;
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
    }
    falta -= tramo;
  }
  return { x: puntos[0][0], y: puntos[0][1] };
}

/**
 * Hacia dónde apunta cada extremo (para orientar las puntas), como ángulos en radianes:
 *   fin:    dirección con la que la línea llega al final
 *   inicio: dirección contraria a la salida (la punta del inicio "mira" hacia fuera)
 */
export function angulosDeLosExtremos({ puntos, curva }) {
  if (curva) {
    const { p0, c1, c2, p3 } = curva;
    const llegada = elegirDistinto(p3, [c2, c1, p0]);
    const salida = elegirDistinto(p0, [c1, c2, p3]);
    return {
      fin: Math.atan2(p3[1] - llegada[1], p3[0] - llegada[0]),
      inicio: Math.atan2(p0[1] - salida[1], p0[0] - salida[0]),
    };
  }
  const ultimo = puntos[puntos.length - 1];
  const primero = puntos[0];
  const antesDelUltimo = elegirDistinto(ultimo, puntos.slice(0, -1).reverse());
  const despuesDelPrimero = elegirDistinto(primero, puntos.slice(1));
  return {
    fin: Math.atan2(ultimo[1] - antesDelUltimo[1], ultimo[0] - antesDelUltimo[0]),
    inicio: Math.atan2(primero[1] - despuesDelPrimero[1], primero[0] - despuesDelPrimero[0]),
  };
}

// El primer punto de la lista que no coincide con `punto` (para calcular una dirección).
function elegirDistinto(punto, lista) {
  return lista.find((q) => Math.hypot(q[0] - punto[0], q[1] - punto[1]) > 0.5) ?? [punto[0] - 1, punto[1]];
}

/** Tramos intermedios de una flecha con esquinas (los que tienen tirador de ajuste). */
export function tramosIntermedios(f) {
  if (f.conector !== "esquinas" || !Array.isArray(f.camino)) return [];
  const p = f.camino;
  const tramos = [];
  for (let i = 1; i < p.length - 2; i++) {
    const horizontal = Math.abs(p[i][1] - p[i + 1][1]) < 0.01;
    tramos.push({ indice: i - 1, horizontal, x: (p[i][0] + p[i + 1][0]) / 2, y: (p[i][1] + p[i + 1][1]) / 2 });
  }
  return tramos;
}

/** Dirección perpendicular (de largo 1) a la línea que une los extremos: hacia ahí se dobla la curva. */
export function normalDeLaCuerda(f) {
  const dx = f.x2 - f.x1;
  const dy = f.y2 - f.y1;
  const largo = Math.hypot(dx, dy);
  if (largo < 0.001) return { x: 0, y: -1 };
  return { x: -dy / largo, y: dx / largo };
}

// ---------------------------------------------------------------------------
// Calcular el recorrido (se llama desde recalcularFlechas tras cada cambio)
// ---------------------------------------------------------------------------

/**
 * Calcula el recorrido de una flecha con esquinas o curva.
 * `formaA` y `formaB` son las formas enganchadas al inicio y al final (o null si el extremo está suelto).
 * Coloca los extremos enganchados en el centro del lado elegido y guarda `camino` o `controles`.
 */
export function calcularConector(f, formaA, formaB) {
  const hueco = 4 + f.grosor; // un poco de aire para que la punta no se meta en la línea de la forma
  const ini = formaA ? extremoConForma(formaA) : extremoSuelto(f.x1, f.y1);
  const fin = formaB ? extremoConForma(formaB) : extremoSuelto(f.x2, f.y2);
  const ruta = mejorRutaConEsquinas(ini, fin, hueco);
  const p0 = ruta.puntos[0];
  const p3 = ruta.puntos[ruta.puntos.length - 1];
  [f.x1, f.y1] = p0;
  [f.x2, f.y2] = p3;

  if (f.conector === "esquinas") {
    f.camino = aplicarAjustes(ruta.puntos, f.ajustes).map(redondearPunto);
    delete f.controles;
    return;
  }
  // Curva: los puntos de control salen perpendiculares al lado de enganche;
  // si el extremo está suelto, en dirección al otro extremo.
  const d0 = ini.caja ? DIRECCIONES[ruta.lados[0]] : unitario(p3[0] - p0[0], p3[1] - p0[1]);
  const d1 = fin.caja ? DIRECCIONES[ruta.lados[1]] : unitario(p0[0] - p3[0], p0[1] - p3[1]);
  const distancia = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
  const k = Math.min(260, Math.max(24, distancia * 0.42)); // cuánto se alejan los puntos de control
  const c1 = [p0[0] + d0[0] * k, p0[1] + d0[1] * k];
  const c2 = [p3[0] + d1[0] * k, p3[1] + d1[1] * k];
  // El doblez de la persona: mover los dos controles 4/3 de lo pedido desplaza el punto medio justo lo pedido.
  const doblez = Number.isFinite(f.doblez) ? f.doblez : 0;
  if (doblez) {
    const n = normalDeLaCuerda(f);
    const m = (doblez * 4) / 3;
    c1[0] += n.x * m;
    c1[1] += n.y * m;
    c2[0] += n.x * m;
    c2[1] += n.y * m;
  }
  f.controles = [redondearPunto(c1), redondearPunto(c2)];
  delete f.camino;
}

function extremoConForma(forma) {
  const caja = { x1: forma.x, y1: forma.y, x2: forma.x + forma.ancho, y2: forma.y + forma.alto };
  return { caja, punto: null, referencia: [(caja.x1 + caja.x2) / 2, (caja.y1 + caja.y2) / 2] };
}

function extremoSuelto(x, y) {
  return { caja: null, punto: [x, y], referencia: [x, y] };
}

const redondearPunto = ([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100];

function unitario(dx, dy) {
  const largo = Math.hypot(dx, dy);
  return largo < 0.001 ? [1, 0] : [dx / largo, dy / largo];
}

// Punto en el centro de un lado de la caja, separado `hueco` píxeles hacia fuera.
function puntoDeLado(caja, lado, hueco) {
  const cx = (caja.x1 + caja.x2) / 2;
  const cy = (caja.y1 + caja.y2) / 2;
  if (lado === "arriba") return [cx, caja.y1 - hueco];
  if (lado === "abajo") return [cx, caja.y2 + hueco];
  if (lado === "izquierda") return [caja.x1 - hueco, cy];
  return [caja.x2 + hueco, cy];
}

// Un extremo suelto sale en horizontal o en vertical hacia el otro extremo (primero la dirección dominante).
function direccionesHacia(desde, hacia) {
  const dx = hacia[0] - desde[0];
  const dy = hacia[1] - desde[1];
  const h = dx >= 0 ? "derecha" : "izquierda";
  const v = dy >= 0 ? "abajo" : "arriba";
  return Math.abs(dx) >= Math.abs(dy) ? [h, v] : [v, h];
}

/**
 * Busca el mejor recorrido con esquinas. Prueba todas las combinaciones de lado de
 * salida y de llegada y, para cada una, varias formas de unirlas con 2 a 4 giros.
 * Gana el recorrido más corto, con menos giros y que no atraviese las formas.
 */
function mejorRutaConEsquinas(ini, fin, hueco) {
  const ladosIni = ini.caja ? LADOS : direccionesHacia(ini.punto, fin.referencia);
  const ladosFin = fin.caja ? LADOS : direccionesHacia(fin.punto, ini.referencia);
  const cajas = [ini.caja, fin.caja].filter(Boolean);
  let mejor = null;
  for (const la of ladosIni) {
    for (const lb of ladosFin) {
      const d0 = DIRECCIONES[la];
      const d1 = DIRECCIONES[lb];
      const p0 = ini.caja ? puntoDeLado(ini.caja, la, hueco) : ini.punto;
      const p3 = fin.caja ? puntoDeLado(fin.caja, lb, hueco) : fin.punto;
      // Pequeño tramo recto perpendicular al lado (solo si el extremo está enganchado).
      const s0 = ini.caja ? SALIDA : 0;
      const s1 = fin.caja ? SALIDA : 0;
      const q0 = [p0[0] + d0[0] * s0, p0[1] + d0[1] * s0];
      const q3 = [p3[0] + d1[0] * s1, p3[1] + d1[1] * s1];
      for (const medio of puntosIntermedios(q0, q3, cajas)) {
        const puntos = simplificar([p0, q0, ...medio, q3, p3]);
        const nota = puntuar(puntos, cajas);
        if (!mejor || nota < mejor.nota) mejor = { nota, puntos, lados: [la, lb] };
      }
    }
  }
  return mejor;
}

// Formas de unir q0 con q3 con tramos horizontales y verticales.
function puntosIntermedios(q0, q3, cajas) {
  const xs = new Set([(q0[0] + q3[0]) / 2]);
  const ys = new Set([(q0[1] + q3[1]) / 2]);
  if (cajas.length > 0) {
    // Por fuera de todo (para rodear las formas)...
    xs.add(Math.min(q0[0], q3[0], ...cajas.map((c) => c.x1)) - SALIDA);
    xs.add(Math.max(q0[0], q3[0], ...cajas.map((c) => c.x2)) + SALIDA);
    ys.add(Math.min(q0[1], q3[1], ...cajas.map((c) => c.y1)) - SALIDA);
    ys.add(Math.max(q0[1], q3[1], ...cajas.map((c) => c.y2)) + SALIDA);
  }
  if (cajas.length === 2) {
    // ...o por el hueco que queda entre las dos formas.
    const [a, b] = cajas;
    if (a.x2 < b.x1) xs.add((a.x2 + b.x1) / 2);
    if (b.x2 < a.x1) xs.add((b.x2 + a.x1) / 2);
    if (a.y2 < b.y1) ys.add((a.y2 + b.y1) / 2);
    if (b.y2 < a.y1) ys.add((b.y2 + a.y1) / 2);
  }
  const lista = [[], [[q3[0], q0[1]]], [[q0[0], q3[1]]]];
  for (const x of xs) lista.push([[x, q0[1]], [x, q3[1]]]);
  for (const y of ys) lista.push([[q0[0], y], [q3[0], y]]);
  return lista;
}

// Quita puntos repetidos y puntos en mitad de un tramo recto que sigue en la misma dirección.
function simplificar(lista) {
  const sinRepetidos = [];
  for (const p of lista) {
    const u = sinRepetidos[sinRepetidos.length - 1];
    if (!u || Math.abs(u[0] - p[0]) > 0.5 || Math.abs(u[1] - p[1]) > 0.5) sinRepetidos.push(p);
  }
  const resultado = [];
  for (const p of sinRepetidos) {
    const n = resultado.length;
    if (n >= 2) {
      const a = resultado[n - 2];
      const b = resultado[n - 1];
      const alineados = (Math.abs(a[0] - b[0]) < 0.5 && Math.abs(b[0] - p[0]) < 0.5) || (Math.abs(a[1] - b[1]) < 0.5 && Math.abs(b[1] - p[1]) < 0.5);
      const mismoSentido = (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1]) > 0;
      if (alineados && mismoSentido) {
        resultado[n - 1] = p; // b sobra: el tramo sigue recto
        continue;
      }
    }
    resultado.push(p);
  }
  if (resultado.length === 1) resultado.push([...resultado[0]]); // siempre al menos dos puntos
  return resultado;
}

// Nota de un recorrido (menos es mejor): largo + giros + castigos por atravesar formas o dar media vuelta.
function puntuar(puntos, cajas) {
  let largo = 0;
  let giros = 0;
  let castigo = 0;
  let anterior = null;
  for (let i = 1; i < puntos.length; i++) {
    const [ax, ay] = puntos[i - 1];
    const [bx, by] = puntos[i];
    const dx = bx - ax;
    const dy = by - ay;
    if (Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5) return Infinity; // un tramo en diagonal no vale
    largo += Math.abs(dx) + Math.abs(dy);
    for (const c of cajas) if (cruzaCaja(ax, ay, bx, by, c)) castigo += 2000;
    const direccion = [Math.sign(Math.round(dx)), Math.sign(Math.round(dy))];
    if (anterior) {
      const producto = anterior[0] * direccion[0] + anterior[1] * direccion[1];
      if (producto < 0) castigo += 10000; // media vuelta sobre sí misma
      else if (producto === 0) giros++;
    }
    anterior = direccion;
  }
  // Desempate: un giro pegado a la forma (primer o último tramo muy corto) hace un
  // "escalón" feo. Preferimos el giro a medio camino, con holgura junto a las formas.
  if (puntos.length > 2) {
    const tramo = (a, b) => Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    const primero = tramo(puntos[0], puntos[1]);
    const ultimo = tramo(puntos[puntos.length - 2], puntos[puntos.length - 1]);
    castigo += Math.max(0, 2 * SALIDA - primero) * 2 + Math.max(0, 2 * SALIDA - ultimo) * 2;
  }
  return largo + giros * 25 + castigo;
}

// ¿Un tramo horizontal o vertical pasa por dentro de la caja?
function cruzaCaja(ax, ay, bx, by, c) {
  const m = 2;
  return Math.min(ax, bx) < c.x2 - m && Math.max(ax, bx) > c.x1 + m && Math.min(ay, by) < c.y2 - m && Math.max(ay, by) > c.y1 + m;
}

// Desplaza los tramos intermedios según los ajustes de la persona. Solo se aplican si
// el recorrido automático tiene el mismo número de tramos que cuando se ajustó.
function aplicarAjustes(puntos, ajustes) {
  const intermedios = puntos.length - 3;
  if (!Array.isArray(ajustes) || intermedios < 1 || ajustes.length !== intermedios) return puntos;
  const p = puntos.map((q) => [...q]);
  for (let i = 1; i <= intermedios; i++) {
    const d = ajustes[i - 1];
    if (!d) continue;
    const horizontal = Math.abs(p[i][1] - p[i + 1][1]) < 0.01;
    const eje = horizontal ? 1 : 0; // un tramo horizontal se mueve arriba/abajo; uno vertical, a los lados
    p[i][eje] += d;
    p[i + 1][eje] += d;
  }
  return p;
}
