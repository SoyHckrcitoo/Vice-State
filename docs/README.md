# Web de descarga de VICE STATE

Página estática lista para GitHub Pages: `index.html` + `assets/` (capturas reales
del juego optimizadas a WebP y favicon). Sin dependencias ni fuentes externas.

## Publicar en GitHub Pages

Sube esta carpeta al repo (por ejemplo a `docs/` o a la raíz de un repo
`vice-state-web`) y activa Pages sobre esa carpeta/rama. No hay que compilar nada.

## Cuando exista la release: qué actualizar

Todos los enlaces viven en **un solo sitio**: el bloque `ENLACES` al principio
del `<script>` final de `index.html` (está comentado como
«ENLACES DE DESCARGA — EDITA SOLO ESTE BLOQUE»).

Ahora mismo apuntan a la release prevista:

- `exe`  → `https://github.com/SoyHckrcitoo/Vice-State/releases/download/v0.2/VICE-STATE.exe`
- `html` → `https://github.com/SoyHckrcitoo/Vice-State/releases/download/v0.2/VICE-STATE-JUGAR.html`
- `repo` → `https://github.com/SoyHckrcitoo/Vice-State`

Si la versión final no es `v0.2`, si los archivos se llaman distinto o si el
repo cambia de nombre, edita esas tres líneas y todos los botones (portada,
sección de descarga, licencias y pie) se actualizan solos. No hay ninguna otra
URL de descarga escrita en la página.

Ojo: hasta que la release `v0.2` exista en GitHub, los botones de descarga
darán 404. Publica primero la release y luego la web, o actualiza `ENLACES`
a la URL que sí exista.
