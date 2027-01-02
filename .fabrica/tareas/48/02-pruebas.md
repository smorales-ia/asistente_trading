# Pruebas en rojo · tarea 48

## Criterio → test
Todos en `scripts/producto/prereg-viernes.check.mjs` (node --test; es la prueba de producto que pide la spec §4).

| Cn | Caso | Falla con (≤ 3 líneas) |
|---|---|---|
| C1 | «C1 · clases de bloqueaViernes» | `ERR_MODULE_NOT_FOUND` de `prereg-viernes.mjs` (la spec lo crea) |
| C2 | «C2 · falta una clase en la viñeta» | `ERR_MODULE_NOT_FOUND` |
| C2 | «C2 · …: la palabra cuenta solo entera y antes de la línea en blanco» (§3 y S1) | `ERR_MODULE_NOT_FOUND` |
| C3 | «C3 · la viñeta se lee entera» | `ERR_MODULE_NOT_FOUND` |
| C4 | «C4 · sin la viñeta» | `ERR_MODULE_NOT_FOUND` |
| C5 | «C5 · clase sin palabra conocida» | `ERR_MODULE_NOT_FOUND` |
| C6 | «C6 · archivos que faltan o sin clases» | `ERR_MODULE_NOT_FOUND` |
| C7 | «C7 · la CLI avisa y sale 0» | `AssertionError`: código distinto de 0 (`Cannot find module …prereg-viernes.mjs`) |
| C8 | «C8 · repo real» | `AssertionError`: código distinto de 0 (mismo motivo) |
| C8 | «C8 · repo real: sin --raiz …» (raíz por la ubicación del script y línea `ok`, con datos inventados) | `ENOENT` al copiar el script que no existe |
| C10 | «C10 · el chequeo solo lee» | `ENOENT` al leer el script |

## Comando corrido
`node --test scripts/producto/prereg-viernes.check.mjs` → 0 pasados · 11 fallidos (todos porque falta el módulo).

Control: en una copia en el scratchpad, con una implementación desechable, el mismo archivo da 11 pasados · 0 fallidos.
Los datos inventados y las aserciones están bien armados.

`pnpm typecheck`: falla en `apps/dashboard/instrumentation.ts(5,25)` (`Cannot find module '@sentry/nextjs'`). No es un
archivo de esta tarea; el `.mjs` nuevo no entra al typecheck. Probable `node_modules` sin actualizar en este contenedor
(no se verificó).

No se corrió vitest: el cambio no tiene tests `.test.ts`.

## Criterios sin test
- C9 · `node scripts/producto/test-hooks.mjs --lista` (ya lista `  corre · scripts/producto/prereg-viernes.check.mjs`) y
  `node --test scripts/producto/prereg-viernes.check.mjs` con código 0 · un test no puede afirmar su propio código de salida.
- C8 (parte) · `node scripts/producto/prereg-viernes.mjs` → `prereg-viernes: ok · 3 clases (indice, oro, plata)` · sobre el
  repo real la spec manda afirmar solo el código 0.

## Para el constructor
- El script debe ser autónomo (sin imports relativos): un caso lo copia solo a una carpeta temporal y lo corre ahí.
- C10 mide el archivo entero: los comentarios no nombran las funciones de escritura, y el script lee con `readFile…`.

## Nota sobre el `*.check.mjs`
Es una prueba del producto (`scripts/producto/`), no de la fábrica ni de hooks: el candado la permite y hay precedente
(#132, `gate-paso.check.mjs`, `tv-sim.check.mjs`). Sin llave de tanda.

## Candado (el constructor no puede editarlos)
- scripts/producto/prereg-viernes.check.mjs
