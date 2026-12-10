# HospitalIA-Pizarra-Flujos

Pizarra de HospitalIA basada en Boceto, una demo de la receta `pizarra-flujos` del Kit Clonador. Los antecedentes y la atribución se documentan en [LEGAL.md](LEGAL.md).

Una pizarra web para dibujar diagramas de flujo con aspecto de boceto a mano: cajas, rombos, elipses, textos y flechas que se quedan pegadas a las formas. Se guarda sola en tu navegador y se exporta como imagen. Sin cuentas ni instalaciones.

Inspirada en Excalidraw. No es una app oficial ni contiene nada del original; mira [LEGAL.md](LEGAL.md).

## Funciones

- **Lienzo infinito.** Desplázate con la herramienta mano, manteniendo pulsada la barra espaciadora, con la rueda o con dos dedos en el trackpad. Zoom del 10 % al 400 % con Ctrl/Cmd + rueda, pellizcando o con los botones + y −; siempre acerca hacia donde está el puntero. Pulsa el porcentaje para volver al 100 %.
- **Formas, texto y flechas.** Rectángulos, rombos y elipses (con Mayús salen cuadrados o círculos), texto suelto o dentro de una forma (la forma crece si el texto no cabe) y flechas que se enganchan al borde de las formas y las siguen al moverlas. Todo con un trazo a mano que no "tiembla" al redibujar.
- **Editar.** Selecciona con un clic o con un recuadro (Mayús para sumar), mueve, redimensiona con los tiradores, duplica, borra, trae al frente o envía al fondo, y cambia color, relleno, grosor y tipo de línea. Deshacer y rehacer hasta 100 pasos.
- **Guardado y archivos.** Cada cambio se guarda solo en el navegador (también la posición y el zoom). Desde el menú puedes descargar el dibujo como `.json` y volver a abrirlo, o arrastrar el archivo a la pizarra.
- **Exportar imagen.** PNG o SVG, todo o solo la selección, con fondo o transparente, a 1×, 2× o 3× (PNG), recortado al dibujo con un margen. También puedes copiar el PNG para pegarlo en un documento o un correo.
- **Conectores con esquinas y curvos.** Cada flecha tiene un tipo de línea: *Recta*, *Con esquinas* (solo tramos horizontales y verticales, como en los diagramas de procesos) o *Curva*. Se elige en el panel de estilo (antes de dibujar o con flechas seleccionadas) junto con la punta del inicio y la del final (ninguna, flecha o punto); lo último que elijas se recuerda para las siguientes flechas. Al seleccionar una flecha con esquinas aparece un rombito verde en el centro de cada tramo intermedio: arrástralo para desplazar ese tramo (por ejemplo, para rodear una caja). En una curva, el rombito del punto medio la dobla hacia un lado u otro. Doble clic en un rombito movido lo devuelve a su sitio automático. Las flechas con esquinas salen y entran perpendiculares al lado más conveniente de cada forma y evitan cruzarlas.
- **Imágenes.** Inserta PNG, JPG, GIF, WEBP o SVG con el botón de imagen (o la tecla `I`), arrastrándolas a la pizarra (aparecen donde las sueltas) o pegándolas con `Ctrl/Cmd + V` (por ejemplo, una captura de pantalla; aparecen en el centro). Se mueven, duplican, borran, ordenan y redimensionan sin deformarse (con Mayús, libre). En el panel: borde (con el color y grosor elegidos) y esquinas redondeadas. Las flechas se enganchan a ellas como a cualquier forma, y salen en el PNG, el SVG y el archivo `.json`.
- **Marcos (diapositivas).** La herramienta *Marco* (tecla `F`) dibuja un rectángulo 16:9 (con Mayús, libre) con un nombre encima («Marco 1», «Marco 2»…; doble clic en el nombre o en el borde para cambiarlo). Tienen borde fino discontinuo, no se rellenan, las flechas no se enganchan a ellos y siempre quedan al fondo. Al mover un marco se mueve todo lo que tiene dentro. Un marco vacío se selecciona con un clic dentro; uno con cosas, por su borde, su nombre o con un recuadro. El botón **Marcos** (arriba a la derecha) muestra la lista en orden de presentación: ir al marco, cambiar nombre, subir, bajar y borrar.
- **Presentar.** El botón **▶ Presentar** (o `F5`, o `Ctrl/Cmd + Mayús + P`) pasa a pantalla completa sin paneles y muestra el primer marco ajustado a la pantalla; la cámara viaja de un marco a otro con un desplazamiento y acercamiento suave. Si no hay marcos, muestra todo el dibujo. Abajo aparece una barrita (se esconde sola a los 2 s sin mover el ratón, igual que el cursor) con «3 / 8», anterior, siguiente, láser, lápiz, colores del lápiz, deshacer trazo y salir. Lo que dibujes con el lápiz al presentar es temporal: se borra al salir o con `E`, y no se guarda. `Esc` sale y te devuelve a donde estabas.
- **Exportar cada marco.** En la ventana de exportar, «Cada marco por separado» (solo si hay marcos) descarga un PNG por marco, recortado exactamente al marco, con la escala y el fondo elegidos: `pizarra <nombre del marco>.png`. En el resto de exportaciones los marcos no salen.

### Presentar y grabar con Hospitalia-Grabador

1. Dibuja un marco por diapositiva (tecla `F`) y ordénalos en el panel **Marcos**.
2. Abre Hospitalia-Grabador, elige grabar **la ventana del navegador donde está la pizarra** y empieza a grabar.
3. Vuelve a la pizarra y pulsa **▶ Presentar** (o `F5`).
4. Avanza con `→`, espacio o clic en la mitad derecha; retrocede con `←` o clic en la mitad izquierda. Pulsa `L` para señalar con el láser y `P` para subrayar con el lápiz (con ellos activos, el clic dibuja en vez de avanzar; las teclas siguen pasando de marco). `E` borra lo dibujado.
5. `Esc` para terminar: lo dibujado durante la presentación desaparece y el dibujo queda como estaba. Detén la grabación.

### Atajos de teclado

| Atajo | Qué hace |
| --- | --- |
| `1` a `9` | Seleccionar, mano, rectángulo, rombo, elipse, flecha, texto, lápiz y goma |
| `M` / `L` | Resaltador (marcatextos) / puntero láser |
| `F` | Marco (diapositiva); con Mayús al dibujar o redimensionar, sin proporción 16:9 |
| `I` | Insertar imagen (abre el selector de archivos) |
| `Ctrl/Cmd + V` | Pegar una imagen del portapapeles (por ejemplo, una captura) |
| Doble clic en un rombito verde | Devolver ese tramo o esa curva a su posición automática |
| `Mayús` al redimensionar una imagen | Cambiar el tamaño sin mantener la proporción |
| `F5` o `Ctrl/Cmd + Mayús + P` | Presentar |
| Barra espaciadora (mantener) | Mano temporal para desplazar |
| Doble clic | Escribir en una forma o una flecha; en vacío, crear un texto |
| `Supr` (o `Retroceso` en Mac) | Borrar lo seleccionado |
| `Ctrl/Cmd + D` | Duplicar |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Mayús + Z` | Deshacer / rehacer |
| `Ctrl/Cmd + A` | Seleccionar todo |
| Flechas del teclado | Mover 1 px (10 px con Mayús) |
| `Esc` | Terminar de escribir, cancelar un arrastre, cerrar el menú o el panel de marcos, o soltar la selección |

**Durante la presentación:**

| Atajo | Qué hace |
| --- | --- |
| `→`, `↓`, espacio, `AvPág` o clic en la mitad derecha | Siguiente marco |
| `←`, `↑`, `RePág` o clic en la mitad izquierda | Marco anterior |
| `Inicio` / `Fin` | Primer / último marco |
| `L` | Activar o desactivar el láser |
| `P` | Activar o desactivar el lápiz temporal |
| `E` | Borrar todo lo dibujado en la presentación |
| `Ctrl/Cmd + Z` | Quitar el último trazo del lápiz |
| `Esc` (o salir de pantalla completa) | Terminar la presentación |

## Ejecutarla localmente

Abre una terminal en la carpeta que contiene `index.html`. Con Python 3 instalado, inicia un servidor local.

```bash
# Windows
py -m http.server 3000 --bind 127.0.0.1

# macOS o Linux
python3 -m http.server 3000 --bind 127.0.0.1
```

Abre http://localhost:3000 en tu navegador. La aplicación usa HTML, CSS y JavaScript estáticos y funciona sin instalar paquetes ni compilar. El servidor local permite registrar el *service worker* y usar el portapapeles en navegadores compatibles.

Los dibujos y las imágenes se guardan en el navegador. Para conservar una copia o mover un dibujo a otro equipo, usa **Menú → Guardar archivo** y guarda el JSON en un lugar adecuado para su contenido.

## Cómo está organizado el código

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La estructura: lienzo, paneles, menú y ventanas |
| `style.css` | Colores de la identidad, modo oscuro y aspecto de los paneles |
| `app.js` | Arranque, ratón/dedos/teclado, rueda y arrastrar archivos |
| `js/estado.js` | Todo lo que la app recuerda (elementos, selección, cámara...) |
| `js/trazo-a-mano.js` | El aspecto de boceto: líneas irregulares con semilla fija |
| `js/geometria.js` | Qué hay bajo el puntero, enganche de flechas y medida de textos |
| `js/conectores.js` | Recorrido de las flechas: recta, con esquinas (elección de lados y giros) y curva |
| `js/imagenes.js` | Datos de las imágenes en IndexedDB, caché en memoria y reducción al insertarlas |
| `js/lienzo.js` | Dibujar en el `<canvas>` (también los marcos y los trazos temporales) |
| `js/presentacion.js` | Modo presentación: pasos por marco, animación de la cámara, láser y lápiz temporales, barrita que se esconde |
| `js/acciones.js` | Duplicar, borrar, deshacer, zoom, abrir, guardar... |
| `js/editor-texto.js` | Escribir dentro de formas y flechas |
| `js/exportar.js` | PNG, SVG, portapapeles y la ventana de exportar |
| `js/archivos.js` | Guardado automático y lectura segura de archivos `.json` |
| `js/historial.js` | Deshacer y rehacer |
| `js/interfaz.js` | Botones y paneles, y el logo dibujado a mano |
| `js/avisos.js` | Mensajes y preguntas de sí o no |
| `js/constantes.js` | Colores, medidas y nombres que comparten los demás archivos |

## Decisiones

Cosas que la ficha no concretaba y cómo se han resuelto:

- **Exportar en modo oscuro:** la imagen usa siempre los colores "de papel" (fondo crema y tinta azul noche), porque la ficha pide que la exportación respete los colores elegidos. El modo oscuro solo cambia cómo se ve en pantalla: allí la tinta se muestra en `#E9E4D8` y los rellenos se mezclan con el fondo oscuro para no deslumbrar.
- **Relleno suave:** es el color del trazo mezclado al 20 % con blanco (opaco, para que las flechas y los textos de detrás no se transparenten).
- **Botones + y −:** saltan por escalones (10, 25, 50, 75, 100, 125, 150, 200, 250, 300 y 400 %) y acercan hacia el centro de la ventana, porque al pulsar el botón el puntero está sobre el propio botón. La rueda y el pellizco sí acercan hacia el puntero.
- **Una flecha sola seleccionada** muestra dos tiradores redondos en sus extremos en lugar del recuadro de 8 tiradores (que no tiene sentido en una línea). Arrastrar un extremo sobre una forma lo engancha a ella. Con varias cosas seleccionadas se usa el recuadro de 8 tiradores.
- **Mover o redimensionar una flecha sin su forma** la desengancha por ese lado; si se mueven juntas, sigue enganchada. Las flechas se enganchan solo a rectángulos, rombos y elipses (no a textos) y nunca a la misma forma por los dos lados.
- **Duplicar** una flecha junto con sus formas engancha la copia a las copias; si se duplica sola, la copia queda suelta.
- **Hacer clic dentro de una forma** la selecciona aunque no tenga relleno (más fácil para principiantes).
- **Texto:** tamaño de 20 px a zoom 100 %. Redimensionar un texto suelto cambia el tamaño de la letra; el texto dentro de una forma no cambia de tamaño. Las formas crecen desde su centro cuando el texto no cabe; si al redimensionar una forma queda más pequeña que su texto, vuelve a crecer al soltar.
- **Herramienta texto:** un clic en vacío crea un texto; un clic en una forma o una flecha escribe en ella. Un texto suelto que se queda vacío se borra.
- **Al terminar** de dibujar una forma, una flecha o un texto se vuelve a la herramienta seleccionar. Un clic sin arrastrar con una forma o la flecha no crea nada y deja la herramienta activa.
- **Lápiz (trazo libre):** dibuja a mano alzada con ratón, dedo o lápiz digital, para usar la app como pizarra en presentaciones. La herramienta sigue activa después de cada trazo; usa el color, grosor y tipo de línea del panel de estilo, y el trazo se puede seleccionar, mover, redimensionar, borrar y exportar como cualquier otro elemento.
- **Resaltador (M):** como un marcatextos: trazo ancho y semitransparente que deja ver lo que hay debajo. Empieza en amarillo y recuerda su propio color y grosor, aparte de los del lápiz.
- **Puntero láser (L):** un punto rojo que sigue al ratón; al arrastrar deja un rastro que se apaga solo en unos 2,5 segundos. No forma parte del dibujo: no se guarda, no se exporta y no se deshace.
- **Modo presentación (▶ Presentar, F5, Ctrl/Cmd + Mayús + P o Menú → Presentar):** pantalla completa sin paneles ni cuadrícula, un marco por paso. La transición dura 0,6 s con aceleración suave al principio y al final; el zoom se interpola en escala logarítmica. El marco se encaja con 12 px de aire (al presentar se permite acercar hasta el 800 %). Al cambiar el tamaño de la ventana se vuelve a encajar. Si el navegador no permite pantalla completa (iPhone), igual se ocultan los paneles. La barrita antigua (mano, resaltador, goma) se sustituyó por la de la ficha; se conservan los colores para el lápiz. Lo dibujado con el lápiz en la presentación no entra en el historial normal (Ctrl/Cmd + Z, dentro de la presentación, quita el último trazo). Mientras se presenta, el guardado automático guarda la cámara de antes de presentar.
- **Marcos:** el orden de presentación es el orden de los marcos en el dibujo (el de creación), y se cambia con subir/bajar en el panel; no hace falta un campo aparte. «Traer al frente» y «Enviar al fondo» no mueven los marcos. Duplicar un marco copia solo el marco (con un nombre nuevo), no lo que tiene dentro; borrarlo tampoco borra su contenido. Si al cambiar el nombre se deja vacío, vuelve el nombre anterior. Al redimensionar un marco su contenido no cambia.
- **Goma:** marca (en tenue) todo lo que toca al arrastrar y lo borra al soltar, como un solo paso de deshacer. Las flechas enganchadas a lo borrado se sueltan y se quedan donde estaban.
- **Elegir una herramienta** distinta de seleccionar suelta la selección. Cambiar el estilo con algo seleccionado también cambia el estilo de los próximos elementos.
- **Teclado:** además de `Supr`, borra la tecla `Retroceso` (la de borrar de los teclados de Mac). `Esc` termina de escribir, cancela un arrastre, cierra el menú o suelta la selección. Mover con las flechas del teclado cuenta como un paso de deshacer por pulsación.
- **Doble clic** reconocido a mano (dos pulsaciones en menos de 400 ms y 10 px) para que funcione también con el dedo. El cuadro de texto se abre al soltar, para que el móvil muestre el teclado.
- **Línea discontinua:** se dibuja con una sola pasada (dos pasadas discontinuas quedan confusas) y la punta de la flecha siempre es continua.
- **Etiquetas de flecha:** la línea se interrumpe detrás del texto para que se lea, también en PNG y SVG (con una máscara).
- **Conectores:** el recorrido con esquinas se elige probando los cuatro lados de cada forma y varias formas de unirlos; gana el más corto, con menos giros y sin atravesar las formas. Si un extremo está suelto, sale en horizontal o vertical hacia el otro extremo. Los ajustes de los tramos se conservan mientras el recorrido tenga los mismos tramos; si al mover las formas cambia el número de tramos, la flecha vuelve a su recorrido automático. La curva se dobla en perpendicular a la línea que une sus extremos. Doble clic en un rombito que no se ha movido escribe la etiqueta (como en el resto de la flecha).
- **Imágenes:** al insertarlas se reducen a 1600 px por lado como mucho y se guardan como JPEG (calidad 0,9) si no tienen transparencia o como PNG si la tienen; un SVG se convierte en PNG. Aparecen con 600 px como mucho por lado. Sus datos se guardan aparte, en IndexedDB (base `hospitalia-pizarra-imagenes`); el dibujo solo guarda su identificador. Al abrir la app se borran los datos de las imágenes que el dibujo ya no usa (durante la sesión no, para que Deshacer pueda recuperarlas). Duplicar una imagen no copia sus datos: las dos comparten el mismo. Mientras carga se ve un recuadro gris claro; si sus datos no se encuentran, un recuadro gris con una cruz. Una imagen no lleva texto dentro: doble clic sobre ella crea un texto suelto encima.
- **Archivo `.json`:** guarda los elementos (con `formato` y `version`, ahora la 3, que añade los marcos) y, si hay imágenes, un campo `imagenes` con sus datos incrustados. Los archivos de las versiones 1 y 2 se siguen abriendo igual (en la 1, las flechas son rectas con punta al final). La cámara y las preferencias se guardan solo en el navegador. Al abrir un archivo el dibujo se centra en la ventana. Abrir y vaciar se pueden deshacer.
- **Primera visita:** el modo oscuro se activa si el sistema lo usa; después manda la opción del menú.
- **Ventana de exportar:** 2× y "con fondo" vienen marcados. "Solo la selección" se desactiva si no hay nada seleccionado. "Copiar PNG" copia siempre un PNG con el fondo y la escala elegidos, aunque esté marcado SVG. Si un PNG fuera enorme (más de 16 millones de píxeles), se reduce la escala para que el navegador pueda crearlo.
- **Safari en Mac:** el pellizco del trackpad llega con eventos `gesture*`, que no son estándar; se usan solo para que Safari no amplíe la página entera.
- **Fuentes del dibujo:** Segoe Print (Windows), Bradley Hand y Chalkboard SE (Mac), Comic Sans MS, Marker Felt y, si no hay ninguna, `cursive`. Como dependen del ordenador, un SVG puede verse con otra letra en otro equipo.
- **Móvil:** en pantallas estrechas se oculta la marca, la barra de herramientas se pega a la izquierda (y se puede deslizar si no cabe) y no hay ayudas al pasar el puntero.
