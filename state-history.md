# LUDUS — history

Lo que salió de `state.md`. Se escribe solo si explica por qué las cosas son como son.

Más reciente arriba.

### 2026-09-27 — Plasma retirado, Plana renombrado; fuentes locales

**Qué cambió:** se retira el tema Plasma y se añaden Amstrad CPC, Windows 3.1, Super Nintendo, Game Boy y Norton Commander. "Plana" pasa a "Moderno claro" y se añade "Moderno oscuro". VT323 deja de cargarse de Google Fonts; todas las fuentes van en `fonts/`.
**Por qué:** mykl: Plasma "no encaja con el resto" y "plana no dice nada". Los temas pasan a evocar las máquinas y programas de la colección. Fuentes locales para funcionar sin conexión y en el homelab.

### 2026-09-27 — Servidor mínimo en lugar de localStorage + exportar

**Qué cambió:** se retiran `localStorage`, la barra "sin exportar" y el botón de exportar. `server.mjs` escribe `games.js` e `img/` directamente. Copia de la versión anterior en `.backups/index-2026-09-27-localstorage.html`.
**Por qué:** mykl quiere que Claude le ayude a encontrar información e imágenes. Con archivos en disco como única fuente, lo que Claude escribe en sesión y lo que se edita en la página es lo mismo; con `localStorage` quedaban dos copias que había que reconciliar a mano.

### 2026-09-27 — Edición desde la página con localStorage + exportar

**Qué cambió:** se retira el generador de línea para pegar en `games.js` y el pattern "sin IndexedDB como almacén". La página edita y guarda el trabajo pendiente en `localStorage`, y exporta un `games.js` nuevo.
**Por qué:** mykl: "no tiene sentido que tenga que editar el js a mano". Firefox no soporta File System Access, así que la página no puede escribir en disco; se eligió `localStorage` + exportar (opción A) frente a un servidor Node local (opción B).
