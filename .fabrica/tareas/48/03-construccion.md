# Construcción · tarea 48 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| scripts/producto/prereg-viernes.mjs | A | `clasesViernes(textoVetos)` (literales comparados con `clase ===` dentro del cuerpo de `function bloqueaViernes`, por conteo de paréntesis y llaves, en orden y sin repetir), `revisar({ raiz })` (avisos; vacía si calza) y la CLI `[--raiz <carpeta>]` que imprime un aviso por línea o `prereg-viernes: ok · <n> clases (…)` y sale siempre 0 (un error inesperado también sale como `AVISO` y código 0). Autónomo: solo `node:fs`, `node:path`, `node:url`; raíz por `fileURLToPath(import.meta.url)`. Solo lee (`existsSync` + `readFileSync`). |

No se tocó `packages/**`, `package.json`, `factory.config.json`, `scripts/producto/test-hooks.mjs` ni `gate-paso.mjs` (§3 NO).
El chequeo entra al gate por `test:hooks`, que ya corre todo `scripts/producto/*.check.mjs`.

## Criterios → test que lo cubre
Todos verdes con `node --test scripts/producto/prereg-viernes.check.mjs` → `# pass 11 · # fail 0`.
- C1 → «C1 · clases de bloqueaViernes» (el `vetos.ts` real da `['indice', 'oro', 'plata']`; `cripto` de otra función no cuenta; sin `bloqueaViernes` → `[]`)
- C2 → «C2 · falta una clase en la viñeta» y «C2 · …: la palabra cuenta solo entera y antes de la línea en blanco» (palabra entera con `(?<![\p{L}\p{N}_])…(?![\p{L}\p{N}_])`, sin distinguir mayúsculas, texto normalizado a NFC; la viñeta termina en la siguiente `- **` o en la primera línea en blanco)
- C3 → «C3 · la viñeta se lee entera»
- C4 → «C4 · sin la viñeta» (un solo aviso con `Fin de semana (RN-12, RN-37)`; no se suman avisos por clase)
- C5 → «C5 · clase sin palabra conocida» (`forex` sin palabra en la tabla `PALABRAS`)
- C6 → «C6 · archivos que faltan o sin clases» (cada archivo que falta da su aviso con la ruta relativa)
- C7 → «C7 · la CLI avisa y sale 0»
- C8 → «C8 · repo real» y «C8 · repo real: sin --raiz …»; además `node scripts/producto/prereg-viernes.mjs` → `prereg-viernes: ok · 3 clases (indice, oro, plata)`, código 0
- C9 → `node scripts/producto/test-hooks.mjs --lista` → `  corre · scripts/producto/prereg-viernes.check.mjs`; `node --test …prereg-viernes.check.mjs` → 11 pasados, 0 fallidos
- C10 → `grep -cE "writeFile|appendFile|rmSync|unlink|renameSync" scripts/producto/prereg-viernes.mjs` → `0` (corrido sobre el archivo terminado, RO-05)

Otros chequeos corridos: `pnpm typecheck` verde (tras `pnpm install --frozen-lockfile`, FA-138; el rojo de `@sentry/nextjs` que vio el probador era `node_modules` viejo) · `pnpm portabilidad:check` código 0 · `pnpm brain:check` código 0 (solo avisos de tamaño de `.claude/agents/*`, que ya estaban) · `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/48/01-spec.md` → `SIN PLANTILLAS`, código 0 · `alcance.mjs ver 48` → carril sin-ui, revisores seguridad y código.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno. Detalles que la spec deja abiertos y resolví así: la comparación de palabras no distingue mayúsculas (una
  «Índices» al inicio de frase cuenta); también se reconoce `'x' === clase` además de `clase === 'x'`; si faltan los dos
  archivos salen dos avisos, uno por ruta.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
