# Licencias de personajes — VICE STATE

Descargados el 2026-12-19, sin cuenta y sin coste. Total entregado: ~6,4 MB.

## Entregado: Kenney (CC0)

Licencia de todos los packs de Kenney usados: **Creative Commons Zero (CC0 1.0)**,
http://creativecommons.org/publicdomain/zero/1.0/ — uso personal, educativo y
comercial, redistribución permitida, **sin atribución obligatoria** (Kenney pide
como cortesía, no como requisito, acreditar «Kenney» o www.kenney.nl).
El `License.txt` original de cada pack va copiado en su carpeta.

Descarga directa sin cuenta desde kenney.nl (botón Download → «Continue without
donating» → enlace firmado temporal de `kenney.nl/download-link/<id>`).
Nota: kenney.nl devuelve 403 sin User-Agent de navegador; con UA normal va bien.

### 1. `kenney-mini/` — Mini Characters (2.0)
- Fuente: https://kenney.nl/assets/mini-characters-1 (40 assets, CC0)
- 16 personajes humanos en GLB, cada uno con esqueleto (7 huesos: root, leg-left,
  leg-right, torso, arm-left, arm-right, head) y **32 clips embebidos**:
  `static, idle (1,33 s), walk (0,67 s), sprint (0,50 s), jump, fall, crouch, sit,
  drive, die, pick-up, emote-yes, emote-no, holding-right/left/both,
  holding-*-shoot, attack-melee-right/left, attack-kick-right/left,
  interact-right/left, wheelchair-* (7)`.
- Archivos: `character-male-a..g.glb` (7), `character-female-a..f.glb` (6),
  `character-soldier.glb` (uniforme azul tipo policía), `character-worker.glb`,
  `character-raider.glb`. 236–282 KB cada uno, ~690–950 tris, 2 meshes
  (body-mesh + head-mesh), material `colormap`.
- **Textura externa obligatoria**: cada GLB referencia `Textures/colormap.png`
  (relativa al GLB). Está copiada en `kenney-mini/Textures/colormap.png` (10,9 KB);
  si se embebe el GLB en un solo HTML hay que incrustar también esa textura o
  reescribir la URI a data URI.
- Altura del modelo: 0,66–0,82 unidades → escalar ×2,1–2,6 para ~1,7 m
  (normalizar por bounding box en código, varía por personaje).
- Estilo: muy chibi/cabezón, colores planos. Ideal para peatones variados y
  policía (soldier) si el estilo encaja; no es realista.
- No incluidos del pack: alien, robot, zombie, knight (no humanos de calle).

### 2. `kenney-animated/` — Animated Characters Protagonists (1.2) + skins de Survivors/Retro
- Fuentes: https://kenney.nl/assets/animated-characters-1 (Protagonists, CC0),
  https://kenney.nl/assets/animated-characters-2 (Survivors, CC0, solo skins),
  https://kenney.nl/assets/animated-characters-3 (Retro, CC0, solo skins human-*)
- El pack trae 4 cuerpos GLB sin animaciones y 10 GLB de animación sueltos
  (cada uno con la malla medium + 1 clip). **Fusioné los 10 clips en cada cuerpo**
  con `_merge_kenney_animated.py` (remapeo de canales por nombre de hueso,
  descartado el clip «0.Targeting Pose»); validado importando en Blender 4.2.3
  (armature + 10 acciones). Los originales no se conservan; el script permite
  regenerar la fusión si se re-descarga el pack.
- Archivos: `character-medium-animated.glb` (496 KB, 1.604 tris, alto 3,76),
  `character-feminine-animated.glb` (504 KB, 1.772 tris, alto 3,08),
  `character-large-animated.glb` (504 KB, 1.772 tris, alto 3,08),
  `character-small-animated.glb` (494 KB, 1.552 tris, alto 3,58).
  Escalar ×~0,45–0,55 para ~1,7 m (normalizar por bbox; «small» no es el más bajo).
- Esqueleto humanoide completo: 45 huesos (Hips, Spine, Chest, Neck, Head,
  brazos con dedos, piernas con pies/dedos, controles IK).
- Clips en cada GLB: `Idle (1,07 s), Walk (1,07 s), Run (0,67 s), Jump (0,50 s),
  Crouch, Attack, Punch, Kick, Shoot (1,07 s), Death`.
- **Sin textura embebida**: el material se llama `skin` y no trae imagen; hay que
  asignarle una de `kenney-animated/skins/` como `material.map` en Three.js:
  `adventurer.png, criminal-masculine.png` (traje blanco, muy Vice),
  `cyborg-feminine.png, skater-feminine.png, skater-masculine.png,
  survivorFemaleA.png, survivorMaleB.png, human-feminine.png, human-masculine.png`
  (+ `zombieA/zombieC.png` por si acaso). Todas comparten el mismo UV.
- Estilo: estilizado tipo Fortnite chibi suave, proporciones más humanas que Mini.
  Mejor candidato para protagonista/peatones principales si se acepta estilizado.

## Probado y NO entregado

### Quaternius — licencia OK para el juego, descarga bloqueada hoy
- Packs ideales (estilizado, humanoide, glTF): Ultimate Modular Men/Women
  (https://quaternius.com/packs/ultimatemodularcharacters.html,
  …/ultimatemodularwomen.html), Ultimate Animated Character Pack
  (…/ultimatedanimatedcharacter.html, 52 modelos: Casual_Male/Female, Suit, Swat,
  Worker, Doctor…), Universal Base Characters + Universal Animation Library
  (120+ clips) vía itch.io.
- Licencia: las páginas de pack y de itch.io declaran **CC0** («Free to use in
  personal, educational and commercial projects. (CC0 License)»; itch: «Asset
  license: Creative Commons Zero v1.0 Universal»). OJO: la página
  https://quaternius.com/license.html ahora muestra la **Quaternius Asset License
  (QAL) v1.0**: uso libre personal/educativo/comercial sin crédito, pero prohibido
  redistribuir los assets como assets sueltos; distribuir el juego que los
  incorpora sí está permitido (§2), y los cambios no son retroactivos (§7).
  Para VICE STATE ambas licencias permiten usarlos dentro del juego.
- Descarga: los packs viejos enlazan a carpetas públicas de Google Drive
  (p. ej. Modular Men: drive.google.com/drive/folders/1USAAquX2JJWuA2m6zol0KUkFe3UkZ8zX,
  con subcarpetas Individual Characters/glTF: Casual_2, Casual_Hoodie, Suit, Swat,
  Worker, Beach, Punk…). El listado funciona sin cuenta, pero **toda descarga
  devuelve «Google Drive - Quota exceeded»** (cuota de la cuenta propietaria,
  probado en 4 archivos de 3 packs distintos el 2026-12-19). Reintentar otro día
  o descargar desde un navegador: la cuota suele resetearse en 24 h.
  Universal Base/UAL en itch.io son «name your own price» (0 €) pero su flujo de
  descarga exige un POST con CSRF que no pude completar desde esta sesión.

### glTF Sample Models (KhronosGroup/glTF-Sample-Models)
- `CesiumMan` / `RiggedSimple` / `RiggedFigure`: CC BY 4.0 (atribución viable),
  pero CesiumMan lleva la marca Cesium y solo 1 clip de andar; no compensa.
- `BrainStem`: EULA de Poser (Smith Micro), no redistribuible libremente. Rechazado.
- `Fox`: CC0/CC BY pero es un zorro. `Xbot`/`Michelle` no están en ese repo
  (son de los ejemplos de three.js, origen Mixamo: su licencia no permite
  redistribuir los modelos). Rechazados.

### Kenney Blocky Characters
- CC0 y con clips (idle/walk/sprint/sit/drive…), pero estilo bloque tipo
  Minecraft, sin skinning (animación por nodos) y escala 9 unidades. No entregado;
  disponible en https://kenney.nl/assets/blocky-characters si se quiere.

## Cómo cargarlos (Three.js, offline)
- GLTFLoader normal; `gltf.animations` trae los clips con los nombres exactos de
  arriba. AnimationMixer sobre `gltf.scene`.
- Mini: mantener `Textures/colormap.png` junto a los GLB o incrustarla.
- Animated: asignar textura de `skins/` al material `skin` (`tex.flipY=false`,
  `colorSpace = SRGBColorSpace`).
- Normalizar escala por bounding box a la altura objetivo (1,7–1,8 m) y comprobar
  si Walk/Run traen desplazamiento de raíz (Hips) que haya que anular en XZ para
  que el movimiento lo controle el código del juego.
- Para un solo HTML offline: embeber cada GLB como base64/data URI (Mini ~250 KB
  → ~340 KB en base64 por personaje; Animated fusionado ~500 KB → ~670 KB).
