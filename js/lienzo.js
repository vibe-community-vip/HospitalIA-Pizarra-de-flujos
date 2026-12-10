// Dibujo en <canvas>: la cuadrícula, los elementos y las ayudas visuales
// (selección, tiradores, recuadro y forma resaltada).
// `dibujarElemento` también la usa la exportación a PNG.

import { estado, seleccionados, buscar } from "./estado.js";
import { ACENTO, TEMAS, colorTrazo, colorRelleno, patronDiscontinuo, anchoDeLinea, OPACIDAD_RESALTADOR, COLOR_LASER, DURACION_LASER, COLOR_IMAGEN_CARGANDO, TAMANO_NOMBRE_MARCO, FUENTE_MARCO } from "./constantes.js";
import { trazadosDe, contornoExacto, trazarEnCanvas } from "./trazo-a-mano.js";
import { limites, cajaEtiqueta, lineasDeTexto, fuente, tiradoresPara, normalizar, radioDeImagen } from "./geometria.js";
import { recorridoDe } from "./conectores.js";
import { imagenDe, estadoDeImagen } from "./imagenes.js";

/** Tema (colores del lienzo) según la preferencia de modo oscuro. */
export function temaActual() {
  return estado.preferencias.oscuro ? TEMAS.oscuro : TEMAS.claro;
}

/** Ajusta el tamaño interno del canvas a la ventana y a la densidad de píxeles de la pantalla. */
export function ajustarTamano(canvas) {
  // En pantallas "retina" hay 2 o 3 píxeles reales por cada píxel CSS:
  // si no lo tenemos en cuenta, el dibujo se ve borroso.
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}

/** Dibuja toda la pantalla. Se llama como mucho una vez por fotograma. */
export function dibujarPantalla(ctx) {
  const dpr = window.devicePixelRatio || 1;
  const ancho = window.innerWidth;
  const alto = window.innerHeight;
  const tema = temaActual();
  const { x, y, zoom } = estado.camara;

  // 1. Fondo y cuadrícula, en píxeles de pantalla.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = tema.fondo;
  ctx.fillRect(0, 0, ancho, alto);
  // Al presentar no se ve la cuadrícula (sin tocar la preferencia).
  if (estado.preferencias.cuadricula && !estado.presentacion) dibujarCuadricula(ctx, tema, ancho, alto);

  // 2. La "cámara": a partir de aquí dibujamos en coordenadas del mundo
  //    y setTransform se encarga del desplazamiento y el zoom.
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * x, dpr * y);

  // Parte del mundo que se ve, para no perder tiempo con lo que queda fuera.
  const margen = 50;
  const visible = { x1: -x / zoom - margen, y1: -y / zoom - margen, x2: (ancho - x) / zoom + margen, y2: (alto - y) / zoom + margen };
  for (const el of estado.elementos) {
    const b = limites(el);
    // (El nombre del marco queda encima de su recuadro: los marcos se dibujan siempre, son pocos.)
    if (el.tipo !== "marco" && (b.x2 < visible.x1 || b.x1 > visible.x2 || b.y2 < visible.y1 || b.y1 > visible.y2)) continue;
    ctx.globalAlpha = estado.borrando.has(el.id) ? 0.25 : 1; // lo que la goma va a borrar se ve tenue
    // Mientras se escribe, el texto lo muestra el cuadro de edición, no el canvas.
    if (el.tipo === "marco") {
      // Los marcos son guías para presentar: al presentar no se dibujan.
      if (!estado.presentacion) dibujarMarco(ctx, el, tema, zoom, el.id === estado.editando);
    } else {
      dibujarElemento(ctx, el, tema, el.id === estado.editando);
    }
  }
  ctx.globalAlpha = 1;
  // Lo dibujado con el lápiz durante la presentación (temporal, encima de todo).
  for (const trazo of estado.trazosPresentacion) dibujarElemento(ctx, trazo, tema);

  // 3. Ayudas visuales encima de todo.
  const resaltado = estado.resaltado && buscar(estado.resaltado);
  if (resaltado) dibujarResaltado(ctx, resaltado, zoom);
  if (!estado.editando) dibujarSeleccion(ctx, zoom);
  if (estado.recuadro) dibujarRecuadro(ctx, estado.recuadro, zoom);
  dibujarLaser(ctx, zoom);
}

/** Borra los tramos del láser que ya caducaron. Devuelve true si aún queda algo que animar. */
export function limpiarLaser(ahora) {
  for (const rastro of estado.laser) rastro.puntos = rastro.puntos.filter((p) => ahora - p.t < DURACION_LASER);
  estado.laser = estado.laser.filter((rastro) => rastro.puntos.length > 0);
  return estado.laser.length > 0;
}

// Rastro rojo con brillo: cada tramo se va apagando según su edad. Medidas fijas en pantalla.
function dibujarLaser(ctx, zoom) {
  const ahora = performance.now();
  ctx.save();
  ctx.strokeStyle = COLOR_LASER;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = COLOR_LASER;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 4 / zoom;
  for (const { puntos } of estado.laser) {
    for (let i = 1; i < puntos.length; i++) {
      const vida = 1 - (ahora - puntos[i].t) / DURACION_LASER;
      if (vida <= 0) continue;
      ctx.globalAlpha = Math.min(1, vida * 1.6); // se mantiene vivo un rato y luego se apaga
      ctx.beginPath();
      ctx.moveTo(puntos[i - 1].x, puntos[i - 1].y);
      ctx.lineTo(puntos[i].x, puntos[i].y);
      ctx.stroke();
    }
  }
  // El punto rojo que sigue al ratón.
  if (estado.punteroLaser) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLOR_LASER;
    ctx.beginPath();
    ctx.arc(estado.punteroLaser.x, estado.punteroLaser.y, 5 / zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Dibuja un elemento con los colores de `tema`. */
export function dibujarElemento(ctx, el, tema, ocultarTexto = false) {
  if (el.tipo === "marco") return; // los marcos solo se ven en la pizarra (dibujarMarco), nunca al exportar
  const color = colorTrazo(el.trazo, tema);
  if (el.tipo === "imagen") {
    dibujarImagen(ctx, el, color);
    return;
  }
  if (el.tipo !== "texto") {
    const t = trazadosDe(el);
    if (t.relleno && el.relleno === "suave") {
      ctx.fillStyle = colorRelleno(el.trazo, tema);
      trazarEnCanvas(ctx, t.relleno);
      ctx.fill();
    }
    ctx.save();
    if (el.tipo === "flecha" && el.texto) recortarEtiqueta(ctx, el);
    ctx.strokeStyle = color;
    ctx.lineWidth = anchoDeLinea(el);
    // El resaltador es semitransparente: deja ver lo que tiene debajo, como un marcatextos.
    if (el.tipo === "resaltador") ctx.globalAlpha *= OPACIDAD_RESALTADOR;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(el.linea === "discontinua" ? patronDiscontinuo(el.grosor) : []);
    trazarEnCanvas(ctx, t.trazo);
    ctx.stroke();
    if (t.punta) {
      ctx.setLineDash([]); // la punta siempre continua: discontinua no se entendería
      trazarEnCanvas(ctx, t.punta);
      ctx.stroke();
    }
    if (t.puntasRellenas) {
      // Puntas en forma de punto: círculos rellenos del color del trazo.
      ctx.fillStyle = color;
      trazarEnCanvas(ctx, t.puntasRellenas);
      ctx.fill();
    }
    ctx.restore();
  }
  if (el.texto && !ocultarTexto) dibujarTexto(ctx, el, color);
}

// Una imagen: recortada con esquinas redondeadas si hace falta y con borde opcional.
// Mientras sus datos cargan (o si no se encuentran) se ve un recuadro gris claro.
function dibujarImagen(ctx, el, color) {
  const radio = radioDeImagen(el);
  const imagen = imagenDe(el.imagenId);
  ctx.save();
  trazarRectangulo(ctx, el.x, el.y, el.ancho, el.alto, radio);
  if (imagen) {
    ctx.clip();
    ctx.drawImage(imagen, el.x, el.y, el.ancho, el.alto);
  } else {
    ctx.fillStyle = COLOR_IMAGEN_CARGANDO;
    ctx.fill();
    if (estadoDeImagen(el.imagenId) === "falta") {
      // Sin datos: una cruz suave para que se note que falta la imagen.
      ctx.clip();
      ctx.strokeStyle = "#B4BCC8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(el.x, el.y);
      ctx.lineTo(el.x + el.ancho, el.y + el.alto);
      ctx.moveTo(el.x + el.ancho, el.y);
      ctx.lineTo(el.x, el.y + el.alto);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (el.borde === "linea") {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = el.grosor;
    ctx.lineJoin = "round";
    trazarRectangulo(ctx, el.x, el.y, el.ancho, el.alto, radio);
    ctx.stroke();
    ctx.restore();
  }
}

// Un marco: borde fino discontinuo y su nombre en gris pequeño encima. Las medidas son
// de pantalla (se dividen por el zoom) para que se vean igual con cualquier zoom. Sin relleno.
function dibujarMarco(ctx, el, tema, zoom, ocultarNombre) {
  ctx.save();
  ctx.strokeStyle = tema.marco;
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([6 / zoom, 4 / zoom]);
  ctx.strokeRect(el.x, el.y, el.ancho, el.alto);
  if (!ocultarNombre) {
    ctx.fillStyle = tema.marco;
    ctx.font = `${TAMANO_NOMBRE_MARCO / zoom}px ${FUENTE_MARCO}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(el.nombre, el.x, el.y - 4 / zoom);
  }
  ctx.restore();
}

/** Camino de un rectángulo, con las esquinas redondeadas si `radio` > 0. */
export function trazarRectangulo(ctx, x, y, ancho, alto, radio) {
  ctx.beginPath();
  if (radio <= 0) {
    ctx.rect(x, y, ancho, alto);
    return;
  }
  ctx.moveTo(x + radio, y);
  ctx.arcTo(x + ancho, y, x + ancho, y + alto, radio);
  ctx.arcTo(x + ancho, y + alto, x, y + alto, radio);
  ctx.arcTo(x, y + alto, x, y, radio);
  ctx.arcTo(x, y, x + ancho, y, radio);
  ctx.closePath();
}

function dibujarTexto(ctx, el, color) {
  const { alinear, lineas } = lineasDeTexto(el);
  ctx.font = fuente(el.tamano);
  ctx.fillStyle = color;
  ctx.textAlign = alinear;
  ctx.textBaseline = "middle";
  for (const linea of lineas) ctx.fillText(linea.texto, linea.x, linea.y);
}

// Deja fuera de la zona de dibujo el hueco de la etiqueta, para que la línea
// de la flecha no tache el texto. La regla "evenodd" convierte el segundo
// rectángulo en un agujero dentro del primero.
function recortarEtiqueta(ctx, flecha) {
  const b = limites(flecha);
  const c = cajaEtiqueta(flecha);
  ctx.beginPath();
  ctx.rect(b.x1 - 100, b.y1 - 100, b.x2 - b.x1 + 200, b.y2 - b.y1 + 200);
  ctx.rect(c.x1, c.y1, c.x2 - c.x1, c.y2 - c.y1);
  ctx.clip("evenodd");
}

// Cuadrícula de puntos. Al alejar, los puntos se espacian para que no formen una mancha.
function dibujarCuadricula(ctx, tema, ancho, alto) {
  const { x, y, zoom } = estado.camara;
  let paso = 20 * zoom; // separación en píxeles de pantalla
  while (paso < 12) paso *= 2;
  const inicioX = ((x % paso) + paso) % paso;
  const inicioY = ((y % paso) + paso) % paso;
  const lado = 1.5;
  ctx.fillStyle = tema.puntos;
  for (let px = inicioX; px < ancho; px += paso) {
    for (let py = inicioY; py < alto; py += paso) ctx.fillRect(px - lado / 2, py - lado / 2, lado, lado);
  }
}

// Borde terracota alrededor de la forma a la que se va a enganchar una flecha.
function dibujarResaltado(ctx, forma, zoom) {
  const d = 5 / zoom;
  const ampliada = { ...forma, x: forma.x - d, y: forma.y - d, ancho: forma.ancho + 2 * d, alto: forma.alto + 2 * d };
  ctx.save();
  ctx.strokeStyle = ACENTO;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 3 / zoom;
  trazarEnCanvas(ctx, contornoExacto(ampliada));
  ctx.stroke();
  ctx.restore();
}

// Recuadro y tiradores de la selección. Los tamaños se dividen por el zoom
// para que en pantalla midan siempre lo mismo.
function dibujarSeleccion(ctx, zoom) {
  const sel = seleccionados();
  if (sel.length === 0) return;
  ctx.save();
  ctx.strokeStyle = ACENTO;
  ctx.lineWidth = 1.5 / zoom;

  if (sel.length === 1 && sel[0].tipo === "flecha") {
    // Una flecha sola: se marca su recorrido (recto, con esquinas o curvo) con una franja suave.
    const f = sel[0];
    const { puntos } = recorridoDe(f);
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = f.grosor + 8 / zoom;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(puntos[0][0], puntos[0][1]);
    for (const [px, py] of puntos.slice(1)) ctx.lineTo(px, py);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5 / zoom;
  } else if (sel.length > 1) {
    // Varios: cada uno con un contorno discontinuo fino.
    ctx.setLineDash([4 / zoom, 4 / zoom]);
    const m = 3 / zoom;
    for (const el of sel) {
      const b = limites(el);
      ctx.strokeRect(b.x1 - m, b.y1 - m, b.x2 - b.x1 + 2 * m, b.y2 - b.y1 + 2 * m);
    }
    ctx.setLineDash([]);
  }

  const { caja, tiradores } = tiradoresPara(sel, zoom);
  if (caja) ctx.strokeRect(caja.x1, caja.y1, caja.x2 - caja.x1, caja.y2 - caja.y1);
  const lado = 8 / zoom;
  ctx.fillStyle = "#FFFFFF";
  for (const t of tiradores) {
    ctx.beginPath();
    if (t.ajuste) {
      // Tirador de ajuste (tramo o doblez): un rombito verde relleno, distinto de los extremos.
      const r = lado * 0.7;
      ctx.moveTo(t.x, t.y - r);
      ctx.lineTo(t.x + r, t.y);
      ctx.lineTo(t.x, t.y + r);
      ctx.lineTo(t.x - r, t.y);
      ctx.closePath();
      ctx.fillStyle = ACENTO;
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = ACENTO;
      continue;
    }
    if (t.redondo) ctx.arc(t.x, t.y, lado * 0.65, 0, Math.PI * 2);
    else ctx.rect(t.x - lado / 2, t.y - lado / 2, lado, lado);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function dibujarRecuadro(ctx, recuadro, zoom) {
  const r = normalizar(recuadro);
  ctx.save();
  ctx.fillStyle = "rgba(200, 85, 61, 0.08)";
  ctx.strokeStyle = ACENTO;
  ctx.lineWidth = 1 / zoom;
  ctx.fillRect(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1);
  ctx.strokeRect(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1);
  ctx.restore();
}
