# VICE STATE v0.9.1 — cooperativo online para 2 personas

Mundo abierto original de **SoyHckrcitoo** con **doble protagonista**:
**Marco Vidal** y **Lola Ferrer**, pareja criminal propia. Pulsa **N** (o los
retratos del HUD) para cambiar entre ellos con una transición de cámara que
sube al mapa y baja hasta el otro. Cada uno conserva su posición, su coche
cercano, su salud y su chaleco; **el dinero es compartido** (bolsa común).
El que no controlas sigue en el mundo, en su zona, y te saluda si te acercas.
**Rocco** complica la vida y la policía pone las estrellas. Todo el contenido
—ciudades, historia, personajes y vehículos— es original, inspirado solo en la
*sensación* de los grandes mundos abiertos. No usa assets, logos, mapa,
modelos, caras, ropa ni nombres de GTA/Rockstar.

## El mapa: España completa, comprimida

España a escala real no cabe en un navegador (ni en ningún juego), así que
VICE STATE la comprime como hacen los mapas de GTA con una región:
**~2,5 km de lado jugable** con la silueta reconocible de la península, mar
alrededor, Baleares y Canarias como guiño, meseta, Pirineos, Sierra Nevada,
campo con parcelas/árboles/olivares y autovías con guardarraíles y carteles.

Ciudades jugables conectadas por autovía: **Madrid** (la detallada, con
restaurante, discoteca, taller, comisaría y hospital), **Barcelona**,
**Valencia** (con puerto y gasolinera), **Sevilla**, **Bilbao** (con
aeródromo), **Málaga**, **A Coruña**, **Palma** y **Las Palmas**, más pueblos
intermedios: Zaragoza, Alicante, Granada, Valladolid, Toledo, Córdoba,
Murcia, León, Burgos y Pamplona.

GUI estilo GTA V (inspirada, sin copiar assets): minimapa rectangular con
blips, barras de salud y chaleco, **ruta GPS morada** calculada por el grafo
de autovías, mapa completo con **M** (zoom y desplazamiento), y nombre de la
zona al entrar («MADRID», «BARCELONA»…).

## Cómo jugar

- **Windows:** `VICE-STATE.exe` portable. Doble clic y a jugar: sin instalar,
  sin admin. Al no estar firmado, SmartScreen puede avisar la primera vez:
  «Más información → Ejecutar de todas formas».
- **Navegador / cualquier sistema:** `VICE-STATE-JUGAR.html`, un solo archivo
  **offline** (~16 MB). No necesita internet.

Autoguardado + guardado en pausa. «Continuar» restaura dinero, salud,
armadura, misión, posición, coche y configuración.

## Controles

| Tecla | Acción |
|---|---|
| W A S D | Moverte / conducir |
| Tab | Inventario |
| N | Cambiar de protagonista: Marco ⇄ Lola (en cooperativo, cada uno es el suyo) |
| Enter | Chat de texto (cooperativo online) |
| V | Cámara: tercera lejos / cerca / primera persona |
| Clic izquierdo / Q | Puñetazo a pie |
| Ctrl / C | Agacharte a pie (en pantalla completa y en el .exe, Ctrl+WASD no abre nada fuera; en navegador sin pantalla completa Ctrl+W no siempre se puede bloquear) |
| Ratón | Cámara (clic para capturarlo) · rueda: zoom |
| Flechas | Girar la cámara sin ratón |
| Shift | Correr a pie |
| Espacio | Saltar · freno de mano en coche |
| F | Entrar / salir de un coche · robar uno ocupado (forcejeo animado) |
| E | Hablar con cualquier persona / interactuar (taller, gasolinera) |
| 1–4 | Elegir respuesta en una conversación |
| H | Claxon |
| R | Radio del coche (3 emisoras originales + apagado) |
| M | Mapa completo de España |
| P / Esc | Pausa |
| F3 | Mostrar FPS |
| F11 | Pantalla completa (app de Windows) |

## Qué hay en v0.9: cooperativo online

**Online cooperativo** en el menú principal: uno crea sala y pasa el código
de 6 caracteres; el otro se une con ese código. En la sala, cada uno elige
protagonista — quien elige a **Marco** deja a **Lola** al otro y viceversa,
sin duplicados — y el anfitrión pulsa «Empezar juntos» (historia nueva o
continuar la suya). Sirve para pasarse las 91 misiones entre los dos: lo que
complete cualquiera cuenta para ambos.

- Conexión **P2P WebRTC directa** entre los dos PCs, sin cuentas y sin
  servidor propio: señalización gratuita del servidor público de PeerJS
  (0.peerjs.com) y STUN público. Nada de datos personales.
- Se sincroniza: posición/rotación/animación de ambos, coche de cada uno
  (puedes subir de **pasajero** al coche de tu compañero con F), salud de
  cada uno, **dinero e inventario compartidos**, misión y paso, estrellas,
  hora y clima, diálogos de misión para los dos, chat con Enter, ping y
  nombre/salud del compañero en pantalla y en el minimapa.
- Policía y bandas atacan al jugador más cercano de los dos. El anfitrión
  manda en misión/dinero/estrellas; si se cae la conexión, reconecta solo
  y la historia sigue donde iba. Salir del cooperativo no rompe la partida
  del otro.
- Límite honesto: sin servidor TURN de pago, si los dos routers tienen NAT
  estricta puede no conectar; el juego lo dice claro. En la misma wifi
  funciona siempre. La ambientación (tráfico/peatones) la simula cada PC;
  lo compartido de verdad es historia, jugadores, coches y policía/bandas
  que os persiguen.

## Qué había en v0.8

Playtest completo jugando todo el mapa (ciudades, pueblos, autovías, costa,
montaña, cada tipo de interior, policía 0–5★, misiones de los 5 capítulos y
la 91) y barrido de bugs: el modo seguro ya no sobrescribe tu guardado,
guardar en la entrega final no bloquea la partida, la elección del maletín
no se pierde si estás en pausa, detenido/muerto en coche reaparece bien,
inventario y diálogo sueltan el ratón, Tab/M no se cuelan en pausa, la
negociación no se reabre sola, los disparos ya no atraviesan paredes, el
daño por choque es por golpe y no por frame, el tráfico para en rojo,
claxon con H, pasos/puertas/derrape/UI suenan, motor y sirena callan en
pausa, las ciudades fuera de Madrid tienen suelo urbano y plaza, sombras
también en Baja, estrellas y nubes te siguen por toda España, lluvia fuera
de los interiores y FSR con buffer HalfFloat y exposición coherente.
Honestidad: es realismo indie en navegador con assets libres; no es un AAA
ni «GOTY» literal, es el máximo pulido posible en esta base.

## Qué había en v0.7

Cámara con colisión (no atraviesa edificios, suelo ni pies) y transición suave al entrar, interiores rehechos con mobiliario modelado y luz cálida, coches con daño por piezas (parachoques, capó, cristales, ruedas pinchadas, motor) y gasolina con consumo y repostaje pagando, inventario con Tab, cambio de protagonista con N, cámara con V (tercera lejos/cerca/primera persona), puñetazo con clic o Q, agacharse con Ctrl o C sin abrir nada fuera en pantalla completa/.exe, y secuencia entrar/salir del coche sin bucles. Límite honesto: interiores y modelos son realismo indie en navegador con assets libres, no GTA IV.

## Qué había en v0.6

- **Arranque que nunca se queda en «Cargando España…»**: progreso real por
  fases con barra, captura de errores de arranque con la causa en pantalla,
  botones de reintentar / **modo seguro** (PC PATATA, sin modelos realistas
  y sin leer el guardado) / borrar guardado, watchdog de 45 s sin progreso,
  guardados corruptos saneados en vez de bloquear, modelos que cargan
  después del menú y troceados (si uno falla se juega con el procedural) y
  calidad Media por defecto en Intel UHD integrada para que el primer frame
  no cuelgue el driver.
- **Historia completa: 91 misiones principales en 5 capítulos** originales
  (1 La bolsa común, 2 Rutas del norte, 3 Neón y meseta, 4 Sur caliente,
  5 España entera). Tipos variados: entrega, persecución, robo, escolta,
  carrera, infiltración en interior, defensa, negociación con diálogo,
  huida de la policía, golpe con preparación, reconocimiento y recogida
  múltiple, repartidos por ciudades y pueblos, alternando Marco/Lola, con
  complicaciones (contrarreloj, emboscada de banda, estrellas).
  **Honestidad de autoría:** las 6 primeras y la 91 son autorales; las 84
  restantes se generan por plantillas variadas (tipo, lugar, contacto,
  carga, complicación y diálogo cambian en cada una; no son 84 copias).
- **Selector de misiones en pausa**: registro por capítulos con hechas,
  actual y bloqueadas; repetir una hecha no pierde el progreso de historia.
- Si tu guardado era de la v0.5 con la historia «terminada» en la misión 6,
  al continuar sigues en la 7: la historia nueva continúa.

## Qué había en v0.5

- **IA de NPCs por arquetipos**: ciudadanos que huyen, graban con el móvil,
  miran o llaman a la policía; valientes que se encaran y pegan; bandas
  inventadas por zona (**Los del Neón**, **Marea Sur**, **Meseta Crew**, con
  pañuelo de color) que defienden su territorio, persiguen, pegan y algunos
  disparan con arma visible, fogonazo, trazadora y sonido; comerciantes que
  venden comida y dan encargos; policía que busca cobertura, apunta y
  dispara con 3+ estrellas. Reaccionan a robos, casi atropellos, puñetazos
  y disparos cercanos.
- **Hablar con todas las personas** (E): cualquier peatón, banda, policía o
  comerciante tiene nombre inventado y diálogo ramificado según arquetipo,
  zona, hora y búsqueda. Cada respuesta hace algo: información real de
  sitios, dinero, comida que cura, encargo secundario, negociar paz con una
  banda, sobornar o entregarte a la policía, amenazar y que huya o pelee.
- **Robo de coche animado**: los coches ocupados llevan conductor visible.
  Con F tiras de la puerta, el conductor sale asustado o se resiste según su
  arquetipo, hay forcejeo corto y entras; los testigos graban/llaman y la
  banda defiende su coche. Cancelable moviéndote o con F.
- **Combate a puños** (V): salud de NPC, caída y levantada, botín, y
  consecuencias con policía y bandas. Sin gore.
- **Interiores en TODOS los edificios**: cada edificio (~350 registrados en
  toda España) tiene puerta física articulada en su fachada que se abre al
  acercarte y se entra **caminando**, sin botones ni pantallas de carga.
  Interior procedural en planta baja por tipo —vivienda, tienda, bar,
  restaurante, oficina, taller, comisaría, hospital, discoteca, almacén,
  hangar, museo, iglesia— con suelo, paredes, mobiliario con colisión, luz
  interior y un NPC dentro con quien hablar. Solo el edificio cercano tiene
  interior activo (streaming/culling); en PC PATATA se simplifica.
- **Animaciones trabajadas** sobre los huesos Rocketbox: miedo con manos
  arriba, puñetazo/empuje/tirón de puerta, apuntar y disparar con retroceso,
  golpe recibido, caída, gestos al hablar y huida. Siguen sin existir clips
  libres de correr/agacharse: son procedurales documentados.
- **Límite honesto frente a GTA V**: los modelos no son «mínimo GTA V» ni
  hiperrealistas; en un navegador con assets libres eso no es alcanzable.
  La v0.5 empuja materiales, iluminación, sombras de contacto y variedad
  (ropa/pelo/pañuelos de banda) sobre los Rocketbox MIT de la v0.4.

## Qué había en v0.4

- **Personas realistas de verdad**: Marco, Lola, peatones y policía son
  avatares **Microsoft Rocketbox** (MIT) con proporciones humanas reales,
  ropa de calle/uniforme y texturas fotográficas, animados con clips
  idle/walk/talk/phone (correr y agacharse son procedurales sobre el rig).
  Se acabó el aspecto «juego de PS1» de los muñecos estilizados.
- **Coches realistas de diseño ficticio compuesto** (enfoque GTA): modelos
  genéricos de Comrade1280 (CC BY 4.0, atribución en
  `LICENCIAS-ASSETS.md`) con **marcas y nombres inventados nuestros**
  visibles en el morro y la trasera: **Velmara Falco GT**, **Nortea Meseta
  300 / Alba / Familiar**, **Korda Brisa 4x4 / Campo**, **Perea CargaMax**
  y la moto procedural **Solmoto Mareta 125**. Ningún coche ni logo real.
  Patrulla y taxi con livery propia, ruedas que giran y dirigen, faros y
  pilotos emisivos de noche/freno. Sin puerta articulada en los modelos.
- **Entorno**: fachadas a 1024, cielo con nubes procedurales y entorno de
  reflejos 1024 para pintura y cristales. FSR y PC PATATA como siempre.

## Qué había en v0.3

- **Doble protagonista jugable**: Marco (chaqueta turquesa, cuerpo medium) y
  Lola (top rosa, cuerpo feminine), con skins propias recoloreadas desde
  bases CC0 de Kenney y retratos originales en el HUD. Cambio con N,
  transición zoom-out al mapa y zoom-in al otro, estado propio por personaje
  y dinero compartido. El guardado incluye a los dos (y lee guardados v0.2).
- **Misiones alternas**: 1 Marco, 2 Lola, 3 Marco, 4 Lola, 5 Marco,
  6 Lola. Cada misión fuerza su protagonista con diálogo que lo explica;
  el maletín final lo decide Lola: entregárselo a Marco o venderlo a Rocco.
- **Animaciones vivas**: mezcla suave idle/walk/run según aceleración y
  velocidad real, inclinación al girar y al esprintar, salto/caída,
  agacharse (C/Ctrl), entrar/salir del coche sincronizado con la puerta,
  gestos de diálogo sobre los huesos del rig, peatones que huyen, miran o
  **graban con el móvil** cuando hay búsqueda policial, y agente que baja
  de la patrulla corriendo hacia ti.
- **Mapa más detallado**: bordillos y pavimento táctil, alcantarillas y
  desgaste del asfalto, papeleras/bolardos/árboles urbanos instanciados,
  paradas de bus, terrazas de café, escaparates con interior simulado y
  rótulos que se encienden de noche, fachadas con variante por edificio,
  parcelas de cultivo con surcos y caminos de tierra, balas de paja,
  arena mojada y espuma animada en la costa, montañas con color por altura
  (verde → roca → nieve), cielo/niebla más cinematográficos y reflejos
  envMap reforzados en cristales y pintura. Todo instanciado y con culling
  por distancia; en PC PATATA el detalle nuevo desaparece.

## Qué había en v0.2

- **Historia de 6 misiones entre ciudades**: Madrid → Valencia, robo del Falco
  con persecución, pintura y entrega en Barcelona, paquetes por España,
  carrera Madrid–Valencia por la autovía y el maletín de Bilbao con decisión
  final (Lola paga limpio en Madrid; Rocco paga más en Valencia con 3
  estrellas).
- **Personajes riggeados de verdad**: cuerpos Kenney Animated (CC0) con
  esqueleto de 45 huesos y clips Idle/Walk/Run/Jump/Crouch mezclados según
  velocidad, 8 skins variadas para jugador, peatones, policía y Lola.
  Peatones que conversan en parejas, huyen del peligro y un agente que baja
  de la patrulla cuando te está deteniendo.
- **Realismo PBR estilizado**: 9 texturas CC0 de Poly Haven (asfalto, acera,
  ladrillo, hormigón, estuco, arena, teja, metal, hierba) con normal y
  roughness, fachadas variadas con ventanas que se encienden de noche,
  escaparates y neones, coches con carrocería extruida, pintura metalizada
  con reflejo de entorno, cristales reflectantes, llantas con radios, puerta
  articulada, suspensión que cabecea/balancea, faros reales de noche y luz
  de freno. Cielo de atardecer, tonemapping ACES, niebla tintada, océano con
  normales animadas, lluvia con carretera mojada y charcos.
- **Tráfico por autovías y calles** que frena si le bloqueas, **policía
  0–5 estrellas** en cualquier punto de España, taller (pintar/reparar) y
  gasolinera, interior jugable de La Brasa, radio sintetizada y ciclo
  día/noche completo.

## FSR (lo que pediste como «DLSS»)

**DLSS es solo de gráficas NVIDIA RTX**; en una Intel UHD no puede funcionar.
VICE STATE usa el equivalente abierto, **FSR**: renderiza la escena 3D a
resolución interna reducida y la escala con un pase de nitidez tipo RCAS.
La interfaz y el minimapa siempre van a resolución nativa, sin borrón.

Modos en Configuración: **No / Calidad 77 % / Equilibrado 67 % /
Rendimiento 50 % / Ultra 40 %**. Por defecto según calidad: Alta y Media con FSR Calidad,
Baja Equilibrado y Patata Rendimiento. Si los FPS
caen, el autoajuste baja primero el escalado FSR antes de tocar nada más.

## Calidades y PC PATATA

- **ALTA** es la experiencia principal: sombras 2048, más tráfico/peatones,
  distancia de dibujo 560 m.
- **MEDIA** equilibrada, **BAJA** ligera sin sombras.
- **PC PATATA** 🥔 deliberadamente feo y rapidísimo: materiales planos,
  colores lavados, sin sombras ni detalle decorativo, FSR Rendimiento y
  distancia corta. Se ve peor a cambio de FPS, como debe ser.

Si el navegador renderiza por software (sin GPU), el juego arranca solo en
Baja + FSR Rendimiento para no arrastrarse; puedes subirlo en Configuración.

## Licencias

- Texturas: Poly Haven, **CC0** — detalle en `LICENCIAS-ASSETS.md`.
- Personajes v0.4: Microsoft Rocketbox, **MIT** (Copyright (c) 2020
  Microsoft) — detalle en `LICENCIAS-ASSETS.md`.
- Coches v0.4: "Generic passenger car pack" by Comrade1280, **CC BY 4.0**,
  con marcas inventadas de VICE STATE — atribución y cambios en
  `LICENCIAS-ASSETS.md`.
- Motor: Three.js r170 + GLTFLoader/SkeletonUtils + meshopt decoder, **MIT**.
- El resto (ciudades, historia, audio, moto) se genera por código y es
  original de SoyHckrcitoo. Sin marcas reales ni modelos de GTA.
- Sketchfab se revisó pero su descarga exige cuenta (no se creó ninguna);
  Mixamo/Xbot se descartaron porque su licencia no permite redistribuir los
  modelos, y Quaternius porque su licencia actual prohíbe redistribuir los
  archivos en un repo público.

## Compilar

Requisitos: Node.js.

```
node build.mjs          # genera VICE-STATE-JUGAR.html offline
cd electron
npm install
npm run build:win       # genera dist/VICE-STATE.exe portable
```

Verificación headless (Electron + Xvfb): `test-v05.cjs` (diálogo por arquetipo, banda que dispara, valiente que pega, puñetazo, policía, robo de coche con huida y con resistencia, interiores entrando/saliendo caminando de 7 tipos, NPC interior, Tab/guardado/FSR/Patata), `test-v04.cjs` (personajes y coches modelo, doble protagonista, misiones, FSR/Patata, capturas e historia completa), `test-v03.cjs` (doble protagonista, animaciones, misiones alternas, peatones, guardado de ambos, FSR/Patata, capturas e historia completa) y `test-v02.cjs` (carga, caminar,
conducir, misión 1, policía, lluvia, interior, mapa, taller, guardado,
calidades, FSR, Barcelona/GPS e historia completa) y `shots-v02.cjs` para
capturas. En la VM de desarrollo el render es SwiftShader por CPU (1–2 FPS):
eso **no** representa una GPU real.

## Límites honestos

Esto **no es GTA VI ni un AAA fotorrealista**: es lo más cerca que un
navegador, assets gratuitos con licencia libre y código procedural pueden
llegar. Las personas y los coches ya tienen proporciones y texturas
realistas (nivel PS3/PS4 indie, no AAA moderno), las ciudades lejanas son
distritos compactos (no réplicas calle a calle), el campo entre ciudades es
sencillo y solo hay un interior. Falta: armas/combate, nadar, barcos/aviones
pilotables, más interiores y misiones, voces. El cambio de personaje es
instantáneo en estado (la cámara hace la transición); el no activo espera
en su zona, no hace vida propia compleja. La base —España recorrible,
conducción, policía, historia, guardado, FSR/Patata— está para crecer.
