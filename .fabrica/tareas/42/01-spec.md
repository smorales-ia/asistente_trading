BLOQUEADO: candado — todo el cambio es sumar dos reglas a `factory.config.json`, que el candado de la fábrica (tabla `FIJAS` de `.claude/hooks/candado.mjs:114`, ADR-028) no deja escribir a ningún agente ni abre una llave: ¿pegas tú en la rama `fabrica/42-riesgo-medio-workflow-matriz` las dos líneas de abajo (sí / no: cierras el issue #42 como «no planeada»)?

# Spec · tarea 42 · Sube a riesgo medio la fuente del workflow de la corrida y el plan de la matriz del backtest

Estado: BLOQUEADO — candado (primera línea). No es una decisión de producto: no toca una RN, un parámetro
pre-registrado ni un texto para el usuario. Es el candado de la fábrica: `factory.config.json` está en `FIJAS`
(«configuración de la factory: solo con el OK del responsable del proyecto»), no está en `RUTAS_ABIERTAS` de
`.claude/hooks/llave.mjs` y este pedido no trae llave. No hay nada que construir por separado mientras tanto: la
única otra línea del cambio (el INDICE del brain, C8) describiría una regla que aún no existe (DF-111: lo que depende
queda bloqueado). Con tu respuesta en el issue («Respuestas», DF-047) la spec se rehace: el constructor hace solo C8 y
el resto se comprueba con las órdenes de §5.

## Cambio propuesto para Sergio (el único archivo que la fábrica no puede escribir)

En `factory.config.json`, dentro de `riesgo.reglas_proyecto`, **dos líneas nuevas justo después** de la de
`packages/radar-core/src/estrategias/**` (hoy la línea 84), sin tocar ninguna otra:

```json
      { "nivel": "medio", "patron": "packages/backtest/src/matriz/**", "motivo": "arma la matriz de corridas: decide qué cubre el bloque prueba, que corre una sola vez (RN-25)", "excepto_tests": true },
      { "nivel": "medio", "patron": "packages/backtest/ci/**", "motivo": "fuente del workflow de la corrida: firma el pre-registro (irreversible) y escribe en iapro-dev al copiarse a .github/workflows/", "excepto_tests": false },
```

Van en medio de la lista (no al final) para que las dos terminen en coma y ninguna línea vieja cambie (C7). Después,
`node scripts/fabrica/config.mjs validar` debe decir `OK · factory.config.json válido` (C6).

- **Interfaz:** transversal (factory, brain, CI) · **Tipo:** chore · **Scope:** radar · **Issue:** #42

## 1. Objetivo
Que `scripts/fabrica/riesgo.mjs` marque **medio** (y no «bajo») todo cambio a la fuente de los workflows de la corrida
(`packages/backtest/ci/**`) y al código de la matriz de corridas (`packages/backtest/src/matriz/**`, sin sus tests),
para que el nivel ya no dependa del juicio del revisor de riesgo. Lo usan el workflow de auto-merge y el revisor de
riesgo en cada PR; a Sergio le llega el nivel correcto sin que un agente tenga que subirlo a mano.

## 2. Contexto (fuentes)
- Pedido: `issue.md:18-20` (qué pasó en #7, #29 y #30; las dos reglas «medio» y cómo se comprueban).
- Evidencia: `.fabrica/tareas/30/aprendizajes/07-revisor-riesgo.json` (ítem revisor-riesgo-01: regla
  `packages/backtest/ci/**`, `excepto_tests` false) · `.fabrica/tareas/29/aprendizajes/07-revisor-riesgo.json`
  (revisor-riesgo-01: regla para el plan de la matriz, `excepto_tests` true) ·
  `.fabrica/tareas/7/aprendizajes/07-revisor-riesgo.json` (ítem 3: `backtest-corrida.yml` usa el secreto de Supabase,
  `contents: write` y firma el pre-registro en cada push a `dev`).
- Spec §16.1 (`factory.config.json` propuesto: `riesgo.reglas_proyecto` solo alto o medio, con `excepto_tests`).
- RF-18 (Spec §3.3: la corrida en Actions firma el pre-registro y sube a Supabase) · RN-25 (Spec §5.3: el bloque
  «prueba» corre una sola vez).
- Referencia de la fábrica §Contrato de riesgo (`factory.config.json` y `docs/brain/INDICE.md` son alto; medio
  permite auto-merge a `dev`, DF-057) · §Candado por agente · skill `plataforma-datos` §Qué mira cada agente
  (revisor-riesgo) · skill `stack-app` §Paquetes.
- `docs/brain/INDICE.md:32` (fila «Un workflow del producto que aún vive fuera de `.github/`»: «`riesgo.mjs` todavía
  no lo nombra … issue pedido `factory/riesgo-workflow-fuera-de-github`») y `:23` (fila del backtest).
- Premisa medida (FA-48): `factory.config.json:76-87` no tiene ninguna regla para `packages/backtest/ci/**` ni para
  `packages/backtest/src/matriz/**`; la tabla de `scripts/fabrica/riesgo.mjs:90-146` tampoco, así que hoy los dos
  dan «bajo». Existen `packages/backtest/ci/backtest-corrida.yml`, `packages/backtest/ci/backtest-fixtures.yml` y
  `packages/backtest/src/matriz/{plan,corrida,correr,elecciones,entrada,oos,salida}.ts` con sus `*.test.ts` (Glob).
  La recepción leyó que el cuerpo da las reglas por existentes: el cuerpo (`issue.md:20`, «Qué check y en qué
  archivo») describe el arreglo a hacer, no algo ya hecho; se añaden.
- `scripts/fabrica/config.check.mjs:92-102` y `scripts/fabrica/riesgo.check.mjs:41-47` ya recorren cada regla de
  `riesgo.reglas_proyecto` de la config y comprueban que su ruta de ejemplo cae en su nivel: cubren las dos nuevas sin
  cambiar una línea (C5).

## 3. Alcance
**SÍ**
- Una regla `medio` para `packages/backtest/ci/**` con `excepto_tests: false` (C1, C2).
- Una regla `medio` para `packages/backtest/src/matriz/**` con `excepto_tests: true`: sus `*.test.ts` siguen bajo (C3, C4).
- La config sigue válida y las pruebas de la fábrica que recorren las reglas de la config siguen en verde (C5, C6).
- Ninguna otra línea de `factory.config.json` cambia (C7).
- El INDICE del brain deja de decir que `riesgo.mjs` no nombra esas rutas y dice su nivel (C8).

**NO**
- Editar `scripts/fabrica/riesgo.mjs`, `scripts/fabrica/config.mjs` ni sus `*.check.mjs`: la regla vive en la config
  (`riesgo.mjs:20-22`) y los `*.check.mjs` de `scripts/fabrica/**` están bajo candado.
- Reglas para `packages/backtest/src/velas/origen.ts` ni `packages/backtest/src/corrida/**`: el registro del
  bibliotecario las tiene como lecciones aparte (`factory/riesgo-origen-de-datos-backtest`, y la de #69) y este issue
  no las pide (`issue.md:20` nombra solo `ci/**` y `matriz/**`).
- Subir cualquiera de las dos rutas a `alto` o cambiar el nivel de una regla que ya existe.
- Tocar `packages/backtest/ci/*.yml`, `packages/backtest/src/matriz/*.ts` ni `.github/workflows/`.
- Cambiar la Spec §16.1 (`docs/_md/**`), las skills de proyecto (`.claude/skills/**`) ni `docs/aprendizajes.md`
  (solo el bibliotecario).
- Regenerar `.fabrica/manifiesto.json`: ni `factory.config.json` ni `docs/brain/INDICE.md` están en él (Grep, 0
  coincidencias), así que FA-150 no aplica.
- Otras filas del INDICE, fuera de la 23 y la 32.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `factory.config.json` | modificar | dos reglas nuevas en `riesgo.reglas_proyecto` (texto literal arriba). **Lo aplica Sergio**: bajo candado para todo agente |
| `docs/brain/INDICE.md` | modificar | fila 32: quita «`riesgo.mjs` todavía no lo nombra: el revisor de riesgo lo sube a medio por juicio (issue pedido …)» y pone en su lugar «`packages/backtest/ci/**` es riesgo medio (`riesgo.reglas_proyecto` de `factory.config.json`, #42)»; fila 23: tras «`packages/backtest/config/**` es riesgo alto (pre-registro)» suma «· `packages/backtest/src/matriz/**` es riesgo medio, sin sus tests (#42)» |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 42`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio.** No hay test de vitest: son una regla de configuración y dos filas del brain. Cada criterio se comprueba
con la orden exacta (`riesgo.mjs --archivos` no lee contenidos ni usa git ni red, y responde JSON con sangría de 2).
- **C1** · Dado `factory.config.json` con las dos reglas · Cuando se corre
  `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/ci/backtest-corrida.yml` · Entonces la salida trae
  `"nivel": "medio"` y, en `motivos`, `"regla": "fuente del workflow de la corrida: firma el pre-registro (irreversible) y escribe en iapro-dev al copiarse a .github/workflows/"`
  (hoy da `"nivel": "bajo"`)
  · **Verifica:** esa orden; buscar en la salida las dos cadenas literales.
- **C2** · Dado lo mismo · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/ci/backtest-fixtures.yml`
  · Entonces la salida trae `"nivel": "medio"` (la regla cubre toda la carpeta `ci/`, no solo la corrida)
  · **Verifica:** esa orden.
- **C3** · Dado lo mismo · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/matriz/plan.ts`
  · Entonces la salida trae `"nivel": "medio"` y `"regla": "arma la matriz de corridas: decide qué cubre el bloque prueba, que corre una sola vez (RN-25)"`
  (hoy da `"nivel": "bajo"`)
  · **Verifica:** esa orden.
- **C4** · Dado lo mismo · Cuando se corre
  `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/matriz/plan.test.ts,packages/backtest/src/velas/origen.ts`
  · Entonces la salida trae `"nivel": "bajo"` y `"motivos": []` (el test queda fuera por `excepto_tests` y la regla no
  alcanza a otras carpetas del paquete)
  · **Verifica:** esa orden.
- **C5** · Dado lo mismo · Cuando se corre
  `node --test --test-name-pattern="solo suben" scripts/fabrica/config.check.mjs scripts/fabrica/riesgo.check.mjs`
  · Entonces termina con código 0, con `# pass 2` y `# fail 0` (los casos «riesgo: las reglas del proyecto de la config
  van al final y solo suben el riesgo» y «las reglas del proyecto de la config se suman al final y solo suben (sin
  reglasProyecto, las de la config)» recorren también las dos reglas nuevas)
  · **Verifica:** esa orden y su resumen final.
- **C6** · Dado lo mismo · Cuando se corre `node scripts/fabrica/config.mjs validar` · Entonces imprime
  `OK · factory.config.json válido` y termina con código 0
  · **Verifica:** esa orden.
- **C7** · Dado la rama de la tarea · Cuando se corre
  `git diff --numstat origin/dev...HEAD -- factory.config.json ':(exclude).fabrica'` · Entonces imprime una sola
  línea: `2`, tabulador, `0`, tabulador, `factory.config.json` (dos líneas agregadas, ninguna borrada)
  · **Verifica:** esa orden.
- **C8** · Dado la rama de la tarea · Cuando se corren `grep -c "todavía no lo nombra" docs/brain/INDICE.md`,
  `grep -c "packages/backtest/ci/\*\*. es riesgo medio" docs/brain/INDICE.md` y
  `grep -c "packages/backtest/src/matriz/\*\*. es riesgo medio, sin sus tests" docs/brain/INDICE.md` · Entonces
  imprimen `0`, `1` y `1` (hoy `1`, `0` y `0`; el `.` del patrón es la comilla invertida que cierra la ruta)
  · **Verifica:** esas tres órdenes.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a la base (`iapro-dev` ni prd) ni al orquestador: solo configuración de la
  fábrica y dos filas del brain. Nada irreversible.
- **Efecto sobre otros PR:** desde que esto llegue a `dev`, todo PR que toque `packages/backtest/ci/**` o el código de
  `packages/backtest/src/matriz/**` sale medio en vez de bajo. Medio sigue con auto-merge a `dev` (DF-057), así que no
  frena la cola: solo deja de depender del juicio. Los tests de la matriz siguen bajo.
- **Nivel esperado: alto** y nunca auto-merge: lo suben `factory.config.json` y `docs/brain/INDICE.md` (tabla de
  `scripts/fabrica/riesgo.mjs:132,134`). Lo mergea Sergio (`issue.md:20`).
- **S1** · `excepto_tests` false para `ci/` y true para `matriz/` · Fuente: propuestas de
  `.fabrica/tareas/30/aprendizajes/07-revisor-riesgo.json` y `.fabrica/tareas/29/aprendizajes/07-revisor-riesgo.json`;
  `ci/` no tiene tests (Glob) y `issue.md:20` pide «excepto_tests como corresponda».
- **S2** · La regla de la matriz cubre la carpeta entera (`matriz/**`) y no solo `plan.ts` · Fuente: `issue.md:20`
  nombra `packages/backtest/src/matriz/**` (la propuesta de #29 nombraba solo `plan.ts`; manda el issue).
- **S3** · Los motivos son los de las propuestas de #30 y #29 · Fuente: esas capturas (campo `propuesta_verificacion`).
  Son texto de configuración para agentes y para el PR, no un mensaje al usuario.
- **S4** · Actualizar las filas 23 y 32 del INDICE entra aunque el issue no lo nombre · Fuente: la fila 32 dice hoy que
  `riesgo.mjs` no nombra `ci/` y apunta a esta misma lección; con la regla puesta, esa frase del brain queda falsa.

## 7. Preguntas abiertas
- P1 · ¿Se actualiza también el bloque `riesgo.reglas_proyecto` de la Spec §16.1 con las dos reglas? · **Bloquea:** no
  · **Se resuelve con:** Spec §16.1 se titula «`factory.config.json` propuesto» y la config real ya difiere de él
  (`motores`, `hosts_api`, `es_fabrica`); cambiar la Spec es de Sergio (`docs/CLAUDE.md`) y queda fuera de esta tarea.

## 8. Fuera de la Spec
- La tabla de riesgo del proyecto es configuración de la fábrica, no un requisito del producto: ninguna RF ni RN pide
  estas dos reglas. Entran porque lo pide el issue (lección `factory/riesgo-workflow-fuera-de-github`) y Spec §16.1
  admite reglas del proyecto de nivel alto o medio.
