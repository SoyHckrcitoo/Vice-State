# VICE STATE v0.2 — España entera en miniatura

Mundo abierto original de **SoyHckrcitoo**. Eres **Marco Vidal**, mensajero con
demasiados encargos: **Lola Ferrer** te manda de Madrid a Valencia, **Rocco**
te complica la vida y la policía pone las estrellas. Todo el contenido
—ciudades, historia, personajes y vehículos— es original, inspirado solo en la
*sensación* de los grandes mundos abiertos. No usa assets, logos, mapa ni
modelos de GTA.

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
- **Mac:** `VICE-STATE-Mac-arm64.zip` si tu Mac es Apple Silicon (M1/M2/M3/M4)
  o `VICE-STATE-Mac-x64.zip` si es Intel. Descomprime y arrastra
  «VICE STATE» a Aplicaciones. No está firmada ni notarizada: la primera vez
  haz **clic derecho → Abrir**; si macOS la bloquea, ve a Ajustes del Sistema
  → Privacidad y seguridad → «Abrir de todas formas».
- **Linux:** `VICE-STATE-Linux.AppImage`, doble clic y a jugar (si tu sistema
  lo pide, dale permiso de ejecución). O `VICE-STATE-Linux.tar.gz`:
  descomprime y ejecuta `vice-state` dentro de la carpeta.
- **Navegador / cualquier sistema:** `VICE-STATE-JUGAR.html`, un solo archivo
  **offline** (~7 MB). No necesita internet.

Autoguardado + guardado en pausa. «Continuar» restaura dinero, salud,
armadura, misión, posición, coche y configuración.

## Controles

| Tecla | Acción |
|---|---|
| W A S D | Moverte / conducir |
| Ratón | Cámara (clic para capturarlo) · rueda: zoom |
| Flechas / Q | Girar la cámara sin ratón |
| Shift | Correr a pie |
| Espacio | Saltar · freno de mano en coche |
| F | Entrar / salir de un coche (la puerta se abre) |
| E | Interactuar (La Brasa, taller, gasolinera) |
| C | Cámara: tercera persona / capó / cinematográfica |
| R | Radio del coche (3 emisoras originales + apagado) |
| M | Mapa completo de España |
| P / Esc | Pausa |
| F3 | Mostrar FPS |
| F11 | Pantalla completa (app de escritorio) |

## Qué hay en v0.2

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
- Personajes: Kenney Animated Characters + skins Survivors/Retro, **CC0** —
  detalle en `characters-raw/LICENCIAS-PERSONAJES.md`.
- Motor: Three.js r170 + GLTFLoader/SkeletonUtils, **MIT**.
- El resto (ciudades, coches, historia, audio) se genera por código y es
  original de SoyHckrcitoo. Sin marcas reales ni modelos de GTA.
- Quaternius se probó pero su descarga estaba bloqueada por cuota de Drive;
  Mixamo/Xbot se descartaron porque su licencia no permite redistribuir los
  modelos. Por eso los personajes son Kenney CC0.

## Compilar

Requisitos: Node.js.

```
node build.mjs          # genera VICE-STATE-JUGAR.html offline
cd electron
npm install
npm run build:win       # dist/VICE-STATE.exe portable (Windows)
npm run build:linux     # dist/VICE-STATE-Linux.AppImage + .tar.gz
npm run build:mac       # dist/VICE-STATE-Mac-x64.zip + Mac-arm64.zip (sin firmar)
```

Verificación headless (Electron + Xvfb): `test-v02.cjs` (carga, caminar,
conducir, misión 1, policía, lluvia, interior, mapa, taller, guardado,
calidades, FSR, Barcelona/GPS e historia completa) y `shots-v02.cjs` para
capturas. En la VM de desarrollo el render es SwiftShader por CPU (1–2 FPS):
eso **no** representa una GPU real.

## Límites honestos

Esto **no es GTA VI ni un AAA fotorrealista**: es lo más cerca que un
navegador, assets gratuitos CC0 y código procedural pueden llegar. Los
personajes son estilizados tipo Fortnite suave, las ciudades lejanas son
distritos compactos (no réplicas calle a calle), el campo entre ciudades es
sencillo y solo hay un interior. Falta: armas/combate, nadar, barcos/aviones
pilotables, más interiores y misiones, voces. La base —España recorrible,
conducción, policía, historia, guardado, FSR/Patata— está para crecer.
