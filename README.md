# LUDUS

[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-blue)](https://memoriainfinita.github.io/ludus/)
[![Licencia](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

Archivo personal de juegos retro, en una línea temporal por año de lanzamiento. Cada juego tiene portada, vídeo y, si existe, enlace para jugarlo en Internet Archive.

**[Abrir LUDUS](https://memoriainfinita.github.io/ludus/)**

![La línea temporal de LUDUS con la ficha de un juego abierta](docs/ludus-demo.png)

## Uso

- Busca por nombre, filtra por plataforma o deja solo los que se pueden jugar
- «Jugar aquí» abre el juego en la propia página, con el emulador de Internet Archive
- Hay 11 temas, casi todos sacados de las máquinas y programas de la época
- Todo se maneja con el teclado: `?` muestra las teclas

## Editar la colección

La web publicada es de solo lectura. Para añadir o cambiar juegos hace falta el servidor local, con Node y sin dependencias:

```bash
node server.mjs   # http://127.0.0.1:8286
```

Los juegos están en `games.js` y las portadas en `img/`. El servidor guarda una copia en `.backups/` antes de cada cambio.

## Pruebas

```bash
node --test "test/*.test.mjs"
```

Las de la página necesitan Playwright: su ruta va en la variable `PLAYWRIGHT`. Sin él, se saltan.

## Licencia

El código, [GPL-3.0](LICENSE). Las fuentes tienen cada una la suya: [fonts/CREDITS.md](fonts/CREDITS.md).

Las portadas son de sus autores y editores, y no están cubiertas por esa licencia. Proceden de [libretro-thumbnails](https://github.com/libretro-thumbnails) y de Wikipedia.

## Credits

Developed by [@memoriainfinita](https://github.com/memoriainfinita) with the assistance of Claude (Anthropic).
