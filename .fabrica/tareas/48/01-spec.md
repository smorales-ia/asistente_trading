# Spec · tarea 48 · Aviso si el freno del viernes del motor y el pre-registro nombran activos distintos

Estado: LISTA

- **Interfaz:** transversal (gate del producto; `radar-core` y el pre-registro solo se leen) · **Tipo:** test · **Scope:** radar · **Issue:** #48

## 1. Objetivo
Un chequeo del producto que compara las clases que frena `bloqueaViernes` (motor, `packages/radar-core/src/motor/vetos.ts`)
con las que nombra la regla «Fin de semana (RN-12, RN-37)» del pre-registro (`packages/backtest/config/prereg.md`) y
avisa en el gate cuando el motor frena una clase que el pre-registro no nombra. Es para quien revisa un PR (Sergio y
los revisores): en #31 el motor sumó la plata y el pre-registro quedó atrás hasta el PR #38, hecho a mano. Es aviso,
no error: el gate sigue en verde.

## 2. Contexto (fuentes)
- Spec RF-07 (§3.3): en índices, oro y plata, ningún llenado el viernes. Spec RN-12 (§5.1) y RN-37 (§5.7): las mismas
  tres clases. Las tres fuentes coinciden; el mapa no trae ⚠ en RF-07, RN-12 ni RN-37.
- Lado motor: `packages/radar-core/src/motor/vetos.ts` línea 23 (`bloqueaViernes` compara `clase` con `'indice'`,
  `'oro'` y `'plata'`); valores posibles de `Clase` en `packages/radar-core/src/motor/tipos.ts` línea 10.
- Lado pre-registro: `packages/backtest/config/prereg.md` líneas 30–32, viñeta «**Fin de semana (RN-12, RN-37):**»
  (hoy nombra «índices, oro y plata»; la viñeta ocupa tres líneas). El archivo entra al `canonical_hash` (línea 9) y es
  riesgo alto (`riesgo.reglas_proyecto` de `factory.config.json`, patrón `packages/backtest/config/**`).
- Cómo corre en el gate: `test:hooks` está en `gate.completo` y `gate.liviano` de `factory.config.json`, y
  `scripts/producto/test-hooks.mjs` (líneas 13 y 40–48, función `todas`) corre con `node --test` todo
  `scripts/producto/*.check.mjs`. Así el chequeo entra al gate sin tocar `package.json` ni `factory.config.json`.
- Patrones del repo: `scripts/producto/gate-paso.mjs` (funciones exportadas + bloque CLI, línea 111) y
  `scripts/producto/gate-paso.check.mjs` (carpetas temporales con archivos inventados);
  `scripts/producto/portabilidad.check.mjs` línea 17 (la raíz sale de `fileURLToPath(import.meta.url)`, como pide
  `docs/brain/reglas/comandos.md` para que corra también en Windows).
- RO-05 (`docs/brain/reglas/tests.md`): el grep de un criterio también ve los comentarios.
- Skill `stack-app` §Tests y gate: `node --test` para los `*.check.mjs` del producto, sin dependencias nuevas, sin red.
- El pedido: cuerpo del issue #48 («Qué check y en qué archivo»: script en `scripts/producto/`, lee `bloqueaViernes`,
  compara con la línea «Fin de semana (RN-12, RN-37)», aviso y no error, no cambia `prereg.md`). La tarea #31 y el PR #38
  son su evidencia, no pedidos hermanos.

## 3. Alcance
**SÍ**
- Un módulo `scripts/producto/prereg-viernes.mjs` que exporta `clasesViernes(textoVetos)` (clases que compara
  `bloqueaViernes`, en el orden en que aparecen) y `revisar({ raiz })` (lista de avisos; vacía si todo calza).
- Leer la viñeta entera «Fin de semana (RN-12, RN-37)» de `prereg.md` (desde su línea de inicio hasta la viñeta
  siguiente o la primera línea en blanco), no solo su primera línea.
- Palabra que se busca por clase: `indice` → «índices», `oro` → «oro», `plata` → «plata» (las que usan RF-07, RN-12,
  RN-37 y la propia viñeta), como palabra entera. Una clase del motor sin palabra conocida también es aviso.
- Avisos (nunca una excepción) si: una clase frenada no aparece en la viñeta; la viñeta no existe; no se encuentran
  clases en `bloqueaViernes`; falta alguno de los dos archivos.
- Cada aviso es una línea que empieza con `AVISO · prereg-viernes: `.
- CLI `node scripts/producto/prereg-viernes.mjs [--raiz <carpeta>]`: imprime un aviso por línea y sale **siempre** con
  código 0; sin avisos imprime la línea `prereg-viernes: ok · <n> clases (<lista separada por «, »>)`. Sin `--raiz`, la
  raíz del repo sale de `fileURLToPath(import.meta.url)`.
- La prueba `scripts/producto/prereg-viernes.check.mjs` (node --test, sin red, datos inventados en carpetas
  temporales), con un test que corre la CLI sobre el repo real y reenvía sus líneas `AVISO` con `t.diagnostic`,
  afirmando solo el código de salida 0: así el aviso sale en `test:hooks` del gate sin ponerlo en rojo.

**NO**
- Cambiar `packages/backtest/config/prereg.md` (lo prohíbe el issue; cambiar una palabra cambia el `canonical_hash` y
  exige re-firma, RN-25) ni ningún archivo de `packages/backtest/config/**`.
- Cambiar `packages/radar-core/src/motor/vetos.ts`, `packages/radar-core/src/motor/tipos.ts` ni nada de
  `packages/radar-core/**` (solo se lee).
- Tocar `package.json`, `factory.config.json`, `scripts/producto/test-hooks.mjs`, `scripts/producto/gate-paso.mjs`
  ni `.github/**`: el chequeo ya entra al gate por `test:hooks` (§2).
- El sentido inverso (el pre-registro nombra una clase que el motor no frena): el cuerpo del issue pide solo que cada
  clase de `bloqueaViernes` aparezca en la línea. Va a §8.
- Comparar otras reglas del pre-registro con el motor (topes de stop, riesgo de fin de semana ≤ 2 %, RN-14): no lo pide el issue.
- Convertir el aviso en error del gate o hacer fallar `test:hooks` por un desalineo.
- Dependencias nuevas, importar `radar-core` desde el chequeo (lee el texto del archivo, S2) o actualizar `docs/brain/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `scripts/producto/prereg-viernes.mjs` | crear | `clasesViernes`, `revisar` y la CLI de aviso (sale siempre 0) |
| `scripts/producto/prereg-viernes.check.mjs` | crear | pruebas de C1..C8 (node --test; corre en `test:hooks`) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 48`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta tarea):
- **C1** · Dado el texto actual de `packages/radar-core/src/motor/vetos.ts` (leído del disco) · Cuando se llama
  `clasesViernes(texto)` · Entonces devuelve `['indice', 'oro', 'plata']`; con un texto inventado cuya función
  `bloqueaViernes` compara solo `'indice'` y `'oro'` (y otra función del mismo texto compara `'cripto'`) devuelve
  `['indice', 'oro']`; con un texto sin `bloqueaViernes` devuelve `[]`
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C1 · clases de bloqueaViernes»
- **C2** · Dada una carpeta temporal con un `packages/radar-core/src/motor/vetos.ts` inventado cuyo `bloqueaViernes`
  compara `'indice'`, `'oro'` y `'plata'`, y un `packages/backtest/config/prereg.md` inventado con la viñeta
  `- **Fin de semana (RN-12, RN-37):** sin llenados nuevos en índices y oro el viernes;` más una línea de continuación
  sin «plata», y después otra viñeta (`- **Dirección (RN-14):** …`) que sí dice «plata» · Cuando se llama
  `revisar({ raiz })` · Entonces devuelve exactamente un aviso, que empieza con `AVISO · prereg-viernes: ` y contiene
  `plata` y `packages/backtest/config/prereg.md` (la «plata» de la otra viñeta no cuenta)
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C2 · falta una clase en la viñeta»
- **C3** · Dada la carpeta de C2 pero con la viñeta en dos líneas: la primera
  `- **Fin de semana (RN-12, RN-37):** sin llenados nuevos en índices, oro` y la segunda, con sangría, `  y plata el viernes.`
  · Cuando se llama `revisar({ raiz })` · Entonces devuelve `[]`
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C3 · la viñeta se lee entera»
- **C4** · Dado un `prereg.md` inventado sin ninguna línea que empiece con `- **Fin de semana (RN-12, RN-37):**` y el
  `vetos.ts` de C2 · Cuando se llama `revisar({ raiz })` · Entonces no lanza excepción y devuelve un solo aviso, que
  empieza con `AVISO · prereg-viernes: ` y contiene `Fin de semana (RN-12, RN-37)`
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C4 · sin la viñeta»
- **C5** · Dado un `vetos.ts` inventado cuyo `bloqueaViernes` compara `'indice'`, `'oro'`, `'plata'` y `'forex'`, y un
  `prereg.md` cuya viñeta nombra «índices, oro y plata» · Cuando se llama `revisar({ raiz })` · Entonces devuelve un
  solo aviso, que empieza con `AVISO · prereg-viernes: ` y contiene `forex`
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C5 · clase sin palabra conocida»
- **C6** · Dadas tres carpetas temporales: (a) sin `packages/radar-core/src/motor/vetos.ts`, (b) sin
  `packages/backtest/config/prereg.md` y (c) con un `vetos.ts` sin `bloqueaViernes` · Cuando se llama
  `revisar({ raiz })` en cada una · Entonces ninguna llamada lanza excepción y cada una devuelve al menos un aviso que
  empieza con `AVISO · prereg-viernes: `; en (a) y (b) el aviso contiene la ruta relativa del archivo que falta
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C6 · archivos que faltan o sin clases»
- **C7** · Dada la carpeta desalineada de C2 · Cuando se corre la CLI con `spawnSync(process.execPath,
  ['scripts/producto/prereg-viernes.mjs', '--raiz', <carpeta>])` · Entonces el código de salida es `0` y la salida
  estándar tiene una línea que empieza con `AVISO · prereg-viernes: ` y contiene `plata`
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C7 · la CLI avisa y sale 0»
- **C8** · Dado el repo real (hoy `bloqueaViernes` frena `indice`, `oro` y `plata`, y la viñeta de `prereg.md`
  líneas 30–32 dice «índices, oro y plata») · Cuando se corre `node scripts/producto/prereg-viernes.mjs` sin `--raiz` ·
  Entonces sale con código `0`, su salida no contiene `AVISO` y trae la línea
  `prereg-viernes: ok · 3 clases (indice, oro, plata)`; el test del repo real afirma solo el código 0 y reenvía cada
  línea `AVISO` con `t.diagnostic` (no afirma que no haya avisos)
  · **Verifica:** `scripts/producto/prereg-viernes.check.mjs` › «C8 · repo real» y el comando
  `node scripts/producto/prereg-viernes.mjs` (salida esperada: `prereg-viernes: ok · 3 clases (indice, oro, plata)`)
- **C9** · Dado el repo con los dos archivos de §4 · Cuando se corre `node scripts/producto/test-hooks.mjs --lista` ·
  Entonces la salida incluye la línea `  corre · scripts/producto/prereg-viernes.check.mjs`; y
  `node --test scripts/producto/prereg-viernes.check.mjs` sale con código 0
  · **Verifica:** los dos comandos citados (no es vitest: es el runner de Node que usa `test:hooks`)
- **C10** · Dado el archivo terminado `scripts/producto/prereg-viernes.mjs` · Cuando se corre
  `grep -cE "writeFile|appendFile|rmSync|unlink|renameSync" scripts/producto/prereg-viernes.mjs` · Entonces imprime `0`
  (el chequeo solo lee; RO-05: el grep también ve los comentarios, que no deben nombrar esas funciones)
  · **Verifica:** el comando citado

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. No escribe en la base (ni `iapro-dev` ni prd), en n8n ni en ningún archivo del repo;
  solo lee dos archivos. Las pruebas escriben únicamente en carpetas temporales del sistema y las borran al terminar.
- **Riesgo de seguridad:** ninguno; sin red, sin variables de entorno, sin secretos.
- **Nivel esperado:** **bajo**. `scripts/producto/**` no está en la lista alta de `scripts/fabrica/riesgo.mjs` ni en
  `riesgo.reglas_proyecto`. Lo subiría a **alto** tocar `packages/backtest/config/**`, `package.json`,
  `factory.config.json` o `.github/**`, y a **medio** tocar `packages/radar-core/src/motor/**` (todo fuera de alcance,
  §3 NO). Carril esperado: `sin-ui` (código sin pantalla ni capa de servidor).
- **S1** · La viñeta se reconoce por su inicio literal `- **Fin de semana (RN-12, RN-37):**` (`prereg.md` línea 30) y
  termina en la viñeta siguiente (línea que empieza con `- **`) o en una línea en blanco; las líneas 31–32 son su
  continuación. Si alguien cambia ese rótulo, el chequeo avisa (C4), no calla.
- **S2** · Las clases se leen del texto de `vetos.ts` (literales comparados con `clase` dentro del cuerpo de
  `bloqueaViernes`), no ejecutando el motor: así el chequeo corre con Node 22 sin compilar TypeScript ni instalar nada.
  Si el motor cambia de forma (p. ej. un `Set`), el chequeo avisa «sin clases» (C6 c) y habrá que ajustarlo. Fuente:
  `vetos.ts` línea 23 y el cuerpo del issue («que lea las clases de bloqueaViernes en … vetos.ts»).
- **S3** · La palabra por clase («índices», «oro», «plata») sale de RF-07, RN-12, RN-37 y de la propia viñeta. `forex`
  y `cripto` (los otros valores de `Clase`) no tienen palabra porque la Spec no los frena el viernes; si el motor
  empezara a frenarlos, el aviso de C5 es justo lo que se quiere ver.
- **S4** · Hoy no hay desalineo (el PR #38 lo corrigió, según el issue; medido en `prereg.md` línea 30 y `vetos.ts`
  línea 23): el chequeo es preventivo y el aviso se prueba con datos inventados (C2–C7).

## 7. Preguntas abiertas
- P1 · ¿Se engancha como paso propio del gate (`package.json` / `gate.completo`)? · **Bloquea:** no · **Se resuelve
  con:** `test:hooks` ya corre todo `scripts/producto/*.check.mjs` (`scripts/producto/test-hooks.mjs` líneas 13 y 40–48) y
  está en `gate.completo` y `gate.liviano`; un paso propio tocaría `package.json` y `factory.config.json` (riesgo alto)
  sin ganar nada. Es la duda 1 de la recepción.
- P2 · Nombre del chequeo · **Bloquea:** no · **Se resuelve con:** la duda 3 de la recepción deja el nombre al
  redactor; se fija `prereg-viernes`.

## 8. Fuera de la Spec
- El sentido inverso del aviso (el pre-registro nombra una clase que `bloqueaViernes` no frena): el título del issue
  habla de «activos distintos», pero su cuerpo pide un solo sentido. Si Sergio lo quiere, es otro pedido.
