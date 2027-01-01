# Estilo de la interfaz

Este documento dice cómo se ve y cómo funciona todo lo que aparece encima del mapa: ventanas, paneles, botones y avisos. Se lee antes de agregar o cambiar algo de la interfaz, y se actualiza en el mismo pull request.

Cada regla lleva un estado:

- **Decidido:** lo eligió Pablo.
- **En uso:** lo eligió Claude y el juego ya lo cumple. Pablo puede cambiarlo cuando lo vea.
- **Sugerencia:** lo propone Claude para lo que todavía no existe.

## 1. La idea

**Decidido** (1 de enero de 2027): toda la interfaz es de **pergamino y madera**, como Ikariam, Travian o Age of Empires II. Algunas piezas se van a retocar a medida que avancemos.

Hay dos materiales, y cada uno significa algo:

| Material | Para qué | Dónde |
|---|---|---|
| **Madera**, con letras claras | Lo que está siempre en la pantalla | Recursos, menú, jugador, minimapa, nombre de las ciudades, barra para colocar un edificio |
| **Pergamino** con marco de madera, con letras oscuras | Lo que se lee y donde se decide | Ventanas, lista de lo que está en marcha, explicaciones, avisos, casilla elegida |

Cuatro principios, **en uso**:

1. **Lo importante se ve sin buscarlo.** El número grande primero y el detalle después.
2. **Cada número se puede explicar.** Al tocar un recurso se ve de dónde sale.
3. **Si algo no se puede hacer, dice por qué.** El botón se ve gris y el motivo está al lado, en rojo.
4. **El color nunca va solo.** Lo terminado lleva un tilde, lo bloqueado un candado y lo que falta un texto.

## 2. Colores y letras

**En uso.** Los colores están en `web/src/ui/styles/theme.css`, con nombre. En el resto se escribe `var(--ink)`, no el color.

| Nombre | En pergamino | En madera | Para qué |
|---|---|---|---|
| `--ink` | `#33210f` | `#fdeecb` | Texto |
| `--muted` | `#6b4d2c` | `#ecd3a2` | Texto secundario |
| `--good` | `#2f6a1c` | `#c3e88a` | Lo que se gana, lo que está libre |
| `--bad` | `#a32217` | `#ffb9a6` | Lo que falta, lo que está lleno |
| `--warning` | `#8a5200` | | Lo que tiene una consecuencia, como dejar otro trabajo |
| `--accent` | `#8a2a1c` | | Rojo del lacre: lo elegido, el nivel, el botón principal |
| `--fill` | `#5e8f34` | | Barras de progreso |
| `--gold` | | `#e0b95c` | Borde de los botones redondos y de la ciudad propia |

- **Títulos y botones principales:** Alegreya, en negrita. **Todo lo demás:** Alegreya Sans. Las dos son libres y están dentro del juego, no se piden a otro sitio.
- **Tamaños:** 30 el título de una ventana, 20 el de una tarjeta, 17 el texto y 15 lo secundario. Nada que haya que leer es más chico que 14.
- **Las cifras tienen todas el mismo ancho**, para que no se muevan al contar.

## 3. Las piezas

**En uso.** Antes de crear una pieza nueva, se busca aquí.

| Pieza | Cuándo se usa | En el código |
|---|---|---|
| **Ventana** | Todo lo que se abre: un edificio, la gente, construir | `shared/GameWindow.tsx` |
| **Panel** | Algo pequeño que no tapa el juego | Clase `panel` |
| **Tarjeta** | Cada tema dentro de una ventana | Clase `card` |
| **Tarjeta con imagen** | Elegir entre cosas que se ven: edificios, objetos | Clase `picture-card` |
| **Filas** | Listas de gente | Clase `rows` |
| **Pestañas** | Filtrar una lista | Clase `tabs` |
| **Barra de progreso** | Tiempo que falta o almacén que se llena | `shared/ProgressBar.tsx` |
| **Costo** | Todo lo que se paga, siempre con su tiempo | `resources/Cost.tsx` |
| **Hueco** | Un lugar para un objeto, aunque esté vacío | Clase `slot` |
| **Icono** | Acciones y opciones | `shared/Icon.tsx` |
| **Error** | El server rechazó algo | `shared/Problem.tsx` |
| **Confirmación** | Lo que hace perder algo | `shared/ConfirmButton.tsx` |

### Ventanas

- Están en el centro, con la ciudad oscurecida detrás. Se cierran con la X roja, con Escape o tocando fuera.
- Arriba van la imagen, el título y una línea que lo aclara. **Un edificio asoma por encima del marco**, con su modelo real.
- En el medio van las tarjetas. Si no entran, se desplaza solo esa parte.
- Abajo van las acciones que abren otra ventana, y demoler al final.
- Si una ventana abre otra, se ve solo la última. Al cerrarla, se vuelve a la anterior.

### Botones

| Botón | Para qué |
|---|---|
| **Rojo lacre** | Lo principal de la tarjeta, lo que gasta o empieza algo. Uno por tarjeta |
| **Pergamino** | Todo lo demás |
| **Pergamino con letra roja** | Abre algo peligroso, como demoler. Pregunta antes |
| **Gris** | Ahora no se puede. El motivo va al lado |
| **Redondo de madera** | Lo que mueve el mapa o coloca un edificio |

Un botón dice lo que hace: "Upgrade", no "OK". Al confirmar se repite el verbo, y el otro botón dice qué se conserva: "Demolish" y "Keep it".

### Iconos

- Son **a todo color**, con formas simples. Con un solo color se confunden entre ellos.
- Siempre llevan su texto, salvo los que mueven el mapa y cerrar, que lo muestran al dejar el ratón encima.
- Los edificios y los objetos no usan iconos, sino una imagen de su modelo 3D. Así, uno nuevo ya tiene la suya.

## 4. Cómo se muestra cada cosa

**En uso.**

| Qué | Cómo |
|---|---|
| **Recursos** | Arriba, al centro: cantidad, lo que entra y cuánto gana por minuto. Al tocar uno, qué edificio aporta cuánto y cuándo se llena |
| **Lo que está en marcha** | Lista a la izquierda con obras, mejoras, investigaciones, objetos y capacitaciones. Lo que termina antes va primero, y cada fila abre su edificio |
| **Un edificio** | Lo que produce en grande, lo que está haciendo, la mejora con lo que se gana y lo que cuesta, y la gente |
| **La gente** | Lista a la izquierda y la persona elegida a la derecha |
| **Las investigaciones** | Árbol que crece hacia la derecha. Verde con tilde es hecha, amarillo es en curso, claro es posible y oscuro con candado es bloqueada. La elegida se explica debajo |
| **Construir, inventario y fabricar** | Tarjetas con imagen. Lo que no se tiene o no se puede se ve gris |
| **Una casilla del mapa** | Panel abajo a la izquierda, que no frena el juego |
| **Un aviso** | Panel arriba a la derecha |

## 5. Computadora y celular

**En uso.** Se diseña primero para la computadora y se adapta al celular. Pablo todavía no dijo cuál va primero.

- Todo lo que se toca mide al menos 44 píxeles.
- Nada depende solo de pasar el ratón por encima.
- Con menos de 960 píxeles de ancho, la lista de lo que está en marcha empieza cerrada.
- Con menos de 700, las ventanas ocupan el ancho, las tarjetas van en una columna y las que tienen imagen en dos. La persona elegida reemplaza a la lista.
- Lo que se mueve con el teclado tiene un borde que muestra dónde está.

## 6. Para lo que viene

**Sugerencia.** Con las mismas piezas:

| Qué | Cómo se vería |
|---|---|
| **Informe de un ataque** | Ventana ancha con los dos bandos enfrentados, las pérdidas en el centro y una barra con el límite de lo que se puede perder |
| **Comercio** | Ventana con pestañas para ofertas, lo propio y lo que está en viaje |
| **Mensajes y noticias** | Ventana con la lista a la izquierda y el mensaje a la derecha, igual que la gente. El botón del menú lleva un círculo rojo con los que faltan leer |
| **Algo terminó** | Panel arriba a la derecha que se va solo y abre su edificio al tocarlo |
| **Palabras que se explican** | Subrayadas con puntos. Al tocarlas se abre la misma explicación que en los recursos |

## 7. Lo que falta definir

| Tema | Hoy |
|---|---|
| Idioma de la interfaz | Inglés |
| Qué va primero, computadora o celular | Computadora |
| Sonidos al abrir, construir o terminar algo | No hay |
