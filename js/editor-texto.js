// Escribir texto: un <textarea> transparente que se coloca justo encima del elemento.
// Así se aprovecha todo lo que ya sabe hacer el navegador (cursor, seleccionar, pegar,
// teclado del móvil...) y al terminar el texto se guarda en el elemento.
// En un marco, el mismo cuadro sirve para cambiar su nombre (el que se ve encima del marco).

import { estado, cambio, buscar, aPantalla } from "./estado.js";
import { ALTO_LINEA, FUENTE_DIBUJO, colorTrazo, TAMANO_NOMBRE_MARCO, FUENTE_MARCO } from "./constantes.js";
import { ajustarAlTexto, medirTexto, centro, recalcularFlechas, medirNombreMarco } from "./geometria.js";
import { confirmarCambio } from "./acciones.js";
import { temaActual } from "./lienzo.js";

const editor = document.getElementById("editor-texto");
let nombreAntes = ""; // nombre del marco al empezar (vuelve a él si se deja vacío)

/** Empieza a escribir en un elemento (forma, flecha o texto suelto). */
export function editarTexto(el) {
  if (estado.editando) terminarEdicion();
  estado.editando = el.id;
  estado.herramienta = "seleccionar"; // al terminar se vuelve a seleccionar
  estado.seleccion = new Set([el.id]);
  nombreAntes = el.tipo === "marco" ? el.nombre : "";
  editor.value = el.tipo === "marco" ? el.nombre : el.texto;
  editor.hidden = false;
  colocarEditor();
  editor.focus({ preventScroll: true });
  editor.setSelectionRange(editor.value.length, editor.value.length); // cursor al final
  cambio();
}

/** Termina de escribir (Esc, clic fuera o cambio de foco). */
export function terminarEdicion() {
  const id = estado.editando;
  if (!id) return;
  estado.editando = null; // primero, para que el "blur" de abajo no vuelva a entrar aquí
  editor.blur();
  editor.hidden = true;
  const el = buscar(id);
  if (el && el.tipo === "marco") {
    el.nombre = el.nombre.replace(/\s+/g, " ").trim() || nombreAntes || "Marco";
  } else if (el) {
    el.texto = el.texto.replace(/\s+$/, ""); // fuera espacios y saltos de línea sobrantes al final
    if (el.tipo === "texto" && el.texto.trim() === "") {
      // Un texto suelto vacío no sirve de nada: se quita.
      estado.elementos = estado.elementos.filter((x) => x.id !== id);
      estado.seleccion.delete(id);
    } else {
      ajustarAlTexto(el);
    }
  }
  recalcularFlechas(estado.elementos);
  confirmarCambio();
}

/** Coloca el cuadro de texto sobre el elemento. Se llama en cada redibujo (por si cambia el zoom). */
export function colocarEditor() {
  if (!estado.editando) return;
  const el = buscar(estado.editando);
  if (!el) {
    // El elemento ha desaparecido (por ejemplo, al deshacer): se cierra el editor.
    estado.editando = null;
    editor.hidden = true;
    return;
  }
  if (el.tipo === "marco") {
    colocarEditorDeMarco(el);
    return;
  }
  const zoom = estado.camara.zoom;
  const medida = medirTexto(editor.value || " ", el.tamano);
  const ancho = Math.max(medida.ancho, el.tamano * 0.6) * zoom + 6; // + 6: sitio para el cursor
  const alto = medida.alto * zoom;
  let izquierda;
  let arriba;
  if (el.tipo === "texto") {
    const p = aPantalla(el.x, el.y);
    izquierda = p.x;
    arriba = p.y;
  } else {
    // Dentro de una forma o en una flecha, el texto va centrado.
    const c = centro(el);
    const p = aPantalla(c.x, c.y);
    izquierda = p.x - ancho / 2;
    arriba = p.y - alto / 2;
  }
  editor.style.left = `${izquierda}px`;
  editor.style.top = `${arriba}px`;
  editor.style.width = `${ancho}px`;
  editor.style.height = `${alto}px`;
  editor.style.font = `${el.tamano * zoom}px ${FUENTE_DIBUJO}`;
  editor.style.lineHeight = String(ALTO_LINEA); // después de "font", que la reinicia
  editor.style.color = colorTrazo(el.trazo, temaActual());
  editor.style.textAlign = el.tipo === "texto" ? "left" : "center";
}

// El nombre de un marco se escribe en su sitio, encima de la esquina superior izquierda,
// con letra pequeña de la interfaz que no cambia con el zoom.
function colocarEditorDeMarco(el) {
  const p = aPantalla(el.x, el.y);
  const alto = TAMANO_NOMBRE_MARCO * ALTO_LINEA;
  editor.style.left = `${p.x}px`;
  editor.style.top = `${p.y - 4 - alto}px`;
  editor.style.width = `${medirNombreMarco(editor.value) + 12}px`;
  editor.style.height = `${alto}px`;
  editor.style.font = `${TAMANO_NOMBRE_MARCO}px ${FUENTE_MARCO}`;
  editor.style.lineHeight = String(ALTO_LINEA);
  editor.style.color = temaActual().marco;
  editor.style.textAlign = "left";
}

// Cada tecla actualiza el elemento al momento: la forma crece si el texto no cabe
// y las flechas enganchadas a ella se recolocan.
editor.addEventListener("input", () => {
  const el = buscar(estado.editando);
  if (!el) return;
  if (el.tipo === "marco") {
    el.nombre = editor.value.replace(/\n/g, " "); // el nombre es de una sola línea
    cambio();
    return;
  }
  el.texto = editor.value;
  ajustarAlTexto(el);
  recalcularFlechas(estado.elementos);
  cambio();
});

editor.addEventListener("keydown", (evento) => {
  // Esc termina; en el nombre de un marco, Intro también (es de una sola línea).
  const esMarco = buscar(estado.editando)?.tipo === "marco";
  if (evento.key === "Escape" || (esMarco && evento.key === "Enter")) {
    evento.preventDefault();
    terminarEdicion();
  }
});

editor.addEventListener("blur", () => terminarEdicion());
