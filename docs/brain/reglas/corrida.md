# Reglas · la corrida del backtest

Lo que vale para cualquier proceso largo del producto: la corrida completa del backtest (RF-18,
`.github/workflows/backtest-corrida.yml`), las descargas de datos (RF-03) y lo que venga después con la misma forma
(muchas horas, una sola pasada, un runner que se puede caer).

## Reglas

- **RO-01 · Un proceso largo que se corta sigue desde donde quedó, nunca desde cero.** Ningún paso caro se vuelve a
  hacer si ya se hizo bien: cada etapa que termina deja su resultado donde la corrida siguiente lo encuentra (el bucket
  de Storage, no un artefacto de GitHub con fecha de vencimiento), la corrida que arranca se salta lo que ya está listo
  y lo dice en el log etapa por etapa, y un resultado solo se reusa si viene del mismo trabajo: los mismos parámetros
  pre-registrados (RN-25), el mismo código que decide los números y los mismos datos.
- **RO-02 · Cada cosa corre donde corresponde: la corrida en Actions, el dato bloqueado en el PC, el arreglo en una
  sesión.** La corrida completa del backtest no se ejecuta nunca dentro de una sesión de Claude, ni en la nube ni en el
  PC: la lanza Sergio en GitHub Actions, el único lugar que tiene los secretos del ambiente y las horas de máquina. El
  PC entra solo cuando una fuente bloquea a GitHub por IP y hay que traer el dato a mano. Una sesión vigila, diagnostica
  y arregla; no corre el proceso largo ni lo dispara. La fábrica construye requerimientos, no ejecuta corridas.

## Qué dice RO-02, en detalle

Tres máquinas, tres papeles que no se intercambian.

| Dónde | Qué le toca | Por qué ahí y no en otra parte |
|---|---|---|
| **GitHub Actions** (`backtest-corrida.yml`) | La corrida completa: datos, velas, los 8 bloques, `subir`, `informe`, `decidir` y el issue «Puerta 1». | Es el único con los secretos del environment (la base) y con horas de máquina continuas. El disparo es de Sergio: una sesión no puede, y el guardia de comandos se lo bloquea por cualquier vía, también por la API. |
| **El PC de Sergio** | Traer a mano el dato que Actions no alcanza: hoy Yahoo y el BLS, que responden 403 a una IP de datacenter (`scripts/producto/bajar-eventos.mjs`, la siembra de Yahoo). | Es la única IP residencial del proyecto. Nada más: en el PC no se compila ni se instalan dependencias (FA-46), así que ahí no corre ni el gate ni la matriz. |
| **Una sesión de Claude** (nube) | Vigilar la corrida por la API de GitHub, leer el log, diagnosticar y arreglar el código con su PR a `dev`. | No tiene los secretos, el proxy le bloquea las fuentes de mercado (RT-12) y su contenedor se recicla por inactividad: un proceso de horas no sobrevive ahí. |

**La fábrica no corre la corrida.** Convierte un requerimiento en código —recepción, spec, pruebas en rojo,
construcción, revisores, PR— y eso no es lo que falta cuando hay que ejecutar algo ya construido. Un issue con la
etiqueta de disparo vale cuando el arreglo cambia una regla, agrega una función de la Spec o toca varios archivos con
criterios que alguien debe verificar. Para un diagnóstico sobre un log —leer en qué sub-paso murió, corregir un lector,
endurecer un reintento— una sesión directa llega antes: así salieron los PR 86, 88, 90, 92 y 93 entre el 18 y el
21-dic-2026, en horas y con el gate en verde.

**Por qué.** Hasta el 21-dic-2026 esto estaba repartido en tres lugares que no se leen juntos: RT-12 y DE-12 prohíben
bajar datos de mercado desde la máquina de la fábrica, FA-46 dice que en el PC no se compila, y que el disparo del
workflow es de Sergio estaba solo en `comandos.md`. Nadie había escrito lo que resulta de las tres cosas juntas, así
que la pregunta «¿dónde conviene correr esto?» volvía en cada sesión. Lo pidió Sergio el 21-dic-2026, como regla.

## Qué dice RO-01, en detalle

Ningún paso caro se vuelve a hacer si ya se hizo bien. Cada etapa que termina deja su resultado donde la
corrida siguiente lo encuentra (el bucket `datos-mercado` de Storage, no un artefacto de GitHub), y la corrida que
arranca se salta lo que ya está listo y lo dice en el log, etapa por etapa.

**Qué cumple hoy la regla** (`packages/backtest/src/corrida/`):

- **Datos de mercado:** `datos-mercado.ts` baja el manifiesto y los archivos del bucket; si no están, los descarga y
  los sube. Correr dos veces no vuelve a bajar nada (RF-03).
- **Bloques de la matriz:** `reanudar.ts` guarda cada bloque **apenas termina** — sus corridas van a la base con
  `subir` y sus archivos de `results/<run_id>/` al bucket, bajo `corridas/<pre-registro>/` — y deja una marca
  `corridas/<pre-registro>/bloques/<bloque>.json`. El orden es fijo: primero los archivos, después se invalidan las
  marcas de los bloques que **dependen** de este, directa o indirectamente (si se rehace `gestion`, lo que `veto`,
  `robustez` y lo que cuelga de ellos habían calculado encima deja de valer), y la marca propia se escribe **al
  final**. «Dependen», no «vienen después»: `base`, `sesgo`, `portafolio` y `prueba` no son requisito de nadie, así
  que rehacerlos no invalida nada; borrarle la marca a `prueba` por un `portafolio` del que no depende dejaría la
  corrida sin forma de terminar, porque RN-26 no deja repetir el fuera de muestra. La invalidación vale también
  dentro de la misma corrida: un bloque que ya estaba marcado al arrancar se vuelve a correr si en el camino se
  rehizo alguno del que depende. Si falla una subida, el
  bloque queda sin marca y se vuelve a correr entero, nunca a medias. Un bloque que no produce ninguna corrida
  igual queda marcado, con su lista de corridas vacía: «no produjo nada» también es un resultado que no se repite.
- **Al arrancar,** `corrida automatica` baja las carpetas de los bloques ya marcados y no los vuelve a correr. De cada
  archivo que baja comprueba el `sha256` anotado en la marca antes de escribirlo en el disco; si no calza, corta sin
  dejar el archivo a medias. `corrida manual --bloque <x>` **no** consulta la marca del bloque que se pide —repetirlo es
  justamente lo que se le pidió— pero sí baja las de los bloques **anteriores**, que son sus requisitos: en Actions el
  runner arranca con `results/` vacío, así que sin eso un `manual` de un bloque tardío moría en «necesita el bloque … en
  results/ y no está». Cada lectura y cada escritura del bucket se reintenta hasta 3 veces ante un corte de red o un
  5xx, nunca ante un 4xx (un 404 significa «no hay marca», no un error que valga la pena repetir). Eso incluye el paso
  de datos (`datos-mercado.ts`), que es el que más pedidos hace: más de mil archivos de a uno por corrida.
- **Las corridas que deja un bloque** se reconocen por su prefijo (`<bloque>-…`, el `codigo` de `matriz/plan.ts`), no
  solo por «carpetas que antes no estaban»: un bloque que se rehace **reescribe** las carpetas que la reanudación
  acababa de restaurar, y con la diferencia sola no se subían y su marca quedaba guardada con cero corridas.
- **La matriz tiene tope de tiempo propio** (`MATRIZ_OBJETIVO_MS` y `MATRIZ_TOPE_MS` en `corrida/orquestar.ts`): se
  mide el tiempo de cada bloque y el de la matriz completa, sin contar los datos ni la reanudación. RF-10 pide **menos
  de 10 minutos** en el runner; pasarlo solo **avisa**. El **tope duro es 1 hora** (seis veces el objetivo) y se revisa
  después de cada bloque, siempre **después de guardarlo**, así que cortar no pierde nada: la corrida siguiente sigue
  desde el último bloque marcado. Ese 1 hora **no lo fija la Spec**: lo decidió **Sergio el 21-dic-2026**, para que una
  corrida trabada no se coma las 4 h del job. Cambiarlo es decisión suya, no de una tarea. El tope no puede
  vivir como `timeout-minutes` del paso del workflow porque ese paso es el mismo que baja los datos, que la primera vez
  dura horas (≈ 1.300 meses de Dukascopy con pausa). Un proceso **congelado** no lo ataja este tope ni ninguno desde
  adentro —no se interrumpe trabajo en curso—: eso lo sigue atajando el `timeout-minutes` del job.
- **El log de la corrida sale tramo a tramo, no al final** (`registrar` en la CLI): el paso de `backtest-corrida.yml`
  que la corre es uno solo y dura horas, así que un corte duro del job se llevaba entero el log del orquestador, que es
  justo lo que hace falta para saber en qué sub-paso murió. Cada bloque se anuncia **antes** de correrse.

**Qué bloque necesita a cuál en `results/`** (requisitos reales, no el orden de RN-26; `preparar` de
`matriz/correr.ts` y `DEPENDEN_DE` de `corrida/orquestar.ts`): `base`, `gestion` y `sesgo`, ninguno · `veto` necesita
`gestion` · `robustez`, `gestion` y `veto` · `no_vistos`, además `robustez` · `portafolio` y `prueba`, además
`no_vistos`. **Quién escribe en la base:** de los bloques, solo `prueba` abre conexión (marca `oos_corrido`,
`matriz/oos.ts`); `fixtures` (RF-14) solo lee `combinaciones` con un GET. `corrida fixtures` rehace `gestion` y
`veto` en el runner sin guardar ni borrar marcas; su única escritura posible es la heredada del paso de datos (sube
al bucket si falta el manifiesto). La corre `backtest-fixtures.yml`, que hoy es una plantilla en
`packages/backtest/ci/` hasta que una sesión la copie a `.github/workflows/` con el OK de Sergio (verificado
2026-12-25 · repo).

**Qué hace válido reusar un resultado** (RN-25): la misma fila de `preregistros` vigente y firmada y **tres huellas
iguales**, las tres anotadas en la marca:

1. `hash_prereg` — el `hashPrereg` de `config/` (params, criterios e instrumentos pre-registrados).
2. `huella_codigo` — el sha256 del código que decide los números (`packages/backtest/src/**` y
   `packages/radar-core/src/**`, sin tests ni fixtures).
3. `huella_datos` — el sha256 del manifiesto que la descarga deja en la carpeta data/ del paquete, o sea de
   los datos descargados.

Si cualquiera de las tres no calza, la marca se ignora con su línea en el log («otros parámetros pre-registrados»,
«otro código de los que deciden los números» u «otros datos descargados») y el bloque se corre de nuevo. **Un backtest
nunca mezcla resultados de dos versiones de los parámetros, del código ni de los datos.** El commit que produjo cada
bloque queda anotado en la marca para poder rastrearlo, pero no decide si se reusa: eso lo deciden las tres huellas.

**Lo que la regla no abre.** El bloque fuera de muestra sigue corriendo una sola vez (`oos_corrido`, RN-26):
reanudar no es una puerta para repetirlo. Reanudar tampoco salta la firma del pre-registro (RF-02) ni el paso de datos.

**El único caso que hay que mirar a mano:** el bloque `prueba` marca `oos_corrido` en la base *antes* de que su marca
llegue al bucket. Si el runner muere justo entre esas dos cosas, la base dice «el fuera de muestra ya se corrió» y el
bucket no tiene su marca, así que la corrida siguiente ni lo reusa ni lo puede volver a correr. Los reintentos de la
subida hacen esa ventana muy angosta, pero no la cierran. Si pasa, el log lo deja claro (`prueba` sin su línea
«guardado») y lo arregla una tarea con el OK de Sergio: los archivos de esa corrida están en `results/` del artefacto
de la corrida y su fila ya está en `backtests`; lo que falta es volver a subirla y escribir su marca, nunca repetir el
fuera de muestra.

**Por qué.** La corrida 50346043229 (18-dic-2026) gastó 1 h 54 min bajando 3556 archivos de las cinco fuentes y murió
después, en los eventos macro. Esa parte se salvó porque los datos ya quedaban en el bucket; los 8 bloques no tenían
nada parecido: `subir` iba después de los ocho, así que un bloque 7 que fallara se llevaba el trabajo de los seis
anteriores, y `results/` solo quedaba como artefacto de 14 días que nadie vuelve a leer. Con `timeout-minutes: 240` y
ocho bloques que nunca habían corrido, eso era perder horas cada vez. Lo pidió Sergio el 18-dic-2026, como regla y no
como el arreglo de una corrida ([ADR-005](../decisiones/ADR-005-corrida-reanudable.md)).

**Dos cosas que conviene saber.** La huella del código toma `packages/backtest/src/**` entero, no solo el motor: un
cambio en la CLI, en el informe o en un texto de log invalida los ocho bloques guardados. Es a propósito —más vale
rehacer que mezclar—, pero significa que un merge a `dev` que toque ese paquete después del fuera de muestra deja la
corrida automática sin forma de llegar al final (RN-26 no deja repetir `prueba`): si eso pasa, la salida es una tarea
con el OK de Sergio, como el caso de arriba. Y `results/summary.csv` solo se regenera cuando algún bloque corre; si se
saltan todos, no aparece en el artefacto. Hoy no lo lee nadie fuera de `correr`.

**Cómo se cumple en una tarea nueva.** Si agregas un paso que tarda más de unos minutos o que sale a la red, antes de
darlo por listo responde: ¿dónde queda su resultado?, ¿cómo lo encuentra la corrida siguiente?, ¿qué pasa si se cae a
la mitad? Si la respuesta a alguna es «se vuelve a hacer entero», el paso todavía no cumple RO-01.
