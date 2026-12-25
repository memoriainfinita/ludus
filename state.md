---
created: 2026-09-27
last_updated: 2026-12-25
---

# LUDUS — state

Qué es verdad ahora. Lo que ya pasó vive en `state-history.md`.

## Project

Archivo personal de juegos retro recordados, para no olvidarlos. Línea temporal por año de lanzamiento, búsqueda, portada, vídeo y enlace para jugarlos en Internet Archive.

## Status

**Fase:** publicado, en `memoriainfinita/ludus` y `https://memoriainfinita.github.io/ludus/` (solo lectura; Pages sirve la raíz de `main`).

**Datos (`games.js`)**
- 88 juegos, 70 jugables, 88 con vídeo y portada. Campos: id, name, aka, platform, year, dev, note, archive_id, video, images
- Por plataforma (total / jugables): PC / DOS 33/30, Amstrad CPC 12/11, Super Nintendo 30/20, Game Gear 11/7, Mega Drive 2/2
- Sin versión jugable en archive.org: Bomb Jack (PC), Dune (Cryo; solo demo), California Games (PC), Carmen Sandiego (CPC); SNES: Super Tennis, Super Ghouls 'n Ghosts, Super Scope 6, The Addams Family, Sensible Soccer, Krusty's Fun House, Joe & Mac, y solo prototipos de Jurassic Park, Killer Instinct, Super Star Wars; Game Gear: Bonanza Bros., Ninja Gaiden, Streets of Rage 1 y 2
- Enlaces a otra versión, con nota en la ficha: Super Pang → recreativa `arcade_spang`; Alex Kidd in Miracle World → port no oficial taiwanés de Game Gear. Vídeo de Bonanza Bros. = versión Master System
- SNES jugable en archive.org son ROMs subidas por usuarios: pueden desaparecer
- Portadas: `img/<id>-cover.*` (52 juegos) o miniatura de archive.org (resto). La de Monkey Island 2 (g24) es una pantalla de carga
- g1–g17 vienen de la demo de claude.ai, archivada en `demo/`

**Página (`index.html`)**
- Línea temporal por año con décadas (a la derecha de la línea) y contador; vista Lista o Miniaturas (`#v=grid`); ficha con portada, "Jugar aquí" (iframe `archive.org/embed`), "Abrir en archive.org", "Ver vídeo"
- Barra fija (104 px): buscador como prompt `C:\LUDUS>`, Lista/Mini, Azar, tema, ayuda, "+ Añadir" o "solo lectura". Filtros en fila deslizable: plataformas (nombre corto), Jugables (`#j=1`), saltos por década. Línea de resultado con "limpiar" cuando hay filtro. Menú `⋯` en móvil (<640 px)
- Estado en el hash: `g`, `q`, `p`, `v`, `j`, `th`
- 11 temas: CGA (defecto), Monocromo verde, Monocromo ámbar, CRT, Amstrad CPC, Windows 3.1, Super Nintendo, Game Boy, Norton Commander, Moderno claro, Moderno oscuro. Tokens CSS en `[data-theme]` (+ `data-modern` para los dos Moderno). Tema en `localStorage` (`ludus.theme`) y `#th=`. Alias: `plana` → `claro`, `plasma` → `cpc`
- Fuentes locales en `fonts/` (créditos en `fonts/CREDITS.md` y en la ayuda): IBM CGA/VGA/MDA (int10h), CPC464, W95FA, Early GameBoy, Press Start 2P, VT323. Tamaños en px múltiplos de la rejilla de cada fuente
- Editar: con cambios sin guardar, salir (Esc, otro juego, azar) pide repetirlo; cerrar la pestaña también avisa. El juego que se edita o se juega no lo oculta ningún filtro, y la partida sigue al buscar, filtrar o cambiar de vista (`moveBefore`, Firefox 144 o posterior). El año es de cuatro cifras o vacío
- Teclado: flechas / `j` `k`, Enter, Esc, `p` jugar, `v` vídeo, `e` editar, `/` buscar, `g` vista, `u` jugables, `x` limpiar, `r` azar, `t` tema, `0`–`9` plataformas, `?` ayuda. Norton Commander añade barra de teclas clicable
- Sin servidor (`file://`): solo lectura

**Servidor (`server.mjs`)**
- Node sin dependencias en `http://127.0.0.1:8286`. Escribe por juego (relee, aplica, reescribe) con copia previa en `.backups/games-<fecha>.js`. API: `POST /api/games`, `PUT|DELETE /api/games/:id`, `POST|DELETE /api/img?game=`. Imágenes quitadas, y las de un juego borrado → `.backups/img/`. Hasta 20 MB; `.jfif` se guarda como `.jpg`
- `PUT` admite `base` (el juego como estaba al empezar a editar): si ha cambiado desde entonces responde 409 con el actual y no escribe. La página lo manda siempre; al guardar toma lo que cambió fuera y pregunta solo si es el mismo campo
- La página recoge cambios externos (p. ej. de Claude) al volver a la pestaña
- Arranque: ACTA [10] "LUDUS" (ruta fija a `1_in-progress\LUDUS`; actualizar si el proyecto se mueve)

**Repositorio**
- Git en `1_in-progress\LUDUS`, rama `main`, repo público. Lo que se edite en local no llega a la web hasta hacer commit y push. `.gitignore` excluye `.backups/`, `*.tmp`, `demo/*.d.ts` y `demo/files.zip`
- `.backups/` sigue en disco como red de seguridad del servidor, fuera del repo

**Verificación**
- `node --test "test/*.test.mjs"`: 9 pruebas del servidor y 13 de la página en Firefox, sobre una copia temporal con juegos inventados. Las de la página usan el Playwright de nona (o `$PLAYWRIGHT`) y se saltan si no está
- 2026-12-23: los 88 vídeos y los 70 items de archive.org siguen en línea; Digger, jugado en Firefox, sigue en marcha al buscar y cambiar de vista
- mykl en Firefox: Jugar aquí (DOS y SNES), añadir juego y arrastrar captura, tema CRT
- Chrome headless + CDP: edición y API del servidor, teclado, cabecera y filtros, temas y fuentes. Sin errores JS

## Patterns

- [data] Datos en `games.js` (`window.GAMES = [...]`), no en JSON: `fetch()` de un archivo local falla con `file://`. Confirmed 2026-09.
- [data] `games.js` es la única fuente. Solo la escribe `server.mjs` (o Claude a través de su API), siempre con copia previa en `.backups/`. Confirmed 2026-09.
- [data] Buscar en archive.org por plataforma: PC `identifier:msdos_*`, Amstrad `emulator:cpc*`, Mega Drive `emulator:(megadriv OR genesis)`, Game Gear `emulator:gamegear` o `identifier:gg_*`, SNES `emulator:snes*`. Comprobar `emulator` y ROM en `/metadata/<id>` (en Game Gear la ROM es `.bin`). Confirmed 2026-09.
- [data] Los metadatos de archive.org pueden estar mal (`creator` de Last Crusade dice Tiertex y es la aventura de Lucasfilm): comprobar con la descripción del item. Confirmed 2026-09.
- [img] Añadir imágenes siempre por `POST /api/img` del servidor, no copiando a `img/` a mano. Confirmed 2026-09.
- [img] Carátula de la versión exacta: libretro-thumbnails (`raw.githubusercontent.com/libretro-thumbnails/<Sistema>/master/Named_Boxarts/<nombre No-Intro>.png`; repos `Nintendo_-_Super_Nintendo_Entertainment_System`, `Amstrad_-_CPC`, `Sega_-_Game_Gear`, `Sega_-_Mega_Drive_-_Genesis`). Preferir `(Europe)`. Listar con `gh api repos/libretro-thumbnails/<repo>/git/trees/HEAD?recursive=1`. Confirmed 2026-09.
- [img] Wikipedia como segunda fuente: primera imagen `upload.wikimedia.org/wikipedia/en/` (no thumb) del HTML del artículo. Limita peticiones (429): pausas de 12–20 s. Confirmed 2026-09.
- [img] Miniaturas inútiles de archive.org (icono genérico de 3777 B o pantalla vacía): detectar por hash repetido o tamaño < 6 KB y poner carátula propia. Confirmed 2026-09.
- [video] YouTube: `<nombre> <plataforma> gameplay`, parseando `ytInitialData`. Revisar títulos con regex de exclusión (secuelas, remakes, otras máquinas). Canales fiables: World-of-Longplays, NintendoComplete, Amstrad Maniaque, The Video Game Museum, Squakenet. Confirmed 2026-09.
- [play] `archive.org/embed/<archive_id>` admite iframe; `archive.org/services/img/<archive_id>` da la portada del item. Confirmed 2026-09.
- [font] Fuentes bitmap solo nítidas en múltiplos de su rejilla (VGA/CGA/CPC/GameBoy 16 px, MDA 14 px). Fuentes anchas o sin glifos completos (CPC464, Early GameBoy) solo en títulos y nombres. Comprobar cobertura de caracteres españoles con fontTools. Confirmed 2026-09.
- [test] Probar el servidor contra una copia en scratchpad (`PORT=8287`), nunca contra el `games.js` real. Confirmed 2026-09.
- [test] Flujos con clics y medidas: Chrome headless + CDP desde Node (WebSocket nativo de Node 24), con espera para imágenes `lazy`. Capturas rápidas: `firefox -headless -no-remote -profile <tmp> --screenshot <png> <url>` (dispara antes de imágenes lazy y del ping). Confirmed 2026-09.

## Preferences

- HTML simple, sin build. Servidor mínimo propio (Node sin dependencias) para escribir en disco
- Nada de editar `games.js` a mano: altas y ediciones desde la página o por Claude vía API
- Línea temporal por año de lanzamiento, no por año en que se jugó
- Temas ligados a las máquinas y programas de la colección
- Todo navegable con teclado
- Vídeos: gameplay o longplay de la versión jugada
- Sin estado confirmado / por confirmar
- Las carátulas se publican con el repo, decidido por mykl el 2026-12-25; el README avisa de que no las cubre la licencia

## TODO

- [ ] Búsqueda en archive.org dentro del formulario (aplazada a petición de mykl)
