# Spec · tarea 41 · Sube a riesgo medio la tabla que decide de qué fuente salen las velas del backtest

Estado: LISTA

- **Interfaz:** transversal (configuración de riesgo de la fábrica; el archivo clasificado es de IF-01) · **Tipo:** chore · **Scope:** radar · **Issue:** #41

## 1. Objetivo
Que el script de riesgo de la fábrica dé **medio** a todo cambio en `packages/backtest/src/velas/origen.ts`, la tabla
`ORIGEN` que decide de qué fuente sale cada serie de velas del backtest. Hoy da «bajo» sin motivos y solo el juicio del
revisor de riesgo lo sube (#32). Es para Sergio: un cambio en los datos que entran al backtest deja de pasar sin aviso.

## 2. Contexto (fuentes)
- Issue #41 (lección del bibliotecario `factory/riesgo-origen-de-datos-backtest`): nivel, patrón, motivo y `excepto_tests: true` literales.
- Evidencia medida: la captura del revisor de riesgo de la tarea #32 (ítem revisor-riesgo-01): `riesgo.mjs origin/dev HEAD` dio `"nivel": "bajo"` y `"motivos": []` para el cambio de `origen.ts`; su propuesta de verificación es la misma fila del issue.
- Premisa medida (FA-48): `factory.config.json` líneas 76–87 traen 10 reglas en `riesgo.reglas_proyecto`; ninguna cubre `packages/backtest/src/**` (solo `packages/backtest/config/**`, alto). No está hecho.
- Cómo se aplica la regla: `scripts/fabrica/riesgo.mjs` líneas 84–86 (`filasDelProyecto`: `excepto_tests` → excepto `ES_TEST`, línea 45) y 230 (la regla sale como `«<motivo> (<patrón>)»`); CLI `--archivos` líneas 511–518.
- Qué decide `origen.ts`: su cabecera (líneas 1–10) y `ORIGEN` (líneas 48–61): fuente, símbolo y modo (copia, remuestreo, empalme) de cada activo · RF-04 · Spec §7.1 · `docs/brain/INDICE.md` fila «El backtest».
- `factory.config.json` es alto (`riesgo.mjs` línea 134, AA3) y está en `FIJAS` del candado (`.claude/hooks/candado.mjs` línea 114): solo con el OK del responsable. Referencia §Candado por agente · FA-03.
- Spec §16.1 trae el `factory.config.json` **propuesto**; la config real ya difiere de él en otros campos (`hosts_api`, nombres de interfaces, `_leeme`): no es una copia que se mantenga en sincronía.
- Sin RF ni RN nuevas: no hay tramo de la Spec que construir.

## 3. Alcance
**SÍ**
- Una fila nueva en `riesgo.reglas_proyecto` de `factory.config.json`, exactamente:
  `{ "nivel": "medio", "patron": "packages/backtest/src/velas/origen.ts", "motivo": "cambia de qué fuente salen las velas del backtest", "excepto_tests": true },`
  insertada justo después de la fila `packages/radar-core/src/estrategias/**` (línea 84 de hoy), con la misma sangría y el mismo formato de una línea de las demás.
- Con esa fila, `riesgo.mjs` da «medio» a `origen.ts` y deja en «bajo» su test co-ubicado (`origen.test.ts`).

**NO**
- Editar `packages/backtest/src/velas/origen.ts` ni su test: solo se clasifica.
- Ampliar el patrón a `packages/backtest/src/velas/**` ni a otro archivo vecino (`construir.ts`, `alinear.ts`, `horario.ts`): el issue nombra un solo archivo.
- Reglas para `packages/backtest/src/corrida/**` (lección aparte `factory/riesgo-camino-de-datos-de-la-corrida`, registro del bibliotecario) ni para los workflows de la corrida o el plan de la matriz (lección `factory/riesgo-workflow-fuera-de-github`; duda 2 de la recepción): ninguna tiene issue ni spec abierta y no se adelantan aquí.
- Tocar `scripts/fabrica/riesgo.mjs`, sus `*.check.mjs`, otras claves de `factory.config.json` ni el orden de las 10 filas que ya están.
- Actualizar la copia propuesta de la Spec §16.1 (`docs/_md/**`, alto): fuera de alcance (§8).
- Regenerar `.fabrica/manifiesto.json`: `factory.config.json` es del proyecto, no de la fábrica (no figura en el manifiesto); FA-150 no aplica.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `factory.config.json` | modificar | una fila nueva en `riesgo.reglas_proyecto` (§3 SÍ) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 41`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/41/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 (si toca una plantilla copia de producción) parte de la vigente
en la rama de integración y no borra elementos que esta spec no nombra (DF-066).

**Del cambio** (todos se verifican con un comando desde la raíz del repo: el cambio es de configuración y los tests de
`scripts/fabrica/*.check.mjs` no los puede escribir ningún agente, referencia §Candado por agente):
- **C1** · Dado `factory.config.json` con la fila de §3 · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/origen.ts` · Entonces la salida JSON trae `"nivel": "medio"` y `motivos` tiene exactamente un elemento: `archivo` = `packages/backtest/src/velas/origen.ts`, `nivel` = `medio`, `regla` = `cambia de qué fuente salen las velas del backtest (packages/backtest/src/velas/origen.ts)`
  · **Verifica:** ese comando; salida esperada con esos tres valores literales (hoy, sin la fila, da `"nivel": "bajo"` y `"motivos": []`).
- **C2** · Dado el mismo config · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/origen.test.ts` · Entonces la salida trae `"nivel": "bajo"` y `"motivos": []` (la fila tiene `excepto_tests: true`)
  · **Verifica:** ese comando y esa salida.
- **C3** · Dado el mismo config · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/construir.ts` · Entonces la salida trae `"nivel": "bajo"` y `"motivos": []` (el patrón no se amplió a la carpeta)
  · **Verifica:** ese comando y esa salida.
- **C4** · Dado la rama de la tarea · Cuando se corre `git diff --numstat origin/dev...HEAD -- factory.config.json ':(exclude).fabrica'` · Entonces imprime una sola línea: `1`, `0` y `factory.config.json` separados por tabulador (una línea agregada, ninguna borrada: las 10 filas de antes quedan intactas)
  · **Verifica:** ese comando y esa salida.
- **C5** · Dado el mismo config · Cuando se corre `node -e "const r=require('./factory.config.json').riesgo.reglas_proyecto;console.log(r.length, JSON.stringify(r.filter(x=>x.patron==='packages/backtest/src/velas/origen.ts')))"` · Entonces imprime `11 [{"nivel":"medio","patron":"packages/backtest/src/velas/origen.ts","motivo":"cambia de qué fuente salen las velas del backtest","excepto_tests":true}]`
  · **Verifica:** ese comando y esa salida literal.
- **C6** · Dado el mismo config · Cuando se corren `node scripts/fabrica/config.mjs validar` y `node --test scripts/fabrica/config.check.mjs scripts/fabrica/riesgo.check.mjs scripts/fabrica/herramientas.check.mjs` · Entonces el primero imprime `OK · factory.config.json válido` con salida 0 y el segundo termina con `# fail 0` (el caso «riesgo: las reglas del proyecto de la config van al final y solo suben el riesgo» de `config.check.mjs`, línea 92, y el de `riesgo.check.mjs`, línea 41, ya recorren cada fila de la config, la nueva incluida)
  · **Verifica:** esos dos comandos y esas salidas.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a la base (Supabase) ni al orquestador (n8n); no hay nada irreversible. El cambio solo sube el nivel de riesgo de PR futuros que toquen `origen.ts` (nunca baja ninguno: `riesgo.mjs` línea 21).
- **Nivel esperado:** **alto**, por `factory.config.json` (`riesgo.mjs` línea 134, «configuración de la factory (AA3)»): nunca auto-merge, etiqueta `revision-sergio`. Nada lo puede bajar; no hay otro archivo en §4 que lo suba más.
- **Candado (se sabe desde ya):** `factory.config.json` está en `FIJAS` de `.claude/hooks/candado.mjs` (línea 114): el constructor no puede escribirlo y declarará `BLOQUEADO` (agente `constructor` §Límites). El cambio es una sola línea (§3 SÍ, lista para pegar): la aplica Sergio o una sesión manual con su OK, y después los C1–C6 se comprueban con los comandos de §5.
- **Sin pruebas en rojo:** el carril calculado es `sin-ui` (un `.json`, sin pantalla), pero no hay test que escribir: los `*.check.mjs` de `scripts/fabrica/` están cerrados a todo agente y los casos genéricos de C6 ya cubren cada fila nueva. El probador-rojo lo deja anotado; los Cn se verifican por comando.
- **Supuesto S1** · La CLI `--archivos` de `riesgo.mjs` lee el `factory.config.json` del árbol de trabajo (vía `configFactory()`, `riesgo.mjs` líneas 34–38), así que C1–C3 miden la fila recién agregada · fuente: `scripts/fabrica/riesgo.mjs`.
- **Supuesto S2** · Los comandos de §5 no se corrieron al escribir esta spec (el redactor no tiene terminal): las salidas esperadas salen de leer `riesgo.mjs` (líneas 230 y 535) y `config.mjs` (líneas 511–515). Si una difiere solo en espacios del JSON impreso, manda el valor de la clave.

## 7. Preguntas abiertas
- P1 · ¿Aplicas tú (o das el OK escrito para aplicar) la línea de §3 en `factory.config.json`, que el candado cierra a la fábrica? · **Bloquea:** no (la spec queda lista; frena solo la construcción) · **Se resuelve con:** `.claude/hooks/candado.mjs` línea 114 · `_leeme` de `factory.config.json` («se cambia solo con el OK de Sergio»). La etiqueta `fabrica` la puso `smorales-ia` (cabecera del issue), pero eso no abre el candado.

## 8. Fuera de la Spec
- La Spec no trata el contrato de riesgo de la fábrica: la regla sale del issue y de la lección del revisor de riesgo de #32, no de una RF.
- La copia propuesta de `factory.config.json` en la Spec §16.1 seguirá sin esta fila (ya difiere de la config real en otros campos); ponerla al día es un cambio a `docs/_md/` que este pedido no pide.
- Los workflows de la corrida (duda 2 de la recepción) y `packages/backtest/src/corrida/**`: mismas lecciones de riesgo con otros archivos; quedan para su propio pedido.
