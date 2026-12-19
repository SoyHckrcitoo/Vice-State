# Licencias de assets — VICE STATE

Texturas PBR descargadas de **Poly Haven** (https://polyhaven.com) vía su API pública
(`https://api.polyhaven.com/assets?t=textures` y `https://api.polyhaven.com/files/<slug>`),
sin cuenta y sin coste. Todas las texturas de Poly Haven son **CC0** (dominio público):
se pueden usar, copiar y redistribuir, también comercialmente, sin atribución obligatoria.
Licencia: https://polyhaven.com/license — CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/

Descargadas en 1K JPG (difuso + normal OpenGL `nor_gl` + roughness donde existía),
guardadas en `assets-raw/` y embebidas comprimidas (difuso máx. 1024, normal/rough máx. 512,
JPEG calidad 80) en `src/textures.js` como data URIs base64 para funcionar offline en un solo archivo.

| Clave en `TEX` | Slug | Nombre | Fuente | Licencia | Página | Mapas |
|---|---|---|---|---|---|---|
| `asphalt` | `clean_asphalt` | Clean Asphalt (autor: Dimitrios Savva) | Poly Haven | CC0 | https://polyhaven.com/a/clean_asphalt | map, normal, rough |
| `sidewalk` | `concrete_pavement` | Concrete Pavement (autor: Charlotte Baglioni) | Poly Haven | CC0 | https://polyhaven.com/a/concrete_pavement | map, normal, rough |
| `brick` | `brick_wall_001` | Brick Wall 001 (autor: Rob Tuytel, Dimitrios Savva) | Poly Haven | CC0 | https://polyhaven.com/a/brick_wall_001 | map, normal, rough |
| `concrete` | `concrete_wall_005` | Concrete Wall 005 (autor: Dario Barresi, Dimitrios Savva) | Poly Haven | CC0 | https://polyhaven.com/a/concrete_wall_005 | map, normal, rough |
| `stucco` | `white_stucco_02` | White Stucco 02 (autor: Dimitrios Savva) | Poly Haven | CC0 | https://polyhaven.com/a/white_stucco_02 | map, normal, rough |
| `sand` | `coast_sand_01` | Coast Sand 01 (autor: Rob Tuytel) | Poly Haven | CC0 | https://polyhaven.com/a/coast_sand_01 | map, normal, rough |
| `roof` | `clay_roof_tiles` | Clay Roof Tiles (autor: Amal Kumar) | Poly Haven | CC0 | https://polyhaven.com/a/clay_roof_tiles | map, normal, rough |
| `metal` | `metal_plate` | Metal Plate (autor: Rob Tuytel) | Poly Haven | CC0 | https://polyhaven.com/a/metal_plate | map, normal, rough |
| `grass` | `leafy_grass` | Leafy Grass (autor: Charlotte Baglioni) | Poly Haven | CC0 | https://polyhaven.com/a/leafy_grass | map, normal, rough |

## Archivos originales descargados (1K)

### `asphalt` — Clean Asphalt (`clean_asphalt`)
- map: `asphalt_map.jpg` — 1024×1024, 697630 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/clean_asphalt_diff_1k.jpg
- normal: `asphalt_normal.jpg` — 1024×1024, 776360 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/clean_asphalt_nor_gl_1k.jpg
- rough: `asphalt_rough.jpg` — 1024×1024, 641634 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/clean_asphalt_rough_1k.jpg

### `sidewalk` — Concrete Pavement (`concrete_pavement`)
- map: `sidewalk_map.jpg` — 1024×1024, 926197 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_diff_1k.jpg
- normal: `sidewalk_normal.jpg` — 1024×1024, 1184345 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_nor_gl_1k.jpg
- rough: `sidewalk_rough.jpg` — 1024×1024, 475799 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_rough_1k.jpg

### `brick` — Brick Wall 001 (`brick_wall_001`)
- map: `brick_map.jpg` — 1024×1024, 574381 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_diffuse_1k.jpg
- normal: `brick_normal.jpg` — 1024×1024, 295279 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_nor_gl_1k.jpg
- rough: `brick_rough.jpg` — 1024×1024, 211093 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_rough_1k.jpg

### `concrete` — Concrete Wall 005 (`concrete_wall_005`)
- map: `concrete_map.jpg` — 1024×1024, 508624 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_005/concrete_wall_005_diff_1k.jpg
- normal: `concrete_normal.jpg` — 1024×1024, 758971 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_005/concrete_wall_005_nor_gl_1k.jpg
- rough: `concrete_rough.jpg` — 1024×1024, 209767 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_005/concrete_wall_005_rough_1k.jpg

### `stucco` — White Stucco 02 (`white_stucco_02`)
- map: `stucco_map.jpg` — 1024×1024, 704132 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_stucco_02/white_stucco_02_diff_1k.jpg
- normal: `stucco_normal.jpg` — 1024×1024, 1223733 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_stucco_02/white_stucco_02_nor_gl_1k.jpg
- rough: `stucco_rough.jpg` — 1024×1024, 453400 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_stucco_02/white_stucco_02_rough_1k.jpg

### `sand` — Coast Sand 01 (`coast_sand_01`)
- map: `sand_map.jpg` — 1024×1024, 960614 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_01/coast_sand_01_diff_1k.jpg
- normal: `sand_normal.jpg` — 1024×1024, 1146826 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_01/coast_sand_01_nor_gl_1k.jpg
- rough: `sand_rough.jpg` — 1024×1024, 383892 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_01/coast_sand_01_rough_1k.jpg

### `roof` — Clay Roof Tiles (`clay_roof_tiles`)
- map: `roof_map.jpg` — 1024×1024, 878367 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles/clay_roof_tiles_diff_1k.jpg
- normal: `roof_normal.jpg` — 1024×1024, 1101177 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles/clay_roof_tiles_nor_gl_1k.jpg
- rough: `roof_rough.jpg` — 1024×1024, 306665 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles/clay_roof_tiles_rough_1k.jpg

### `metal` — Metal Plate (`metal_plate`)
- map: `metal_map.jpg` — 1024×1024, 692234 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_diff_1k.jpg
- normal: `metal_normal.jpg` — 1024×1024, 770307 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_nor_gl_1k.jpg
- rough: `metal_rough.jpg` — 1024×1024, 775206 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_rough_1k.jpg

### `grass` — Leafy Grass (`leafy_grass`)
- map: `grass_map.jpg` — 1024×1024, 1195394 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg
- normal: `grass_normal.jpg` — 1024×1024, 1466049 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_nor_gl_1k.jpg
- rough: `grass_rough.jpg` — 1024×1024, 511385 bytes — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_rough_1k.jpg

## v0.4 — Personajes Microsoft Rocketbox (MIT)

Personas realistas de **Microsoft Rocketbox** (https://github.com/microsoft/Microsoft-Rocketbox),
licencia **MIT**, Copyright (c) 2020 Microsoft. MIT permite uso comercial,
modificación y redistribución en repo público conservando el aviso de
copyright y la licencia (texto íntegro en
`characters-raw/v04-candidates/LICENSE-Microsoft-Rocketbox-MIT.md`).
Conversión GLB de https://github.com/ch-bas/rocketbox-threejs (release
v0.1.5, pipeline MIT). Procesados en `characters-raw/rocketbox-v04/`:
sin morph targets faciales, texturas JPEG, compresión meshopt.

| En el juego | Modelo Rocketbox | Uso |
|---|---|---|
| Marco Vidal | Male_Adult_04 (mid, 1024px) | protagonista |
| Lola Ferrer | Female_Party_01 (mid, 1024px) | protagonista |
| Peatones | Male_Adult_01/11, Construction_Male_02, Female_Adult_01/10, Business_Female_01 (low, 512px) | calle, con tinte de ropa |
| Policía | Police_Male_01 (low) | agente a pie |
| Seguridad / peatón | Security_Male_01 (low) | calle |
| Animaciones | rocketbox-anims-male/female: idle, walk, talk, phone_text | todos (correr y agacharse son procedurales) |

Decoder meshopt: **meshoptimizer** de Arseny Kapoulkine, licencia MIT
(`src/vendor/MeshoptDecoder.js`, aviso en
`src/vendor/LICENSE-meshoptimizer.md`).

Descartados para personajes: Sketchfab (descarga exige cuenta; no se creó
ninguna), Mixamo/Xbot/Michelle (no permiten redistribuir modelos),
Ready Player Me (CC BY-NC-SA y servicio cerrado), Quaternius (su licencia
actual QAL prohíbe redistribuir los archivos en un repo público).

## v0.4 — Coches genéricos Comrade1280 (CC BY 4.0)

**"Generic passenger car pack" by Comrade1280
(https://sketchfab.com/comrade1280) is licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/).**
Fuente: https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5
— diseños genéricos compuestos, sin similitud con coches reales ni logos.
Descargado del espejo público https://github.com/TUM-VT/Sumonity-PassengerCars
(la descarga en Sketchfab exige cuenta; no se creó ninguna), con su
`LICENSE.txt` de atribución CC BY en `assets-raw/v04-cars/comrade1280/`.

Cambios realizados (CC BY pide indicarlos): conversión FBX→GLB, texturas
de carrocería desaturadas para recolorear la pintura en el juego,
texturas reducidas a 1024/512 JPEG, compresión meshopt, escala/orientación
normalizadas, y **marcas y nombres inventados de VICE STATE** como
distintivos (Velmara Falco GT, Nortea Meseta 300/Alba/Familiar, Korda
Brisa 4x4/Campo, Perea CargaMax, Solmoto Mareta 125). Patrulla y taxi son
liveries propias sobre el familiar/berlina. El offroad del pack se descartó
por silueta reconocible tipo Jeep.

| Modelo del pack | En el juego |
|---|---|
| coupe | Velmara Falco GT (deportivo) |
| sedan | Nortea Meseta 300 (berlina) y Meseta Taxi |
| hatchback | Nortea Alba (compacto) |
| wagon | Nortea Meseta Familiar y Meseta Patrulla |
| suv | Korda Brisa 4x4 |
| pickup | Korda Campo |
| multivan | Perea CargaMax (furgoneta) |

La moto (Solmoto Mareta 125) sigue siendo procedural original.
