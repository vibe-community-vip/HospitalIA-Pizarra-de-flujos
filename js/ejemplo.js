// Diagrama de ejemplo que se muestra en la primera visita, para no empezar con la pizarra en blanco.
// Las flechas se recolocan solas en el borde de sus formas al cargar (recalcularFlechas).
// Usa los tres tipos de línea: recta, con esquinas (las ramas del rombo) y curva (las que llegan a "Fin").
// Trae dos marcos (diapositivas) para probar el modo presentación: uno con el diagrama y otro vacío al lado.

import { VERSION_FORMATO } from "./constantes.js";

const TINTA = "#072E53";
const VERDE = "#67A434";
const ROJO = "#C8553D";
const AZUL = "#1F8FD0";

const forma = (id, tipo, x, y, ancho, alto, texto, trazo = TINTA, relleno = "ninguno") => ({
  id, tipo, x, y, ancho, alto, texto, trazo, relleno, grosor: 2, linea: "continua", tamano: 20, semilla: 1000 + id.length * 97 + x,
});

const flecha = (id, desde, hasta, texto = "", conector = "recta") => ({
  id, tipo: "flecha", desde, hasta, x1: 0, y1: 0, x2: 0, y2: 0, texto, trazo: TINTA, relleno: "ninguno", grosor: 2, linea: "continua", tamano: 18, semilla: 2000 + id.length * 31 + id.charCodeAt(1),
  conector, puntaInicio: "ninguna", puntaFin: "flecha", ajustes: [], doblez: 0,
});

// Marco 16:9 (1520 × 855). Los marcos van primero en la lista: se pintan al fondo.
const marco = (id, x, y, nombre) => ({
  id, tipo: "marco", x, y, ancho: 1520, alto: 855, nombre, texto: "", trazo: TINTA, relleno: "ninguno", grosor: 1, linea: "discontinua", tamano: 20, semilla: 3000 + x,
});

export const EJEMPLO = {
  formato: "trazo",
  version: VERSION_FORMATO,
  elementos: [
    marco("marco1", -210, 30, "Flujo de una solicitud"),
    marco("marco2", 1410, 30, "Siguiente diapositiva"),
    forma("titulo", "texto", 380, 70, 340, 40, "Flujo de una solicitud de diagnóstico", AZUL),
    forma("solicitud", "rectangulo", 440, 150, 220, 80, "Llega la solicitud"),
    forma("exploratoria", "rectangulo", 440, 290, 220, 80, "Conversación exploratoria"),
    forma("conviene", "rombo", 400, 430, 300, 140, "¿Conviene el\ndiagnóstico?"),
    forma("propuesta", "rectangulo", 130, 610, 220, 80, "Enviar propuesta", VERDE, "suave"),
    forma("cerrar", "rectangulo", 750, 610, 220, 80, "Agradecer y cerrar", ROJO, "suave"),
    forma("fin", "elipse", 470, 770, 160, 70, "Fin"),
    flecha("f1", "solicitud", "exploratoria"),
    flecha("f2", "exploratoria", "conviene"),
    flecha("f3", "conviene", "propuesta", "Sí", "esquinas"),
    flecha("f4", "conviene", "cerrar", "No", "esquinas"),
    flecha("f5", "propuesta", "fin", "", "curva"),
    flecha("f6", "cerrar", "fin", "", "curva"),
    forma("siguiente", "texto", 1960, 440, 0, 0, "Agrega aquí tu siguiente diapositiva", "#8A8F98"),
  ],
};
