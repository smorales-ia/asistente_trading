# Bitácora de aprendizajes

Bitácora de **solo agregar al final** (`docs/CLAUDE.md` §Bitácora). La escribe solo el bibliotecario de la fábrica en su
barrido, a partir de las capturas de `.fabrica/tareas/<id>/aprendizajes/` y `.fabrica/sesiones/`. No se lee al inicio
de una sesión: las reglas vigentes están en `brain/reglas/`.

## Estado de tareas

Sin tareas de la fábrica todavía (Fase 0, 17-nov-2026).

## Bitácora reciente

### 2026-11-17 — Fase 0: la fábrica se instala en este repo
**Contexto:** Spec v1.0.1 · instalación de la Software Factory desde `smorales-ia/if-ejecutiva` (manifiesto 1.0.0).
**Inconveniente:** varias pruebas de la fábrica (`*.check.mjs`) y los enlaces de sus agentes están amarrados al
proyecto de origen (su `factory.config.json`, sus ADR y sus reglas RO).
**Causa raíz:** la fábrica 1.0.0 no viaja con sus propias decisiones ni con las reglas de alcance «factory».
**Solución aplicada:** `scripts/producto/test-hooks.mjs` deja fuera esas pruebas con su motivo; los ADR y las RO que la
fábrica cita se heredan como resumen (`docs/brain/decisiones/`, `docs/brain/reglas/fabrica.md`).
**Prevención futura:** pedir a la fábrica que viaje con sus ADR y sus RO de alcance factory (`docs/brain/fabrica.md`).

### 2026-11-26 — Supabase CLI 3: el despliegue de dev pide `--remote` y `--yes`
**Contexto:** primer despliegue de `supabase-deploy.yml` al entrar el PR #1 a `dev` (Fase 0); sesión local
(captura `.fabrica/sesiones/2026-11-26-supabase-cli3-remote.json`).
**Inconveniente:** el job `desplegar` falló dos veces: primero intentó conectarse a la base local en vez de
`iapro-dev`; después pidió confirmación y terminó en 1 sin aplicar nada, porque en CI no hay terminal.
**Causa raíz:** la CLI 3.0 cambió dos cosas: `db push` apunta a la base local por defecto y todo cambio en un proyecto
remoto pide confirmación.
**Solución aplicada:** `db push --include-all --remote --yes` y `functions deploy --yes`
(`.github/workflows/supabase-deploy.yml:104` y `:115`, PR #3 y #4); el dato quedó en `docs/brain/supabase.md:39`.
**Prevención futura:** la CLI sigue fijada (3.2.0); al subirla de versión mayor, leer sus notas de cambio. Las dos
lecciones son de la plataforma Supabase: van a la fábrica por el buzón (firmas `supabase/cli3-db-push-remote` y
`supabase/cli3-yes-en-ci`).

### 2026-11-27 — FA-137: la ceguera no reconoce `--exclude-dir=.fabrica` pegado a la comilla de cierre del backtick
**Contexto:** Tanda 1 del Radar (issue #7, PR #9 borrador) bloqueada el 26-nov-2026 en la fase «solo specs» y
desbloqueada el 27-nov-2026 desde el PC del responsable (DF-108); sesión local (captura
`.fabrica/sesiones/2026-11-27-fa137-exclude-dir.json`).
**Inconveniente:** (1) la spec de la tanda quedó bloqueada por FA-137 aunque el comando del criterio excluía la carpeta
de la fábrica, y al reescribir la prosa el chequeo pasó a acusar que el criterio «nombra la carpeta»; (2) el guardia de
comandos bloqueó a ratos con «no encuentro `factory.config.json` en refs/remotes/origin/HEAD», y al repetir el mismo
comando pasaba.
**Causa raíz:** (1) el lookahead final de `EXCLUYE_FABRICA` en `.claude/hooks/ceguera.mjs` no admite el backtick con que
Markdown cierra el comando; (2) no confirmada: `leerConfigRemota()` convierte cualquier fallo de `git cat-file` en ese
mismo mensaje y descarta el stderr (las mediciones dieron 0,12–0,15 s, sin fallos).
**Solución aplicada:** (1) el flag antes del patrón y de la ruta, sin nombrar la carpeta en la prosa, y
`estado.mjs desbloquear 7`; (2) repetir el comando. Datos en `docs/brain/fabrica.md` §Pendientes, puntos 6 y 7.
**Prevención futura:** los dos son hooks núcleo de la fábrica: se arreglan en `smorales-ia/fabrica` (issues 12 y 13 de
ese repo) y van por el buzón (firmas `factory/ceguera-exclude-dir-backtick` y
`factory/guardia-config-remota-intermitente`). Mientras tanto, validar cada `01-spec` con `criteriosCiegos()` desde el
PC y mandar los comandos de a uno si el guardia empieza a fallar.

### 2026-12-05 — Tanda 1 (#7): specs que no se cruzan, tests imposibles del probador y candados que frenan lo inocente
**Contexto:** barrido ligero de la tarea #7 (Tanda: Radar A · backtest completo con su consola, IF-01; cerrada el
28-nov-2026). Números de `recolectar-senales.mjs tarea 7`: 1943 min (1166 en la fase «solo specs»), gate 12 verdes y
3 rojos, 6 «otra vuelta» del aprobador en 9 bloques, 1 retoma, 3 esperas, 3 agentes relanzados, auditoría PASA.
108 capturas válidas y 8 inválidas (se saltaron).
**Inconveniente:** (1) las specs hermanas se escribieron en paralelo y chocaron: alcance sin dueño (INT-1), tipos y
esquemas desalineados, una constante de dominio repetida entre bloques (bloque 8 volvió una vez); (2) los bloques 3, 4
y 5 perdieron la vuelta 1 por tests del probador que no podían pasar (`toBeCloseTo(NaN)`, `beforeEach` que devuelve el
espía, helpers mal tipados con `noUncheckedIndexedAccess`); (3) el candado del probador no deja escribir pgTAP ni
fixtures JSON, y el candado y el guardia frenaron comandos de solo lectura (carpetas temporales, logs, `grep` con
«env», «claude» o rutas de la fábrica); (4) los pgTAP quedaron NO VERIFICABLE en la nube (sin Docker);
(5) `test -d node_modules` no instaló los paquetes nuevos del workspace (fuga de FA-138) y dos ediciones salieron por
`python3` y `sed -i` en vez de Edit (fugas de FA-135); (6) `dukascopy-node` trae `wafMode` automático (abre un
navegador y guarda tokens fuera del repo): 1 vuelta del aprobador.
**Causa raíz:** la fase «solo specs» no tiene pasada de cruce entre hermanas; el probador no corre `typecheck` ni sus
propios tests; los candados leen texto del comando como orden o ruta; no había job de pgTAP en el CI.
**Solución aplicada:** las specs se corrigieron en la rama (27-nov-2026); el constructor arregló los tests con
diagnóstico medido; los pgTAP se midieron en un Postgres de usar y tirar; `wafMode: 'off'`; `pnpm install
--frozen-lockfile` antes del gate. El 28-nov-2026 entró `.github/workflows/supabase-test.yml` (PR #19), que corre
los pgTAP en cada PR que toca `supabase/**`.
**Prevención futura:** las lecciones de la fábrica y de las plataformas viajan por el buzón
(`.fabrica/aprendizajes/para-la-fabrica.json`, 24 pedidos nuevos: `tanda/specs-paralelas-sin-cruce`,
`factory/probador-entrega-tests-imposibles`, `factory/candado-probador-pgtap-y-fixtures`,
`factory/candado-falsos-positivos`, `factory/guardia-texto-leido-como-orden`, `entorno/node-modules-parcial-monorepo`,
`supabase/pgtap-sin-docker-ni-ci`, entre otras). Lo del proyecto queda en el libro mayor: `reutilizacion/constante-dos-fuentes`
(fuga de FA-125) y `spec/huecos-tanda-1` (80 huecos de la Spec que eran decisión de Sergio, casi todos ya respondidos).

### 2026-12-05 — #29 (SC-04): la Spec quedó con una cifra vieja y el probador midió el rojo sin dependencias
**Contexto:** barrido ligero de la tarea #29 (S&P y Nasdaq solo en diario, sin hacer caer el bloque base; cerrada el
5-dic-2026). `recolectar-senales.mjs tarea 29`: 1 vuelta, gate verde a la primera, 0 hallazgos, riesgo medio por
juicio, 2 bloqueos del guardia, 11 capturas válidas.
**Inconveniente:** (1) RN-26 y RF-18 de la Spec siguen diciendo «base = 30 corridas» y el borrador de respuestas dice
26, pero con la decisión de Sergio el código arma 24; (2) el probador corrió Vitest en un clon sin `node_modules` y el
primer rojo fue «Cannot find package 'yaml'», no el comportamiento (fuga de FA-138); (3) el guardia cortó el `gh api`
del PR por el ampersand de «S&P» en el título; (4) `riesgo.mjs` dio «bajo» al plan de la matriz y el juicio lo subió a
medio.
**Causa raíz:** (1) la decisión SC-04 no se llevó todavía a la Spec; (2) la nube arranca sin dependencias; (3) el
guardia lee el `&` como separador de comandos; (4) `riesgo.reglas_proyecto` no nombra `packages/backtest/src/matriz/`.
**Solución aplicada:** el plan filtra con la tabla `ORIGEN` (una sola fuente de qué velas existen); `pnpm install
--frozen-lockfile` antes de medir; título del PR sin ampersand; riesgo medio por juicio.
**Prevención futura:** pregunta a Sergio por la cifra (issue pedido `spec/rn-26-base-sin-4h-indices`); el riesgo del
plan y de la fuente del workflow va en el issue pedido `factory/riesgo-workflow-fuera-de-github`; el guardia y FA-138
ya están en el buzón (`factory/guardia-texto-leido-como-orden`, `entorno/node-modules-parcial-monorepo`).

### 2026-12-05 — #30 (SC-01 y SC-02): condiciones de Actions con pasos saltados y permisos que no dependen del evento
**Contexto:** barrido ligero de la tarea #30 (relanzar la corrida automática sin volver a firmar; cerrada el
5-dic-2026). `recolectar-senales.mjs tarea 30`: 1 vuelta, gate verde a la primera, 2 hallazgos bajos, riesgo medio
por juicio, 11 capturas válidas.
**Inconveniente:** (1) en GitHub Actions un paso saltado deja sus `outputs` vacíos, y la condición del paso siguiente
tenía que cubrir el disparo que lo salta; (2) los `permissions` de un job no se pueden condicionar por evento: al abrir
el job a un disparo a mano, ese camino hereda el permiso de escritura; (3) `riesgo.mjs` dio «bajo» a la fuente del
workflow en `packages/backtest/ci/` (segunda vez, ya pasó en #7); (4) RF-18 de la Spec no nombra el modo
«automatica» ni el artefacto de eventos, y con ese modo el campo «bloque» sigue obligatorio aunque se ignora.
**Causa raíz:** semántica de contextos de Actions (`inputs` vacío fuera de `workflow_dispatch`, `||` que corta); la
fábrica no escribe `.github/` y la copia fuente vive en un paquete que `riesgo.reglas_proyecto` no nombra; SC-01 y
SC-02 no están todavía en la Spec.
**Solución aplicada:** condiciones del workflow que cubren push y relanzar, con el test C25 que prohíbe `${{` dentro de
`run:`; artefacto revisado por contenido (fechas macro públicas) y por quién lo ve (repo privado).
**Prevención futura:** issues pedidos `factory/riesgo-workflow-fuera-de-github` (dos reglas «medio» en
`factory.config.json`) y `spec/rf18-relanzar-automatica` (pregunta a Sergio); las lecciones de Actions y de la
fábrica van por el buzón (`ci/outputs-de-paso-saltado`, `factory/permisos-job-por-evento`,
`factory/regresion-verde-desde-el-inicio`, `factory/brain-check-avisos-previos`).

### 2026-12-05 — #32 (SC-24): el empalme de BTC vive en las velas, no en las descargas
**Contexto:** barrido ligero de la tarea #32 (empalme de BTC: Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17;
cerrada el 5-dic-2026). `recolectar-senales.mjs tarea 32`: 1 vuelta, gate verde a la primera, 2 hallazgos bajos,
riesgo medio por juicio, 10 capturas válidas y 1 inválida (`05-revisor-codigo-vuelta1.json`, sin ítems).
**Inconveniente:** (1) la recepción listó los archivos de descarga y el empalme vive en la construcción de velas
(`packages/backtest/src/velas/origen.ts` y `construir.ts`); (2) re-muestrear desde 4h con la lógica de 1h perdía el
último día de Bitstamp; (3) `riesgo.mjs` dio «bajo» a `origen.ts`, que decide de qué fuente salen las velas;
(4) el probador midió el rojo sin `node_modules` (fuga de FA-138, tercera vez); (5) la Spec 1.2.0 no registra la
costura (SC-24) y en RN-24 el diseño de BTC (2017–2021) se cruza con la prueba (desde 2019).
**Causa raíz:** el empalme es de RF-04 (velas), no de RF-03 (descarga); el cierre de la última vela depende del
timeframe de la fuente; `riesgo.reglas_proyecto` no nombra lo que decide qué datos entran al backtest; SC-24 y SE-11
siguen fuera de la Spec.
**Solución aplicada:** el redactor de la spec midió la premisa con Grep y fijó el alcance real (FA-48);
`alinearVelas` recibe el timeframe de la fuente (test C2); el constructor reutilizó el único escritor del manifiesto
(FA-125); riesgo medio por juicio.
**Prevención futura:** issues pedidos `factory/riesgo-origen-de-datos-backtest` (regla «medio» en
`factory.config.json`), `spec/btc-empalme-bitstamp-binance` y `spec/rn24-btc-diseno-solapa-prueba` (preguntas a
Sergio); FA-138 y el candado ya están en el buzón (`entorno/node-modules-parcial-monorepo`,
`factory/candado-falsos-positivos`).

### 2026-12-05 — #31 (SC-15 y SC-16): el freno del viernes mira la vela de llenado
**Contexto:** barrido ligero de la tarea #31 (índices, oro y plata no se llenan el viernes; la señal del viernes se
coloca para el lunes; cerrada el 5-dic-2026). `recolectar-senales.mjs tarea 31`: 1 vuelta, gate verde a la primera,
2 hallazgos bajos, riesgo medio, auditoría PASA, 11 capturas válidas, 18 ítems, 3 lecturas sin encontrar; 299 min, de
ellos 61 en recepción y 216 en auditoría.
**Inconveniente:** (1) la recepción se bloqueó tres veces: la Spec aún no traía la decisión, faltaba el OK de Sergio
para el pre-registro y, con el OK escrito en el issue, la skill `reglas-proyecto` (línea de recepción) seguía frenando
`packages/backtest/config/**` sin la excepción «con tarea y OK de Sergio» que da `CLAUDE.md`; (2) mientras no entró el
PR #38, `prereg.md` (línea 30) y el motor nombraban activos distintos; (3) el PR #33 quedó borrador con el título del
bloqueo porque el guardia no deja actualizar un PR; (4) otra vez faltaban `node_modules` de `apps/dashboard` y el
binario `deno` en la nube con la raíz instalada (FA-138 aplicada, sin fuga); (5) la Spec deja abiertos la validez de la
orden del viernes en 4h (RN-37 contra RN-06) y el caso del viernes feriado (RF-07).
**Causa raíz:** la skill y `CLAUDE.md` dicen cosas distintas sobre el pre-registro y la skill gana; el texto del
pre-registro lo cambia solo un PR manual; `test -d node_modules` no prueba que el monorepo esté completo.
**Solución aplicada:** el cambio de `prereg.md` y su hash salió del alcance al PR #38 (a mano, OK de Sergio); el motor
frena por la vela de llenado (`motor/simular.ts`, `decidir`) y `motor/vetos.ts` suma la plata; `pnpm install
--frozen-lockfile` dejó el gate en verde.
**Prevención futura:** propuestas en el PR «Aprendizajes · reglas» (excepción de la skill para la recepción, fila del
índice del freno del viernes, `comandos.md` con instalación siempre en la nube y dos preguntas de batería); issues
pedidos `spec/viernes-validez-4h`, `spec/viernes-feriados` (preguntas a Sergio) y `spec/prereg-desalineado-con-motor`
(aviso automático); al buzón `secretos/grep-falso-positivo-ce2`. Para la Tanda 2 queda `spec/viernes-sin-vela-siguiente`:
en vivo no hay vela siguiente y el radar debe pasarle a `radar-core` la próxima sesión (RN-37 «calendario»).

### 2026-12-05 — #46 (RF-03): Yahoo en un pedido por serie y esperas largas ante 429
**Contexto:** barrido ligero de la tarea #46 (la corrida del 5-dic chocó con el límite de Yahoo; ahora se pide la serie
entera y se espera más ante un 429; cerrada el 5-dic-2026). `recolectar-senales.mjs tarea 46`: 1 vuelta, gate verde a
la primera, 2 hallazgos bajos, riesgo bajo, auditoría PASA, 11 capturas válidas, 19 ítems, 2 lecturas sin encontrar;
34 min, de ellos 11 en auditoría y 7 en el gate.
**Inconveniente:** (1) con un solo pedido por serie, una respuesta vacía de Yahoo anota de una vez todos los meses del
rango en `data/meses-sin-datos.json` (`descargar.ts`, línea 155) y no se vuelven a pedir; (2) las esperas largas
pueden sumar unos 75 min dentro del job de 240 min de la corrida (`backtest-corrida.yml`, línea 61); (3) el servidor
falso de los tests viejos daba velas por mes y hubo que darlas por rango; (4) el «Verifica» de C12 nombraba un
describe que el test no usa; (5) otra vez faltaban las dependencias del dashboard en la nube (FA-138 aplicada, sin fuga).
**Causa raíz:** la marca de «mes vacío» vive en el llamador y supone un pedido por mes; el cambio de granularidad no la
tocó porque `descargar.ts` estaba fuera del alcance. La spec fijó el describe antes de que el probador eligiera dónde
poner el caso.
**Solución aplicada:** `http.ts` respeta `Retry-After` solo con tope de 300 s (C8 y C9); Yahoo reutiliza el patrón de
FRED (FA-125) sin tocar `descargar.ts`; la marca resultó reversible (fuera de git, `.gitignore` línea 16);
`pnpm install --frozen-lockfile` dejó el gate en verde.
**Prevención futura:** issue pedido `tests/lote-vacio-marca-irreversible` (que una respuesta vacía de la serie entera
sea error, con su test); al buzón `spec/locador-verifica-describe`. Quedan para el carril reglas, cuando el PR
«Aprendizajes · reglas» baje de 10 propuestas, cómo nombrar los casos de un fix en un test ajeno (`reglas/tests.md`) y
si `meses-sin-datos.json` persiste entre corridas (índice y batería).

### 2026-12-16 — #69 (RF-03 · RF-18): la corrida usa la semilla de Yahoo subida desde el PC
**Contexto:** barrido completo con la tarea #69 (Yahoo bloquea a GitHub; Sergio baja los datos en su PC y los sube al
bucket `datos-mercado` de `iapro-dev`, y la corrida los siembra antes de descargar; cerrada el 15-dic-2026).
`recolectar-senales.mjs tarea 69`: 1 vuelta, gate verde a la primera, 5 hallazgos bajos, riesgo alto (por juicio),
auditoría PASA, 11 capturas válidas, 20 ítems, 5 lecturas sin encontrar; 82 min, de ellos 46 en recepción (esperando
la respuesta de Sergio).
**Inconveniente:** (1) la recepción se bloqueó como decisión de producto porque la skill `plataforma-datos` reserva la
clave `secret` a Edge Functions, n8n y Actions, mientras la Spec (DE-12, línea 169; RT-12, línea 855) y `cli.ts`
(línea 5) ya admiten el PC para el backtest; seis agentes reportaron el mismo choque; (2) `riesgo.mjs` dio «bajo» a un
comando que usa esa clave y escribe en Storage (el revisor lo subió a alto por juicio, sin regla que lo diga); (3) el
issue suponía que bastaba copiar los archivos a `data/raw`, pero el caché exige también la entrada en
`data/manifest.json` (`descargar.ts`, línea 69); (4) dos hallazgos bajos quedaron en `semilla.ts`: las rutas del
manifiesto se filtran solo por prefijo (línea 52) y no se dice a qué proyecto se sube antes de subir (línea 59);
(5) DE-12 no tiene fila propia en `spec-mapa.md` (está dentro de la fila §2.3).
**Causa raíz:** la skill se escribió pensando en la app y las Edge Functions, no en la CLI del backtest; el contrato de
riesgo clasifica por ruta y no mira qué secreto lee el código; `rutaSegura` es privada de `corrida/datos-mercado.ts`.
**Solución aplicada:** Sergio autorizó por escrito en el issue la subida con `--subir`, acotada a `datos-mercado` de
`iapro-dev`; la spec aplicó la Spec por sobre la skill y lo reportó; el constructor reutilizó `subirArchivo`,
`descargar` y `textoManifiesto` (FA-125); la integridad la sigue midiendo `verificar-datos`, que recalcula cada sha256.
**Prevención futura:** propuestas en el PR «Aprendizajes · reglas» (excepción del PC en `plataforma-datos`, riesgo
alto para un comando con la clave `secret` fuera de Actions, cómo encontrar un DE-xx en el mapa y dos preguntas de
batería); issues pedidos `factory/riesgo-camino-de-datos-de-la-corrida` (regla «medio» para
`packages/backtest/src/corrida/**`) y `api/path-de-manifiesto-sin-ruta-segura-al-subir` (ruta segura y host en
`semilla.ts`, con test). En espera: si la corrida vuelve a pedir a Yahoo un mes vacío (los meses sin datos no viajan en
la semilla), pasa a pregunta para Sergio.
**Nota del barrido (16-dic-2026):** la nube no pudo editar `.claude/skills/plataforma-datos/SKILL.md` (permiso negado);
los dos cambios de la skill quedaron como preguntas para Sergio en el PR «Aprendizajes · reglas», y el índice recibió
el puntero a DE-12 y RT-12.

### 2026-12-15 — Yahoo responde 429 a todo User-Agent que declare Linux: el 429 de la corrida nunca fue por la IP de GitHub
**Contexto:** la corrida del backtest se caía en el primer pedido a Yahoo (^GSPC). El issue #69 lo atribuyó a que Yahoo
bloquea a los servidores de GitHub y la tarea del PR #70 construyó una «semilla» que se sube desde el PC; al correrla
por primera vez desde el PC del responsable, falló con el mismo error. Sesión local (captura
`.fabrica/sesiones/2026-12-15-yahoo-user-agent-linux.json`, PR #76).
**Inconveniente:** (1) «HTTP 429 tras 6 intentos» en el primer pedido de «descargar yahoo», en Actions y en el PC, con
8 minutos de reintentos y sin bajar un archivo; (2) la tarea #69 (riesgo alto) pasó recepción, spec, gate y auditoría
sobre una causa que nadie midió.
**Causa raíz:** (1) `USER_AGENT` de `packages/backtest/src/datos/http.ts` declaraba «X11; Linux x86_64» y Yahoo trata esa
firma como robot: lo que decide es el sistema que declara la cadena, no la versión de Chrome ni la IP; (2) los tests
usan `fetch` inyectado y nunca salen a la red (DE-12, correcto), y la premisa entró a la spec como hecho, no como
supuesto (pariente de FA-48: la premisa se mide antes de construir).
**Solución aplicada:** `USER_AGENT` declara «Windows NT 10.0; Win64; x64» (PR #76); con el cambio la descarga de Yahoo
desde el PC terminó en verde (786 archivos). La medición cruzó 12 pedidos (sistema × versión de Chrome; protocolo,
cabeceras y fechas no cambian nada).
**Prevención futura:** dos tests sin red fijan el hallazgo (`http.test.ts` línea 111, `yahoo.test.ts` línea 264) y el
comentario de la constante guarda la medición. Al buzón de la fábrica: `yahoo/user-agent-linux-429` y
`factory/premisa-externa-sin-medir` (que la recepción marque como supuesto toda causa externa sin evidencia y, si se
mide en un minuto desde el PC, medirla antes de la spec).

### 2026-12-16 — La corrida ya pasa Yahoo desde Actions y se traba en FRED; el mensaje de «descargar» mandó el diagnóstico por una pista falsa
**Contexto:** primera corrida completa (49880377423, disparo manual en `dev`) después de que el PR #76 arreglara el
User-Agent. Yahoo bajó las 3 series sin 429 desde el runner; la corrida murió 5 minutos después en FRED. Sesión en el
PC del responsable (captura `.fabrica/sesiones/2026-12-16-corrida-fred-y-mensaje.json`, PR #78). Se estrenaron los
caminos de descarga que nunca habían corrido: fred 1028 archivos, binance 444, bitstamp 6, y `verificar-datos` calza
2264 archivos con el manifiesto. Dukascopy y `velas` quedaron sin probar (necesitan paquetes no instalados en el PC).
**Inconveniente:** (1) «descargar: yahoo al día (data/manifest.json)» a los 5 s se leyó como «no bajó nada» y llevó a
sospechar un segundo defecto que no existía (sí había 786 archivos); (2) «GET …fredgraph.csv?id=DTWEXBGS: error de red
(fetch failed) tras 4 intentos» en Actions, mientras desde el PC la misma URL responde 200 en 9,5 s.
**Causa raíz:** (1) el mensaje era una constante del wrapper de la orden en `packages/backtest/src/cli.ts`, no un
informe de lo que pasó; (2) no confirmada: es un fallo de conexión, no un código HTTP (no es el User-Agent); candidatas,
FRED corta conexiones desde IP de datacenter o estuvo caído en esa ventana.
**Solución aplicada:** (1) el mensaje cuenta las entradas de la fuente en el manifiesto («yahoo listo · 786
archivo(s)», PR #77, `cli.ts` línea 47); (2) ninguna todavía: no se tocó el código de FRED.
**Prevención futura:** (1) un mensaje de éxito de una orden que mueve datos dice cuántos; issue pedido
`proyecto/mensaje-exito-sin-cantidad` para fijarlo con un test (hoy no hay test de `cli.ts`); (2) antes de tocar los
reintentos de FRED, medir si el bloqueo es estable volviendo a lanzar la corrida (el disparo es de Sergio); al buzón de
la fábrica: `fred/inalcanzable-desde-actions`.

### 2026-12-17 — La semilla pasó de una fuente a varias; el contenedor de la nube arrancó 51 commits atrás de dev y el archivo a tocar no existía
**Contexto:** sesión en la nube para ampliar `packages/backtest/src/datos/semilla.ts` de una sola fuente (yahoo) a
varias, con `todas` como atajo, porque FRED no se alcanza desde el runner de GitHub (corridas 49880377423 y
49940654825) y sembrar desde el PC es la única salida. PR #82, mergeado a `dev` con el gate completo en verde (captura
`.fabrica/sesiones/2026-12-17-semilla-multifuente.json`). Desenlace (corrida 50334087490, 18-dic): la semilla sembró
2264 archivos, yahoo y fred quedaron listos sin tocar la red de FRED y la corrida duró 40 minutos en vez de 5; se
detuvo en dukascopy con un 403 del WAF, la primera vez que ese camino llega a correr en este proyecto.
**Inconveniente:** (1) el contenedor arrancó en el merge del PR #63 mientras `origin/dev` iba en el #79: el archivo que
el encargo mandaba tocar no estaba en el disco y un `grep` de «semilla» solo halló la semilla de azar y la SQL;
(2) al probar `todas`, inyectar `fetch` no cortaba la red de dukascopy.
**Causa raíz:** (1) la rama de trabajo se creó desde un `dev` viejo y nada en el arranque mide la distancia (el hook
`remoto-al-dia` deja el remoto al día, pero no mueve ni compara la rama); (2) `dukascopy.ts` usa su propio cliente
(`await import('dukascopy-node')`) y del contexto solo toma `ctx.red.sleep`.
**Solución aplicada:** (1) `git rev-list --count HEAD..origin/dev` (51), `git ls-tree` para confirmar el archivo en
`dev` y rama nueva desde `origin/dev` antes de escribir; (2) `vi.mock('dukascopy-node', …)` en el test de la semilla,
como ya hace `dukascopy.test.ts` (22 tests en verde, sin red).
**Prevención futura:** (1) medir la distancia a `origin/dev` antes del primer `cat` o `grep` y no dar por falso un
encargo sin mirar `origin/dev`; la lección no viajó al buzón de la fábrica porque su captura trae un alcance inválido
(«fabrica» en vez de `factory`, línea 39); (2) toda fuente nueva con librería propia necesita su doble de módulo
(firma `tests/libreria-con-red-propia`, en bitácora).
**Nota del barrido (18-dic-2026):** la batería ciega de hoy (0,818) corrió sobre el mismo árbol viejo (merge del PR
#63, 66 commits atrás de `dev`): solo 22 de las 24 preguntas y el brain del 12-dic. Segunda vez que una rama atrasada
de `dev` engaña a un agente de la nube.

### 2026-12-18 — RO-01: la corrida del backtest se reanuda desde donde quedó; los eventos macro siguen sin respaldo
**Contexto:** sesión en la nube que vigiló la corrida 50346043229 (murió en los eventos macro tras 2 h 16 min) y, a
pedido de Sergio, escribió RO-01 (`docs/brain/reglas/corrida.md`), ADR-005 y su implementación en
`packages/backtest/src/corrida/` (PR #86, captura `.fabrica/sesiones/2026-12-18-corrida-reanudable.json`). Después,
el PR #87 agregó `pnpm backtest eventos` para rehacer solo ese paso.
**Inconveniente:** (1) el primer diseño de las marcas de bloque comparaba solo la huella del pre-registro; (2) la
primera invalidación borraba las marcas de todos los bloques «que vienen después», también la de `prueba`;
(3) la sesión no pudo crear los issues que ella misma detectó; (4) la corrida murió en `velas`: el BLS respondió 403 al
runner y `fomc.csv` no pasó la validación (2020: 7 de 8 reuniones).
**Causa raíz:** (1) RN-25 habla de parámetros pre-registrados y se tomó como la única huella del «mismo trabajo»;
(2) se confundió el orden de RN-26 con el grafo de dependencias de los bloques; (3) DF-008 deja la API de GitHub en
solo lectura salvo abrir y etiquetar el PR; (4) RT-12 no nombra al Fed ni al BLS y los `packages/backtest/events/*.csv`
del repo tienen solo el encabezado.
**Solución aplicada:** (1) tres huellas en la marca (pre-registro, código que decide los números y manifiesto de
datos); (2) mapa explícito de dependientes en `corrida/orquestar.ts`, con dos tests (112 tests en verde); (3) las
revisiones se corrieron con los agentes dentro de la sesión y los issues quedaron redactados para Sergio; (4) ninguna
todavía: `pnpm backtest eventos` (PR #87) acota el diagnóstico a ese paso.
**Prevención futura:** (1) y (2) quedaron en RO-01 (alias `corrida/reuso-tres-huellas` y
`corrida/invalidar-dependientes` de la lección `corrida/ro-01`); (3) al buzón de la fábrica:
`fabrica/sesion-no-crea-issues`; (4) el dato fechado está en `docs/brain/reglas/comandos.md` (verificado 2026-12-18);
los tres CSV se llenan desde el PC de Sergio con `pnpm backtest eventos` (firma `datos/eventos-macro-sin-respaldo`, en
bitácora).
**Nota del barrido (19-dic-2026):** la batería ciega de hoy (0,818, igual que ayer) volvió a correr sobre el árbol del
merge del PR #63, 77 commits atrás de `dev`: 22 de las 24 preguntas y sin RO-01. Tercera vez que una rama atrasada
engaña a un agente de la nube; el puntaje no mide el brain actual.

### 2026-12-19 — El FOMC no era falta de datos: era el lector
**Contexto:** sesión en la nube (PR #88, captura `.fabrica/sesiones/2026-12-19-eventos-lectores.json`): dos expertos
revisaron por separado por qué la corrida 50346043229 murió en «velas» (uno el camino de obtención, otro el lector de
páginas) y coincidieron en el diagnóstico.
**Inconveniente:** (1) se dio por hecho que no se alcanzaban las páginas del Fed, cuando las 23 respondieron 200 y
falló un solo año de 22; (2) las acciones de emergencia del FOMC («Conference Call») desaparecían del CSV sin rastro;
(3) el 403 del archivo del BLS cortaba la orden antes de pedir el calendario; (4) desde la nube no se alcanza el Fed,
el BLS ni FRED, y los artefactos de Actions bajan vacíos (el almacenamiento donde viven también está bloqueado).
**Causa raíz:** (1) el mismo paso informa «no se pudo bajar» y «se bajó pero no valida», y el mensaje del respaldo
vacío («0 de N» en todos los años) tapaba el único año real que faltaba («2020 (7 de 8)»); (2) el lector reconocía una
sola forma de título y descartaba lo demás en silencio; (3) las dos páginas del BLS se pedían encadenadas; (4) la red
de la sesión solo deja GitHub y los registros de paquetes, y pedir que se abran queda negado (AM9).
**Solución aplicada:** (1) leer el mensaje de validación antes de buscar otra vía de red; (2) más formas de título y
`titulosNoReconocidos` en el log; (3) cada página del BLS por separado, se falla solo si ninguna sirvió; (4) el
diagnóstico se cierra por el log de la corrida (38 tests de `src/eventos/` en verde).
**Prevención futura:** (1) el paso imprime cuántas filas trajo cada página (firma `eventos/mensaje-de-validacion-vs-red`,
en bitácora); (2) y (3) tests en `fed.test.ts` y del BLS, y al buzón de la fábrica (`eventos/descarte-silencioso-del-lector`,
`eventos/dos-fuentes-no-una-cadena`); (4) el dato fechado ya está en `docs/brain/reglas/comandos.md` (verificado
2026-12-19) y viaja al buzón (`nube/sin-fuentes-macro-ni-artefactos`). Corrige la lectura del 18-dic: la corrida no
murió por falta de fuentes del Fed sino por un año corto (2020 tuvo una reunión cancelada) y por el 403 del BLS.

### 2026-12-21 — Los eventos macro bajados desde el PC: ruta de Windows y los títulos reales del FOMC 2020
**Contexto:** sesión local que siguió a los PR #88 y #90 (captura `.fabrica/sesiones/2026-12-21-eventos-desde-el-pc.json`).
Sergio mergeó el #90 y tocaba correr `node scripts/producto/bajar-eventos.mjs` en su PC, el único lugar donde el BLS
responde.
**Inconveniente:** (1) el script falló los tres eventos con `ENOENT` en un `mkdir` de una ruta con la unidad repetida
(`C:\C:\…`), antes de salir a la red; (2) tras el PR #88, 2020 seguía en «7 de 8»: los títulos reales del Fed ponen el
paréntesis antes de «Meeting» y los tests cubrían la forma al revés; (3) si una reunión cancelada debe quedar en el
CSV quedó abierta dos sesiones seguidas.
**Causa raíz:** (1) la ruta salía de `new URL(...).pathname`, inocuo en Linux (nube y CI) pero no en Windows, el único
destino real del script; (2) desde la nube no se alcanza el Fed, así que la forma del título se supuso en vez de
leerse; (3) se trató como decisión bloqueante aunque RF-04 («todas las reuniones») y el propósito del veto RN-13 daban
el criterio.
**Solución aplicada:** (1) `fileURLToPath(new URL(…, import.meta.url))`, y la prueba del script copia con `cpSync` y
escribe con `writeFileSync` para correr también en Windows; (2) el lector acepta el paréntesis a cualquier lado y cada
título real tiene su caso en `fed.test.ts`; (3) Spec v1.2.2: la cancelada no da fila, la de emergencia sí, y la
cancelada queda nombrada en el log (pendiente de confirmación de Sergio).
**Prevención futura:** (1) la prueba exige `fileURLToPath` y prohíbe `.pathname` en el script; al buzón de la fábrica
(`node/url-pathname-en-windows`); (2) lo que el log nombra como «no entendido» entra como caso literal antes de tocar
el regex (firma `eventos/forma-del-titulo-supuesta`, en bitácora; segunda vuelta del lector del Fed tras
`eventos/descarte-silencioso-del-lector`); (3) en bitácora (`metodologia/supuesto-en-vez-de-pregunta`). Los ítems 2
y 3 de la captura traen un alcance fuera del esquema («proyecto:backtest», líneas 40 y 57) y el 3 no trae evidencia
(línea 59): se leen como `proyecto` y no viajan.
**Nota del barrido (21-dic-2026):** la batería ciega de hoy (0,818, igual que el 19) respondió 22 de las 24 preguntas
(faltan BC-29 y BC-30): cuarta vez que corre sobre un árbol que no es el `dev` actual.

### 2026-12-21 — El brain:check del PC estaba ciego: 262 errores, todos de worktrees
**Contexto:** sesión local en paralelo a otra que auditaba la corrida (captura
`.fabrica/sesiones/2026-12-21-brain-check-ciego.json`). Al verificar el brain tras un cambio salieron 262 errores que
no eran del cambio.
**Inconveniente:** (1) `pnpm brain:check` en el PC dio 262 errores `[enlace]`, todos bajo `.claude/worktrees/*`; en el CI
pasa siempre porque el checkout es limpio; (2) bajo ese ruido quedaba tapado un aviso real: el dato del entorno del PC
(«no hay Python») estaba vencido 34 días y era falso.
**Causa raíz:** (1) el verificador recorre `.claude/worktrees/**` y la excepción del núcleo de la llave de tanda está
escrita contra la ruta literal `.claude/hooks/CLAUDE.md`, así que la copia de un worktree no la toma; (2) el dato se
escribió el 17-nov-2026 y nadie lo reverificó al vencer.
**Solución aplicada:** (1) sacados los 7 worktrees abandonados (sin cambios pendientes, ya en `dev`); el arreglo de fondo
quedó pedido a la fábrica (smorales-ia/fabrica#60); (2) reverificado en vivo uno por uno y re-estampado en
`docs/brain/reglas/comandos.md` y `docs/brain/ambientes.md` (Python 3.14, solo como `python`).
**Prevención futura:** (1) el verificador tiene que dar el mismo resultado sin importar cuántas sesiones haya abiertas:
al buzón de la fábrica (`brain/verificador-recorre-worktrees`); (2) un dato vencido se reverifica en vivo, no se
re-estampa (firma `brain/dato-de-entorno-vencido`, en bitácora; ya lo pide `docs/brain/reglas/README.md:42`). Los dos
ítems traen un alcance fuera del esquema («fabrica», línea 22, y «proyecto:radar», línea 39): se leen como `factory` y
`proyecto`.

### 2026-12-21 — Dónde corre cada cosa: la corrida en Actions, el dato bloqueado en el PC, el arreglo en una sesión (RO-02)
**Contexto:** Sergio preguntó dónde conviene correr el backtest —nube o PC, con fábrica o sin ella— y pidió dejarlo
como regla (captura `.fabrica/sesiones/2026-12-21-donde-corre-cada-cosa.json`).
**Inconveniente:** (1) la pregunta volvió a hacerse con el backtest ya construido entero (línea 24); (2) el heredoc de
terminal que escribía la regla quedó bloqueado por el guardia de comandos, porque el texto nombraba los comandos de
disparo de un workflow (línea 42).
**Causa raíz:** (1) RT-12, FA-46 y el disparo del workflow estaban escritos por separado y ninguno decía lo que resulta
de juntarlos (línea 25); (2) el guardia lee el texto entero del comando y no distingue ejecutar de citar (línea 43).
**Solución aplicada:** (1) RO-02 en `docs/brain/reglas/corrida.md` con los tres lugares y por qué no se intercambian, y
la fila del backtest en `docs/brain/INDICE.md` la nombra; (2) la regla se escribió con el editor y describe el disparo
en palabras.
**Prevención futura:** (1) la firma de la captura (`brain/regla-repartida-sin-conclusion`) queda como alias de la
lección de RO-02 (`corrida/ro-02`); (2) FA-135 (`.claude/skills/fabrica/referencia.md:145`) ya pedía escribir archivos
con Write o Edit, nunca con un heredoc: se cuenta como segunda fuga de su lección (`fabrica/ro-135`; la firma de la
captura, `guardia/comando-citado-en-documentacion`, queda como alias), aunque la captura la marca sin fuga. Pariente de
`factory/guardia-texto-leido-como-orden`, ya enviada a la fábrica: no viaja de nuevo.

### 2026-12-22 — La batería ciega mide el brain de `main`, no el de `dev`
**Contexto:** barrido completo del bibliotecario con la batería del 22-dic (puntaje 0,955; `.fabrica/metricas/bateria-2026-12-22.json`).
**Inconveniente:** (1) la batería se respondió con el repo en `main` (58c0098, 12-dic), 115 commits detrás de `dev`:
trae 22 preguntas y `dev` tiene 24 (BC-29 y BC-30 entraron el 16-dic, commit 98abe48), y BC-01, BC-02 y BC-08 citan la
Spec v1.2.1, que en `dev` ya es la v1.2.2. Las baterías del 16, 18, 19 y 21-dic también traen 22: la subida de 0,818 a
0,955 no mide los cambios del brain de esos días. (2) BC-08 falló en las 14 baterías guardadas; en 13, por «no cita una
fuente esperada», aunque la respuesta es correcta y cita la Spec (RT-01) y ADR-002, que mandan más que la skill.
**Causa raíz:** (1) el paso «BARRIDO completo» de `.claude/skills/fabrica/reanudador.md:140-148` no dice en qué rama
se responde la batería; (2) `fuente_esperada` de BC-08 (`docs/brain/pruebas/bateria-ciega.json:15`) solo acepta
`.claude/skills/stack-app/SKILL.md`.
**Solución aplicada:** el puntaje se guardó tal cual y el PR del registro avisa que mide `main`; BC-08 va como propuesta
al carril reglas (sumar ADR-002 y `docs/brain/INDICE.md` a sus fuentes, como BC-07).
**Prevención futura:** (1) lección de la fábrica `factory/bateria-en-rama-de-produccion`, en captura: no viaja al buzón
hasta que una sesión la capture con síntoma, causa y prevención; (2) `brain/bateria-fuente-esperada-estrecha`, en la
propuesta de reglas.

### 2026-12-23 — La batería baja a 0,864 sin que el brain cambie
**Contexto:** barrido completo del bibliotecario con la batería del 23-dic (`.fabrica/metricas/bateria-2026-12-23.json`).
**Inconveniente:** (1) el puntaje bajó de 0,955 a 0,864 (fábrica de 1 a 0,6): fallan BC-08, BC-11 y BC-15, las tres por
«no cita una fuente esperada»; (2) la batería trae otra vez 22 preguntas, así que se respondió en `main` (58c0098, sin
cambios desde el 12-dic) y no en `dev` (24 preguntas).
**Causa raíz:** (1) como `main` no cambió entre las dos baterías, la caída no la causó un cambio del brain: es la
variación del respondedor con fuentes esperadas estrechas; BC-11 (`docs/brain/pruebas/bateria-ciega.json`) espera
`docs/brain/reglas/fabrica.md`, que no existe, mientras `docs/brain/INDICE.md:33` manda FA-150 a `.fabrica/brain/reglas.md`;
(2) la misma de ayer (`.claude/skills/fabrica/reanudador.md:140-148`).
**Solución aplicada:** el puntaje se guardó tal cual y no se propone revertir nada. El arreglo de las fuentes de BC-08,
BC-11 y BC-15 sigue pendiente: la rama `fabrica/aprendizajes` choca con `dev` en `docs/brain/reglas/comandos.md` por el
commit efe8cfd del PR #95, que se cerró sin mergear.
**Prevención futura:** `brain/bateria-fuente-esperada-estrecha` suma la segunda ocurrencia;
`factory/bateria-en-rama-de-produccion` suma la segunda y sigue en captura hasta que una sesión la capture.

### 2026-12-24 — Cuatro palancas aprobadas por Sergio y tres chocaban con reglas firmadas: la recomendación se contrasta antes de ofrecerla
**Contexto:** tras la Puerta 1 con E5, Sergio pidió al equipo cómo encontrar una estrategia mejor; se le ofrecieron
cuatro decisiones y respondió «Todas». Al convertirlas en tareas aparecieron los choques (captura de sesión
`.fabrica/sesiones/2026-12-24-recomendacion-sin-contraste.json`).
**Inconveniente:** (1) E6 (cambio de mes en índices), ampliar el universo de E5 y revisar el tope de posiciones se
ofrecieron sin contrastarlas: E6 tiene dos índices y RN-28 y RN-30 piden tres activos con PF ≥ 1; los activos no
vistos ya corrieron sobre todo su histórico (RN-24); el tope de 3 posiciones es la regla 5 de §1.5. (2) De las tres
combinaciones activas tras la Puerta 1, dos dependen de reglas de la Spec que el backtest no aplica: EUR/USD con
`activo_v1: false` (D-02, `packages/backtest/config/instruments.yaml:75`) y BTC 4h con RT-11 y RN-05.
**Causa raíz:** (1) la recomendación se armó desde la estadística y la literatura, sin pasar cada palanca por
`packages/backtest/config/criteria.yaml` (líneas 5, 6, 27 y 36), `instruments.yaml` y §1.5; (2) `activo_v1` y RN-05
están escritos, pero ningún código de `packages/*/src` los lee: la decisión automática solo mira RN-28 a RN-30.
**Solución aplicada:** Spec v1.2.9 y ADR-016 (cada decisión con su regla previa; lo que falta, como pendientes D-13 a
D-16); Spec §3.6 nueva con las combinaciones activas y el pendiente de cada una. A Sergio se le dijo cuál de las cuatro
sí se podía lanzar y por qué las otras tres necesitan otra respuesta.
**Prevención futura:** (1) `producto/recomendacion-sin-contrastar-criterios`, en bitácora: la lección ya está en
`docs/brain/decisiones/ADR-016-despues-de-la-puerta-1.md:55`; sube a RO de `docs/brain/reglas/corrida.md` si se
repite; (2) `producto/regla-escrita-que-ningun-codigo-lee`, issue pedido (AA7) para un test que avise si una clave de
`instruments.yaml` no la lee ningún código.

### 2026-12-25 — #134 (RF-14): los fixtures de E5 se generan con una plantilla de workflow; un `git add` de una carpeta que no existe costó la vuelta
**Contexto:** barrido completo con la tarea #134 (subórden `corrida fixtures` y plantilla
`packages/backtest/ci/backtest-fixtures.yml`, que una sesión copia a `.github/workflows/` con tu OK; cerrada el
25-dic-2026). `recolectar-senales.mjs tarea 134`: 2 vueltas (1 extra), gate verde las dos veces, 2 hallazgos bajos,
riesgo medio (por juicio), auditoría PASA, 16 capturas válidas, 31 ítems, 4 lecturas sin encontrar, 0 fugas; 52 min y
1 relanzamiento del redactor-spec.
**Inconveniente:** (1) el paso que abre el PR hacía `git add --` de `packages/backtest/fixtures/`, que no existe en el
repo: bajo `set -euo pipefail` git sale en 128 y el caso «sin cambios, verde sin PR» quedaba en rojo (motivo de la
vuelta del aprobador); (2) el comentario «no escribe nada en el bucket» omitía la subida heredada del paso de datos
(`datos-mercado.ts`, línea 180); (3) el test C3 afirma «solo GET» con dobles de las órdenes hijas, así que no prueba
lo que hacen `correr` y `fixtures` de verdad; (4) el chequeo FA-137 de `estado.mjs avanzar` rechazó la spec por un
«git diff» que era texto buscado dentro del YAML, no un comando; (5) `riesgo.mjs` volvió a dar «bajo» a una plantilla
de workflow con permisos de escritura y secretos (tercera tarea con el mismo juicio).
**Causa raíz:** (1) git trata un pathspec sin coincidencias como error fatal y el test del workflow solo miraba el
texto del `run`; (2) la subórden reusa `firmaYDatos` sin revisar las ramas de ese paso; (3) el orquestador llama a
otras órdenes por `ejecutar` y el test no las ve; (4) el chequeo de FA-137 no distingue un comando de un texto citado;
(5) `packages/backtest/ci/**` no está en `riesgo.reglas_proyecto` de `factory.config.json`.
**Solución aplicada:** `mkdir -p` de las dos carpetas antes del `git add` (`backtest-fixtures.yml`, línea 74) y
comentarios que nombran la escritura heredada; el revisor de seguridad leyó `matriz/correr.ts` (línea 176: solo
`prueba` abre conexión) y `equivalencia/fixtures.ts` (un GET); la spec nombró solo la opción («--cached --quiet»).
**Prevención futura:** `git/add-carpeta-inexistente` y `secretos/actions-write-alcance-por-repo` van a la fábrica por
el buzón; `tests/dobles-no-prueban-ordenes-hijas` y `comentario/promete-mas-que-el-codigo` quedan en bitácora (suben
a RO si se repiten); `factory/riesgo-workflow-fuera-de-github` espera tu clic en el issue #42; qué bloque necesita a
cuál y cuáles órdenes escriben en la base van como propuesta de índice para `docs/brain/reglas/corrida.md`. Pendiente
tuyo: copiar la plantilla a `.github/workflows/` y lanzar la corrida de fixtures.

### 2026-12-25 — La batería baja a 0,818 y otra vez se respondió con la copia de `main`
**Contexto:** barrido completo del bibliotecario con la batería del 25-dic (`.fabrica/metricas/bateria-2026-12-25.json`).
**Inconveniente:** el puntaje bajó de 0,864 a 0,818 (fábrica 0,8 · proyecto 0,824): fallan BC-02, BC-08, BC-11 y BC-12;
pasan BC-05 y BC-28, que ayer fallaban. La batería trae 22 preguntas (la de `dev` tiene 24) y las respuestas citan
la Spec v1.2.1, que es la que nombra el `CLAUDE.md` de `main`.
**Causa raíz:** el respondedor volvió a correr sobre `main` (58c0098, sin cambios del brain desde el 12-dic), así que
la caída no la causó un cambio del brain: es variación del respondedor con fuentes esperadas estrechas. BC-02 y BC-11
contestan bien pero citan la Spec y `docs/brain/INDICE.md` en vez de la skill; BC-12 omite la palabra «fixtures».
**Solución aplicada:** el puntaje se guardó tal cual y no se propone revertir nada (los commits del brain entre el 24
y el 25-dic son solo los cambios de versión de la Spec en `spec-mapa.md` e `INDICE.md`, y `main` no los tiene).
**Prevención futura:** `factory/bateria-en-rama-de-produccion` y `brain/bateria-fuente-esperada-estrecha` suman una
ocurrencia cada una.

### 2026-12-25 — #49 (RF-18): relanzar la corrida automática; la copia a `.github/` frenó la construcción
**Contexto:** barrido ligero con la tarea #49 (el bloque de la corrida manual pasa a opcional en
`packages/backtest/ci/backtest-corrida.yml`; PR 140, ya en `dev`). `recolectar-senales.mjs tarea 49`: 1 vuelta, gate
verde, 2 hallazgos bajos, riesgo alto, auditoría PASA, 54 min, sin relanzamientos, 16 ítems, 1 fuga y 1 lectura sin
encontrar. Se saltaron `00-recepcion.json`, `01-redactor-spec.json` (un resumen pasa de 200 caracteres) y
`04-probador-gate-vuelta1.json` (sin ítems).
**Inconveniente:** (1) como `.github/workflows/backtest-corrida.yml` ya existe, el caso C26 de `workflow.test.ts`
(copia idéntica) quedó rojo y la construcción cerró BLOQUEADA hasta que una sesión hizo la copia con tu OK; (2) ese OK
quedó solo como texto en `estado.json`: ni el revisor de seguridad ni el auditor ciego pudieron verlo en GitHub ni en
el commit de la copia; (3) el revisor de seguridad usó `sed` para filtrar una salida y el candado lo bloqueó (FA-135);
(4) la verificación CE3 imprime «sin errores» pegado a un aviso de tamaño y se lee como error.
**Causa raíz:** (1) la fábrica no escribe `.github/` y el test de copia no tiene un modo «copia pendiente»; (2) el
desbloqueo anota el arreglo pero no pide dónde está el OK; (3) regla de la fábrica que ya existía y no se aplicó;
(4) el formato de salida de `alcance.mjs`.
**Solución aplicada:** la copia la hizo una sesión (commit de la rama de #49) y `cmp` de las dos copias dio 0; el
revisor cambió `sed` por `--format` de git; el aprobador dejó las dos bajas como deuda.
**Prevención futura:** `tests/input-opcional-valor-vacio`, `factory/desbloqueo-ok-sin-enlace` y
`factory/alcance-ce3-avisos-mezclados` van a la fábrica por el buzón; `factory/candado-github-fuente-en-paquete` suma
su tercera tarea y el aviso de C26 va como propuesta de índice (carril reglas).

### 2026-12-26 — #132 (Tanda 2, IF-02): el radar en vivo se construyó en 10 bloques; la auditoría falla solo por el alcance
**Contexto:** barrido completo con la tarea #132 (tanda RF-20…RF-39 + INT-1; PR 141, ya en `dev`; RF-28 y RF-39 quedaron
BLOQUEADAS en la fase specs). `recolectar-senales.mjs tarea 132`: 2 vueltas (1 extra), 14 gates verdes y 1 rojo,
7 pedidos de otra vuelta del aprobador entre los bloques, riesgo alto, auditoría FALLA, 676 min, 112 capturas válidas,
318 ítems, 11 fugas marcadas y 82 lecturas sin encontrar. Se saltaron `03-constructor-bloque4-vuelta1.json` (una firma
con mayúscula) y `06-aprobador-bloque7-vuelta2.json` (ítem sin evidencia ni severidad).
**Inconveniente:** (1) las specs escritas en paralelo chocaron: dos con la migración 0021, contratos distintos del mismo
módulo y criterios «el diff no toca X» que otra RF de la tanda sí toca (RF-32 C21 y RF-34 C17 fallaron); (2) tres veces
un pgTAP de un bloque cerrado (0012, 0013) se rompió con un trigger, una semilla o un índice único de un bloque posterior
(vueltas de los bloques 4, 8 y 10); (3) una regla de riesgo leída de `parametros` quedaba apagada si faltaba la clave y
las RPC aceptaban NaN (vueltas de los bloques 1 y 2); (4) detectar leía de `combinaciones.params` datos que con la base
real no están, y el mock traía de más (vuelta del bloque 2); (5) en React 19 la Regla D permitía doble envío dentro de
`<form action>`, el toast de éxito se perdía al desmontar y un fallo de red no mostraba el mensaje canónico (vueltas 2 y
3 del bloque 8); (6) un test de IF-01 que prohibía `.rpc(` en todo el dashboard puso el gate en rojo al llegar IF-02;
(7) `deno check` sin `--config` reescribió `package.json` y dejó un `deno.lock` suelto; (8) la auditoría falla por seis
archivos fuera de las tablas «Archivos a tocar» (cuatro migraciones renumeradas y dos que ninguna spec nombra).
**Causa raíz:** cada spec de la tanda mira solo su §4 y el humo de cada bloque solo sus propios pgTAP; las reglas de
riesgo se escribieron «rechazar si supera», que con un dato ausente o NaN nunca supera; React 19 envuelve la acción del
formulario en una transición; el test de IF-01 barría carpetas y no su interfaz; el aviso del aprobador «lo cierra
INT-1» no cambió la §4 de INT-1.
**Solución aplicada:** cada bloque volvió con su arreglo (guardas finitas y `clusters_de` en cerrado, mock armado desde
`subir.ts`, `onSubmit` + `startTransition`, toast dentro de la acción, conteos de pgTAP por su propia fila, test de
IF-01 acotado a la consola); el gate ahora corre las pruebas de `supabase/functions` y `scripts/n8n`; Sergio respondió
las 96 preguntas en la Spec v1.2.12 §4.6 (ADR-017).
**Prevención futura:** van a la fábrica por el buzón 19 lecciones de fábrica y de plataforma (las de React, Deno,
pgTAP, Edge Functions y la tanda); dos RO nuevas van al PR de reglas (barrido de ausencia por interfaz y regla de riesgo
en cerrado), más una tercera por repetición (`grep` de un criterio que mira comentarios, #7 y #132); se pidieron tres
issues a código (carpetas de prueba fuera del gate, reglas de riesgo del proyecto, `"lock": false` en `detectar`).

### 2026-12-26 — La Tanda 2 partió a construir antes de que llegaran las respuestas, y los dos bloques parciales no se podían reabrir
**Contexto:** sesión `2026-12-25-respuestas-despues-de-la-senal` (captura en `dev`). Tras la fase «solo specs» de la
tanda 132 (96 preguntas y dos specs BLOQUEADAS, RF-28 y RF-39), Sergio pidió al equipo las respuestas. La señal de la
tanda se le dio antes de tenerlas escritas. La tanda cerró con 8 bloques listos y 2 PARCIAL; las respuestas quedaron en
la Spec v1.2.12 §4.6 y en ADR-017.
**Inconveniente:** (1) la construcción partió con los supuestos de las specs porque la señal se nombró junto con un
paso que todavía no existía; (2) ADR-017 prometía «reabrir» los bloques 5 y 9, y `estado.mjs reabrir` los rechaza;
(3) la sesión puso una etiqueta en GitHub que después no pudo quitar; (4) cuatro workflows de la fábrica con
`pull_request_target` terminan en `startup_failure` (causa sin investigar); (5) `pnpm test:hooks` tarda unos 7 minutos
y en primer plano se corta sin el conteo.
**Solución aplicada:** la tanda no se reempezó (ADR-017, con su actualización fechada: los dos bloques se resuelven fuera
de la tanda); RF-39 entró por PR aparte; `test:hooks` se relanzó en segundo plano.
**Prevención futura:** (1), (2) y (3) van a la fábrica por el buzón; (4) espera que alguien mire la causa (va a tus
dudas); (5) suma una ocurrencia a `gate/tiempo-test-hooks`.

### 2026-12-26 — El primer despliegue de la Tanda 2 aplicó las migraciones y no pudo publicar las Edge Functions
**Contexto:** sesión `2026-12-25-token-sin-permiso-de-funciones` (captura en `dev`). Al fusionar la Tanda 2 a dev,
`supabase-deploy` aplicó las migraciones 0012 a 0022 en iapro-dev y falló en el paso de las Edge Functions, que hasta
ese día no existían.
**Inconveniente:** «Aplicar las migraciones» quedó en verde y «Desplegar Edge Functions» en rojo con un 403 por falta
del permiso `edge_functions_write`; las tareas de pg_cron ya creadas llaman a funciones que no están publicadas.
**Causa raíz:** el token del environment `dev` se creó cuando el repo solo tenía migraciones, con permisos acotados a la
base; el paso de las funciones nunca había corrido de verdad porque la carpeta estaba vacía.
**Solución aplicada:** la arregla Sergio (es un secreto): token nuevo con permiso de escritura de Edge Functions, en
el gestor de secretos y en el environment `dev`, y «Re-run failed jobs».
**Prevención futura:** `docs/brain/supabase.md` (§environments, paso 1) dice ahora qué permiso necesita el token; la
lección va a la fábrica por el buzón (`supabase/token-sin-permiso-de-edge-functions`).

### 2026-12-29 — RF-28: una spec de tarea congelada hizo preguntar algo ya respondido
**Contexto:** sesión `2026-12-29-rf28-umbral-pausa` (captura en `dev`). Sesión del PC. Sergio pidió que un equipo de
expertos determinara la respuesta óptima a las cuatro preguntas del bloque 5 de la tarea 132 (RF-28, regla de pausa
mensual). Terminó en la Spec v1.2.14 (PR 149).
**Inconveniente:** (1) las cuatro preguntas de RF-28 se le llevaron a Sergio como pendientes, aunque ya estaban
respondidas desde el 25-dic-2026 en la Spec §4.6; (2) RN-46, como quedó escrita, casi nunca podía proponer pausa;
(3) el cálculo contrafactual de RF-28 iba a usar `hi` y `lo` del aviso como máximo y mínimo de la vela.
**Causa raíz:** (1) `.fabrica/tareas/132/01-spec-RF-28.md` se escribió en la fase «solo specs» y no se rehízo al
llegar las respuestas: conserva el encabezado BLOQUEADO y cita la pausa con su número viejo (RN-43, hoy RN-46);
(2) la regla se escribió sin cruzarla con la escalera de RN-02 ni con el ritmo real de operaciones de E5;
(3) `pine/e5_radar.pine` (líneas 33-36): en una vela con señal, `hi` o `lo` traen el nivel roto, no el extremo de la vela.
**Solución aplicada:** (1) se comprobó la pregunta contra la Spec vigente (§4.6 manda sobre la spec de la tarea);
(2) Sergio acotó el umbral al rango 3 %–8 % (Spec v1.2.14); (3) las velas con señal quedan fuera del cálculo
contrafactual (Spec §4.6).
**Prevención futura:** (1) antes de mostrar una spec de tarea como BLOQUEADA, mirar §4.6 de la Spec vigente
(`fabrica/spec-tarea-bloqueada-ya-respondida`, con fuga: la Spec ya lo decía); (2) al especificar una regla de
vigilancia, revisar que su umbral quede bajo el punto donde otra regla ya frena y cada cuánto se dispararía
(`spec/regla-de-vigilancia-inerte`); (3) leer el Pine antes de usar `eventos_webhook` como serie de velas
(`radar/pine-hi-lo-nivel-roto`; la prueba entra con la construcción de RF-28). La captura trae un alcance fuera del
esquema («proyecto:asistente_trading» en vez de `proyecto`): se leyó como `proyecto` y nada viaja al buzón.

### 2027-01-01 — #152 (Tanda 3, IF-02): los ajustes del radar en 7 bloques; la paridad con el backtest costó tres vueltas
**Contexto:** barrido completo con la tarea #152 (ajustes del radar tras las respuestas de la fase specs: RF-20, RF-21,
RF-23, RF-24, RF-26 a RF-34, RF-36, RF-37 e INT-1; PR 155, ya en `dev`). `recolectar-senales.mjs tarea 152`: 1 vuelta,
12 gates verdes y 2 rojos, 7 pedidos de otra vuelta del aprobador entre los bloques, riesgo alto, auditoría FALLA,
543 min, director sin relanzamientos, 108 capturas válidas, 221 ítems, 1 fuga y 21 lecturas sin encontrar. Se
saltaron cinco capturas del probador-gate (cuatro sin «issue» y `04-probador-gate-bloque2-vuelta3.json` con lecturas vacías).
**Inconveniente:** (1) lo que el radar calcula en vivo se desvió tres veces de lo que simula el backtest: la vela de
llenado de 4h por calendario, el guardián que volvía a avisar cada día con un BE que subía y una paridad del Pine que
fallaba en las primeras filas del CSV (vueltas de los bloques 2, 3 y 5); (2) las specs de la fase «solo specs»
reservaron otra vez el mismo número de migración (0025 en RF-24 y RF-29) y CE1 falló bloque tras bloque por el
renumerado que las propias specs autorizaban; (3) un valor nuevo o cambiado sin repasar quién lo lee (`no_llenada` en
detectar, la vigencia de 4h en la regla del viernes); (4) el prompt del informe pedía copiar cifras que la vista entrega
sin redondear; (5) 50 criterios pgTAP quedaron sin verificar en la auditoría porque el job corre solo con el PR abierto;
(6) el ámbar `#D97706` como texto chico no llega al contraste AA; (7) la skill `plataforma-automatizacion` prohíbe que
n8n llame a Claude, pero la Spec diseña `RD-informe` con Claude Batch.
**Causa raíz:** (1) las specs pedían «la misma regla» sin decir contra qué vela ni durante cuánto tiempo se compara;
(2) cada spec de la tanda mira solo su §4; (3) las specs no listan quién más lee el valor que cambian; (4) el prompt
confiaba en la base para el formato; (5) `supabase-test.yml` solo corre en `pull_request`; (6) la paleta de §8.1 no
distingue texto de icono; (7) la skill se escribió antes de §9.2.
**Solución aplicada:** cada bloque volvió con su arreglo (vela real siguiente, BE fijado en el primer toque, tramo
saltado si no hay historia, el prompt fija los decimales de cada cifra); el director arrastró el CE1 hasta la auditoría; los pgTAP
pasaron en el PR.
**Prevención futura:** tres RO nuevas van al PR de reglas (paridad backtest/radar, ámbar solo en icono o borde, cifras
que Claude cita con su precisión escrita) y la skill se alinea con la Spec; nueve lecciones de fábrica y de plataforma van al buzón
(el redactor sin terminal, fixtures vecinos sin el campo nuevo, esperados sin calcular, descartes sin dueño, el jsCode de
n8n, entre otras); se piden dos issues a código (tipos de las pruebas de las Edge Functions y el hash de cada prompt
atado a su texto) y dos decisiones tuyas (24 preguntas abiertas de la Tanda 3 y cuatro frases viejas de la Spec).

### 2027-01-01 — La batería baja a 0,818 y otra vez se respondió con la copia de `main`
**Contexto:** barrido completo del bibliotecario con la batería del 1-ene (`.fabrica/metricas/bateria-2027-01-01.json`).
**Inconveniente:** el puntaje bajó de 0,864 a 0,818 (fábrica 1 · proyecto 0,765): fallan BC-02, BC-08 y BC-10 por «no
cita una fuente esperada» y BC-12 porque no dice «fixtures». La batería trae 22 preguntas (la de `dev` tiene 28) y las
respuestas citan la Spec v1.2.1.
**Causa raíz:** el respondedor corrió sobre `main` (58c0098, sin cambios del brain desde el 12-dic); el único commit del
brain en `dev` entre el 29-dic y hoy (f388137, versión de la Spec) no está en `main`. No lo causó un cambio del brain.
**Solución aplicada:** el puntaje se guardó tal cual y no se propone revertir nada.
**Prevención futura:** `factory/bateria-en-rama-de-produccion` y `brain/bateria-fuente-esperada-estrecha` suman una
ocurrencia cada una.

### 2027-01-02 — El auto-merge no fallaba por permisos: GitHub bloquea pull_request_target en repos públicos
**Contexto:** Sesión del PC. Sergio pidió que un equipo de expertos determinara lo óptimo y avanzara solo, usando
Chrome. Se revisó por qué el auto-merge nunca corrió y por qué la fábrica no toma issues. Terminó en fabrica#74,
fabrica#75 y los issues 165 y 166 del proyecto.
**Inconveniente:** (1) el auto-merge llevaba 100 de 100 corridas en `startup_failure` y se informó una causa y un botón
equivocados; (2) los mismos workflows corren bien en la fábrica y fallan aquí; (3) se dio por resuelto que `brain:check`
dejaría de contar los worktrees con solo agregarlos al `.gitignore` (PR 164); (4) se le pidió a Sergio crear dos issues
que la sesión podía crear sola.
**Causa raíz:** (1) `gh run view` no dice la causa: está solo en la anotación de la página de la corrida (GitHub
restringe `pull_request_target` en repos públicos por defecto); (2) la fábrica es privada y esa política no aplica a
repos privados, y el vigía no mira la conclusión de las corridas; (3) `scripts/brain/verificar-brain.mjs` recorre el
disco y usa el `.gitignore` solo para validar menciones; (4) se supuso un candado que no existe:
`.claude/settings.json:20` permite `gh issue create`; lo que es de Sergio es la etiqueta de disparo.
**Solución aplicada:** el botón correcto es Settings → Actions → Policies (no General); el arreglo del verificador y
el aviso del vigía quedaron pedidos en fabrica#75 y fabrica#74; la sesión creó los issues 165 y 166 y dejó la etiqueta
para Sergio.
**Prevención futura:** (1) y (2) viajan a la fábrica por el buzón (`actions/startup-failure-en-pull-request-target`,
`factory/privada-no-ve-lo-publico`); (3) suma una ocurrencia a `brain/verificador-recorre-worktrees`, ya enviada; (4)
queda en `proyecto/permiso-supuesto-sin-comprobar`: un «no tengo permiso» se comprueba contra `.claude/settings.json`
y el guardia antes de pedírselo a Sergio. La captura trae alcances fuera del esquema («fabrica» y
«proyecto:asistente_trading») y sin `severidad` ni `confianza`: se leyeron como factory y proyecto, y las fugas
marcadas se cuentan sin fuga porque no había regla previa.

### 2027-01-02 — #48: el aviso del freno del viernes entra al gate sin tocar package.json
**Contexto:** tarea #48 (lección a código), riesgo bajo: un chequeo que avisa si el freno del viernes del motor y el
pre-registro nombran activos distintos (`scripts/producto/prereg-viernes.mjs`). 1 vuelta, gate verde a la primera,
3 hallazgos bajos, auditoría PASA, 32 minutos.
**Inconveniente:** (1) la recepción y el redactor no encontraron en el brain cómo se engancha un chequeo nuevo del
producto al gate; (2) el texto del probador en rojo manda bloquear todo `*.check.mjs`, pero el candado deja escribir
los de `scripts/producto/`; (3) el candado cortó un comando que solo leía un test suyo porque llevaba una redirección;
(4) en JS, `\b` no sirve para palabras con tilde («índices»).
**Causa raíz:** (1) `docs/brain/INDICE.md` nombra `scripts/producto/gate-paso.mjs` pero no dice que `test:hooks` ya
corre todo `scripts/producto/*.check.mjs` (`scripts/producto/test-hooks.mjs:13`); (2) `.claude/agents/probador-rojo.md`
y `.claude/hooks/candado.mjs` son de la fábrica y no dicen lo mismo; (3) y (4) límites conocidos de la herramienta.
**Solución aplicada:** el chequeo se agregó como `scripts/producto/prereg-viernes.check.mjs` sin tocar `package.json`;
la palabra entera se buscó con `\p{L}` y la bandera `u`; el comando del candado se corrió sin redirección.
**Prevención futura:** (1) va al PR de reglas: la fila del gate del índice lo dice y la batería suma una pregunta;
(2), (4) y seis lecciones más quedan en captura (de la fábrica, sin síntoma, causa y prevención completos: no viajan
todavía); (3), FA-138 y el tamaño de `revisor-ux.md` suman una ocurrencia a firmas ya enviadas; RO-05 se aplicó dos
veces sin fuga.
