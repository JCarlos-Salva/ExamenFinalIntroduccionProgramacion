# WORLD TIME · Reloj mundial interactivo

Aplicación web hecha solo con HTML5, CSS3 y JavaScript vanilla. Muestra la hora real de 11 ciudades,
con video de fondo por ciudad, mapa, comparador, alarmas, cronómetro, temporizador y cuenta regresiva.

## Cómo ejecutarla con XAMPP (con inicio de sesión y base de datos)
1. Instala **XAMPP** y, en su panel, enciende **Apache** y **MySQL**.
2. Copia la carpeta `WORLD_TIME` dentro de `C:\xampp\htdocs\`.
3. Abre `http://localhost/phpmyadmin` → pestaña **Importar** → elige `database/world_time.sql` → **Continuar** (crea la base `world_time` con sus 3 tablas).
4. Entra a **http://localhost/WORLD_TIME/**, crea tu cuenta y listo.
5. Si tu MySQL tiene contraseña, cámbiala en `api/config.php` (por defecto: usuario `root`, sin contraseña).

> Con **Live Server** o abriendo `index.html` directo, PHP no funciona: la página muestra el aviso y puedes usar **Continuar como invitado** (todo funciona, pero sin cuenta ni ranking).

Necesita internet para el mapa (Leaflet + mapas de CARTO con datos de OpenStreetMap) y las fuentes. El resto funciona sin conexión.

## Estructura
| Archivo | Responsabilidad |
|---|---|
| `index.html` | Estructura de todas las secciones |
| `css/styles.css` | Diseño, tema claro/oscuro y responsive |
| `js/cities.js` | Datos de las ciudades (zona horaria, coordenadas, video, texto) |
| `js/xmatrix.js` | Dibuja las horas como matrices 5x5 de X |
| `js/clock.js` | Cálculo de horas con `Intl.DateTimeFormat` (maneja el horario de verano) |
| `js/storage.js` | Lectura y escritura en LocalStorage |
| `js/tools.js` | Alarmas, cronómetro, temporizador, cuenta regresiva, avisos y sonido |
| `js/app.js` | Navegación, fondo de video, tarjetas, favoritas, comparador y mapa |

## Funcionalidades
- **Reloj mundial**: hora con segundos, fecha, país, bandera, zona horaria, diferencia con Lima, fase del día (amanecer, día, atardecer, noche). El color de acento cambia entre ámbar (día) y azul (noche).
- **Explorar ciudades**: tarjetas con hora en vivo, búsqueda sin importar tildes y favoritas.
- **Mapa mundial**: marcadores con nombre y hora, color según día/noche, zoom y desplazamiento.
- **Comparar horarios**: elige ciudades e indica una hora de Lima para ver qué hora es en cada una (avisa si cambia el día).
- **Alarmas**: crear, activar/apagar y eliminar, por ciudad. Suenan solo con la página abierta.
- **Cronómetro**, **Temporizador** y **Cuenta regresiva** (se guarda en LocalStorage).
- **Ajustes** (arriba a la derecha): tema claro/oscuro, 12/24 h, video de fondo y sonido. Se recuerdan al volver.

## Cómo añadir los videos
1. Consigue clips cortos en MP4 (10–20 s, 1080p o menos, de preferencia menos de 15 MB), por ejemplo en Pexels o Pixabay (revisa su licencia).
2. Guárdalos en `assets/videos/` con estos nombres: `lima.mp4`, `tokyo.mp4`, `new-york.mp4`, `london.mp4`, `paris.mp4`, `rome.mp4`, `dubai.mp4`, `seoul.mp4`, `madrid.mp4`, `rio.mp4`, `sydney.mp4`.
3. Recarga la página. Si falta un video, se muestra una imagen opcional `assets/images/<id>.jpg` (por ejemplo `paris.jpg`) o, si tampoco existe, el gradiente de la ciudad.

## Cómo añadir una ciudad
Copia un bloque de `js/cities.js`, cambia `id`, nombre, `tz` (lista de zonas IANA, p. ej. `Europe/Berlin`), coordenadas y `video`. La tarjeta, el mapa, las alarmas y el comparador la incluyen automáticamente.

## Nombres de las fotos y videos
Guarda las fotos en `assets/images/` (formato `.jpg`, `.jpeg`, `.png` o `.webp`) y los videos en `assets/videos/` (`.mp4`, H.264), con el nombre de cada ciudad:

| Ciudad | Nombre del archivo |
|---|---|
| Lima | `lima` |
| Tokio | `tokyo` |
| Nueva York | `new-york` |
| Londres | `london` |
| París | `paris` |
| Roma | `rome` |
| Dubái | `dubai` |
| Seúl | `seoul` |
| Madrid | `madrid` |
| Río de Janeiro | `rio` |
| Sídney | `sydney` |

Ejemplo: `assets/images/paris.jpg` y `assets/videos/paris.mp4`. Se escriben en minúsculas y sin tildes.

## Música y sonido de alarma
- **Música por ciudad:** guarda un `.mp3` por ciudad en `assets/sounds/music/` con el mismo nombre de la tabla de arriba (`lima.mp3`, `tokyo.mp3`, …). En la página principal, el botón **♫ Música** la activa; al cambiar de ciudad la canción cambia con un fundido. El navegador exige un clic para permitir audio, por eso empieza apagada.
- **Sonido de la alarma:** guarda `assets/sounds/alarm.mp3`. Si no existe, suena un pitido generado por el navegador. La alarma, el temporizador y la cuenta regresiva muestran una pantalla con campana animada y ondas, hacen parpadear el título de la pestaña y pausan la música hasta que pulses **Detener**.
- Usa música sin derechos de autor (por ejemplo de Pixabay Music o YouTube Audio Library) y respeta su licencia.

## Extras interactivos
- **Personaje caminante** (`js/walker.js`): un muñequito de píxeles hecho con X camina por el suelo del escenario, da media vuelta en los bordes y va más lento de noche. En cada ciudad lleva un objeto distinto (campo `icon` de `js/cities.js`). Al cambiar de ciudad entra caminando; si le haces clic salta y habla (saludo según la hora local, un dato de la ciudad y cuánto falta para la medianoche).
- **Barra del día**: un sol o luna se mueve según la hora local de la ciudad.
- **Reloj 3D**: el marco del reloj se inclina siguiendo el mouse.
- **Atajos**: ← → cambian de ciudad, M activa o apaga la música.
- **Desafío horario** (`js/game.js`): quiz de 10 preguntas sobre husos horarios con puntos, bono por rapidez, racha y récord guardado en LocalStorage. Las respuestas se calculan con `Clock`, no están escritas a mano.
- **Mejor hora para reunirse** (`js/planner.js`): en Comparar horarios, una línea de 24 horas por ciudad que marca el horario laboral (9–18 h) y en verde las horas en que todos coinciden.
- **Vuelta al mundo** (`js/fx.js`): botón que recorre las ciudades solo cada 9 segundos, con el personaje comentando cada una. Ideal para la exposición. También incluye el confeti.
- **Pantalla completa** (⛶), hora en la pestaña del navegador y confeti al terminar una cuenta regresiva o ganar el desafío.
- **Logros** (`js/achievements.js`): 12 insignias que se desbloquean al usar la app (visitar ciudades, crear una alarma, hablar con el personaje, sacar buena nota en el desafío…). Se guardan en LocalStorage y el personaje celebra cada una.
- **Sombra de la noche real en el mapa** (`js/sun.js`): calcula la posición del Sol con fórmulas astronómicas y dibuja la línea que separa el día de la noche.
- **Clima y amanecer/atardecer** (`js/weather.js`): temperatura, estado del cielo y horas de salida y puesta del sol de cada ciudad (API gratuita Open-Meteo; requiere internet).
- **Reloj analógico** en el escenario, personaje que comenta cosas por su cuenta y un código secreto escondido 🕹️.

## Login con PHP + MySQL
- `database/world_time.sql`: tablas `users` (cuentas), `user_data` (favoritas, alarmas, logros y ajustes de cada usuario, en JSON) y `scores` (ranking del desafío).
- `api/register.php`, `login.php`, `logout.php`, `me.php`, `save.php`, `score.php`; `api/config.php` tiene la conexión y las funciones comunes.
- `js/auth.js`: pantalla de acceso, sesión y sincronización. Cada cambio guardado en LocalStorage se envía a MySQL; al iniciar sesión en otro equipo se descargan tus datos.
- **Seguridad aplicada:** contraseñas con `password_hash` / `password_verify` (nunca se guardan en texto), consultas preparadas con PDO contra inyección SQL, `session_regenerate_id` al entrar, cookie de sesión `HttpOnly` + `SameSite`, solo se aceptan peticiones JSON (anti-CSRF básico), validación en el navegador **y** en el servidor, lista de claves permitidas y límite de intentos de acceso.
- Los nombres se muestran con `textContent` (nunca como HTML) para evitar XSS.

## Sol arrastrable (`js/sky.js`)
De día aparece un sol (de noche, una luna) sobre un arco de 24 horas. **Arrástralo** (o usa las flechas del teclado cuando lo enfoques) y la hora del reloj principal cambia: el escenario se oscurece de noche y se tiñe de naranja al amanecer y atardecer. El botón **⏱ Volver a la hora real** lo regresa a la hora actual.

## Pantalla de acceso con fotos
Al abrir la web aparece primero el login: a la izquierda, las fotos de los países cambian solas cada 6 segundos (con zoom suave, nombre y una frase de cada ciudad; las banderas de abajo permiten saltar a cualquiera) y a la derecha está el formulario. Las fotos son las mismas de `assets/images/<id>.jpg` (si falta alguna se ve el gradiente de esa ciudad).
La web de la hora queda **bloqueada** hasta que el servidor valide el correo y la contraseña. En la portada hay dos caminos: **Ingresar** (con tu cuenta, que valida el servidor) o **Entrar como invitado** (sin cuenta: todo funciona, pero el progreso solo se guarda en ese navegador y no hay ranking).
> Importante: el bloqueo visual de la página es parte de la experiencia; lo que de verdad protege los datos de cada usuario es el servidor, que exige una sesión válida para guardar y leer información (`api/save.php`, `api/me.php`).

## Mi zona horaria y perfil
- **Zona horaria detectada** (`Clock.myTz`): el navegador informa la zona del dispositivo (`Intl.DateTimeFormat().resolvedOptions().timeZone`). En la pantalla principal el chip **📍 Tú** muestra tu hora y cuántas horas de diferencia hay con la ciudad elegida; el botón **📍 Mi zona horaria** te lleva a tu ciudad. En la primera visita la web empieza en tu ciudad si coincide con una de la lista, y las alarmas nuevas usan tu ciudad por defecto.
- **Perfil** (`js/profile.js`): avatar, correo, fecha de registro, tu hora en vivo y 11 estadísticas (tiempo de uso, ciudades visitadas, logros, partidas, precisión, récord, **puesto en el ranking calculado por MySQL**, favoritas, alarmas, charlas y ciudad más visitada), un gráfico de barras con tus últimos 10 puntajes y las banderas de las ciudades que has visitado. Las estadísticas se guardan en LocalStorage y, con sesión iniciada, también en MySQL (clave `stats`).

## Fotos que se mueven como un video (`js/cine.js`)
- Con **una foto** por ciudad (`lima.jpg`) ya se mueve: se acerca, se aleja o se desliza, siempre con un movimiento distinto cada 8 segundos.
- Con **varias fotos** se vuelve un mini-video: guárdalas como `lima.jpg`, `lima-2.jpg`, `lima-3.jpg`… (hasta 6; deben ser seguidas, sin saltarse números) y se funden una con otra.
- Encima hay un destello de luz que cruza la imagen y polvo flotando. Si en esa ciudad llueve o nieva ahora mismo (datos de Open-Meteo), se ve lluvia o nieve animada.
- Si además pones un video `.mp4` de la ciudad, el video se ve por encima de las fotos.
- La pantalla de acceso usa los mismos movimientos en sus fotos.

- **Portada con reloj de X:** la pantalla de acceso muestra, sobre la foto, la hora en vivo del país que se está viendo (se actualiza sola y respeta el formato 12/24 h). En pantallas de celular se oculta junto con el texto de la foto.

## Botones de la barra superior
- **◐** cambia entre modo claro y oscuro · **24h / 12h** cambia el formato de la hora.
- **❚❚ / ▶** pausa o reanuda el movimiento del fondo (fotos animadas, luz, polvo, lluvia/nieve y videos).
- **🔊 / 🔇** activa o silencia todo el sonido (música, alarmas y avisos).
- **⛶** pantalla completa (modo presentación). iPhone y Safari móvil no permiten pantalla completa en páginas web, así que en esos dispositivos el botón se oculta solo.

## Amanecer y atardecer (`js/finder.js`, `js/sun.js`)
Pestaña **Amanecer 🌅**: muestra cuántas ciudades están amaneciendo, de día, atardeciendo o de noche, con filtros, la hora local en X, la altura del Sol, las horas de amanecer y atardecer, la duración del día y cuánto falta para el próximo evento. El control de arriba permite **mirar el mundo hasta 24 horas hacia adelante** ("¿dónde estará amaneciendo dentro de 6 horas?"). Se calcula en el navegador con la posición astronómica del Sol: no necesita internet ni servidor, así que funciona en GitHub Pages. Las horas son aproximadas (±2–4 minutos).

## Pasaporte mundial (`js/passport.js`, `js/countries.js`)
- **195 países** (193 de la ONU + Ciudad del Vaticano + Palestina) con capital, continente, zona horaria IANA y coordenadas aproximadas (`js/countries.js`). Clasificación convencional en 6 continentes.
- **Explorar** un país abre el reloj de su capital (en el escenario sin foto, con un fondo de color del continente). Los 11 países que ya tenían ciudad en WORLD TIME abren esa ciudad, con sus fotos, videos y música.
- Cada país nuevo recibe un **sello** con su código, la fecha de la primera visita y el número de visitas. Hay porcentaje de exploración mundial, barras por continente, títulos (Turista → Ciudadano del mundo), filtros y buscador. El pasaporte se guarda en LocalStorage y, con sesión iniciada, en MySQL (clave `passport`).
- Las banderas del pasaporte son imágenes de la librería abierta *flag-icons* (jsDelivr). Si no cargan, se muestra la bandera emoji. En Windows las banderas emoji se ven como letras (PE, JP…), por eso se usan imágenes.
- Las ciudades que ya habías visitado antes de existir el pasaporte reciben su sello automáticamente (con la etiqueta "ANTERIOR" en lugar de fecha).

## Menú por secciones (`js/menu.js`)
La barra superior tiene 5 entradas: **Reloj mundial**, **Explorar**, **Herramientas**, **Retos** y **Perfil**. Las tres del medio se despliegan al pulsarlas y muestran sus páginas con icono y una línea de explicación; se cierran al elegir una página, al pulsar fuera o con Escape. En el celular la barra se convierte en 5 pestañas con el icono arriba. La lista de páginas está en un solo lugar (`Menu.groups`): para añadir una página nueva se agrega ahí y su sección en `index.html`.

## Planificador de viaje (`js/trip.js`)
Herramientas → **Planificador de viaje ✈️**. Eliges origen y destino (tu ubicación detectada, las 11 ciudades o la capital de cualquiera de los 195 países), la fecha y hora de salida en el origen y la duración, y calcula **la hora local de llegada**: reloj de X, fecha (con "+1 día" si cambia el día), si llegas de día, al amanecer, al atardecer o de noche (con la posición real del Sol), una tabla con la salida y la llegada en ambas zonas y avisos cuando hay **cambio de horario de verano** durante el viaje, o cuando la hora de salida no existe o se repite ese día por ese cambio. Se puede intercambiar origen y destino, copiar un resumen para enviarlo y guardar hasta 10 viajes (se sincronizan con MySQL con la clave `trips`).
La duración la escribe el usuario: la app **no inventa tiempos de vuelo**.

## Modo concentración (`js/focus.js`, `js/ambient.js`)
Herramientas → **Modo concentración 🎯**.
- **Pomodoro:** concentración → descanso corto → … → descanso largo después de N sesiones (por defecto 25 / 5 / 15 min y 4 sesiones, que son los valores habituales de la técnica; todo se puede cambiar). Anillo de progreso, reloj de X, tarea opcional por sesión, botones Iniciar/Pausar, Saltar y Reiniciar, y opción de iniciar la siguiente fase automáticamente. El tiempo se calcula con la hora real de fin, así que no se atrasa si cambias de pestaña; mientras corre, la pestaña del navegador muestra el tiempo restante.
- **Sesiones honestas:** solo cuenta una sesión cuando el bloque de concentración se **completa**; saltar o reiniciar no suma.
- **Sonido ambiental** (`js/ambient.js`): lluvia, olas, ruido marrón y ruido blanco, **generados en el navegador** con Web Audio (sin archivos ni internet). Son aproximaciones sintetizadas, no grabaciones. Pueden sonar solo durante la concentración. El botón 🔊/🔇 de la barra los silencia.
- **Avisos del navegador** al terminar cada fase (opcional, hay que permitirlos).
- **Estadísticas:** meta diaria con barra de progreso, sesiones y minutos de hoy, racha actual y mejor racha, últimos 7 días (gráfico), mejor día, totales y últimas sesiones. Se guardan en LocalStorage y, con sesión iniciada, en MySQL (clave `focus`). El temporizador en marcha se retoma si recargas la página antes de que termine (clave local `focus-run`, que no se sube al servidor).

- **Barra y menú casi opacos:** la barra superior y el menú desplegable usan un fondo con 96 % de opacidad (variable `--bar`) para que se lean sobre cualquier foto o video; el contraste del texto se midió en el peor caso (≥ 4,6:1 en tema oscuro y claro).

## Misiones, XP y niveles (`js/quests.js`)
Retos → **Misiones y nivel 🎖️** (y el botón 🎖️ con tu nivel, arriba). Se apoya en lo que ya existe, sin duplicarlo: cada módulo avisa con `Progress.event(tipo, datos)`.
- **XP:** sello nuevo +20; logro +50; Desafío horario = puntos ÷ 10; sesión de concentración +15; viaje guardado +10; alarma +5. Lo repetible tiene **tope diario** (por ejemplo, 8 sesiones de concentración) para que no se pueda "farmear". Al estrenar el sistema se te da XP única por los sellos y logros que ya tenías.
- **Niveles:** el nivel L empieza en 50·L·(L−1) XP (nivel 2 = 100, nivel 5 = 1000, nivel 10 = 4500). Títulos: Novato, Viajero, Navegante, Capitán, Maestro del tiempo y Leyenda.
- **3 misiones diarias** y **2 retos semanales** (la semana empieza el lunes). Se sortean con una semilla de la fecha: el mismo día salen las mismas misiones, sin servidor. Cumplir las 3 de un día da el bono de "día perfecto" (+25 XP).
- **Recompensas por nivel (funcionan de verdad):** 5 colores para el personaje caminante y 5 avatares para el perfil.
- Se guarda en LocalStorage y, con sesión iniciada, en MySQL (clave `progress`). El XP se calcula en el navegador; si algún día hubiera un ranking de XP, habría que validarlo en el servidor.

## Clima dinámico (`js/weather.js`)
Explorar → **Clima 🌦️** (y al pulsar el chip del clima del escenario). Datos reales de **Open-Meteo** (gratis, sin clave, uso no comercial) para cualquiera de los 195 países:
- **Escena animada** que cambia con los datos: sol con rayos, luna y estrellas de noche, nubes que se desplazan más rápido con más viento (1 a 3 según la nubosidad), lluvia (3 intensidades), nieve, tormenta con relámpagos y niebla.
- Temperatura y sensación térmica (con botón **°C ↔ °F**), humedad, viento (velocidad, dirección y escala de Beaufort simplificada), ráfagas, nubosidad, precipitación, índice UV (escala de la OMS), amanecer y atardecer.
- **Próximas 24 horas** y **pronóstico de 7 días**, con avisos prácticos (tormenta, viento fuerte, UV alto, calor intenso, heladas).
- **Sobre el escenario de la ciudad** también se ven nubes, lluvia, nieve, niebla o relámpagos según el clima real del momento.
- Los datos se guardan 10 minutos y, si no hay internet, se muestran los últimos guardados, marcados como "sin conexión".
- Las animaciones representan el estado del cielo; no son una imagen real. Con el botón ❚❚ de la barra se pausan.
