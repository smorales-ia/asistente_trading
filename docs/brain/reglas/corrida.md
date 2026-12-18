# Reglas · la corrida del backtest

Lo que vale para cualquier proceso largo del producto: la corrida completa del backtest (RF-18,
`.github/workflows/backtest-corrida.yml`), las descargas de datos (RF-03) y lo que venga después con la misma forma
(muchas horas, una sola pasada, un runner que se puede caer).

## Reglas

- **RO-01 · Un proceso largo que se corta sigue desde donde quedó, nunca desde cero.** Ningún paso caro se vuelve a
  hacer si ya se hizo bien: cada etapa que termina deja su resultado donde la corrida siguiente lo encuentra (el bucket
  de Storage, no un artefacto de GitHub con fecha de vencimiento), la corrida que arranca se salta lo que ya está listo
  y lo dice en el log etapa por etapa, y un resultado solo se reusa si viene del mismo trabajo pre-registrado (RN-25).

## Qué dice RO-01, en detalle

Ningún paso caro se vuelve a hacer si ya se hizo bien. Cada etapa que termina deja su resultado donde la
corrida siguiente lo encuentra (el bucket `datos-mercado` de Storage, no un artefacto de GitHub), y la corrida que
arranca se salta lo que ya está listo y lo dice en el log, etapa por etapa.

**Qué cumple hoy la regla** (`packages/backtest/src/corrida/`):

- **Datos de mercado:** `datos-mercado.ts` baja el manifiesto y los archivos del bucket; si no están, los descarga y
  los sube. Correr dos veces no vuelve a bajar nada (RF-03).
- **Bloques de la matriz:** `reanudar.ts` guarda cada bloque **apenas termina** — sus corridas van a la base con
  `subir` y sus archivos de `results/<run_id>/` al bucket, bajo `corridas/<pre-registro>/` — y deja una marca
  `corridas/<pre-registro>/bloques/<bloque>.json`. La marca se escribe **al final**: si falla una subida, el bloque
  queda sin marca y se vuelve a correr entero, nunca a medias.
- **Al arrancar,** `corrida automatica` baja las carpetas de los bloques ya marcados y no los vuelve a correr.
  `corrida manual --bloque <x>` **no** consulta las marcas: repetir ese bloque es justamente lo que se le pidió.

**Qué hace válido reusar un resultado** (RN-25): la misma fila de `preregistros` vigente y firmada, y el mismo
`hashPrereg` de `config/` (params, criterios e instrumentos pre-registrados). Si el hash no calza, la marca se ignora
con su línea en el log y el bloque se corre de nuevo. **Un backtest nunca mezcla resultados de dos versiones de
parámetros.** El commit que produjo cada bloque queda anotado en la marca para poder rastrearlo, pero no decide si se
reusa: eso lo decide el pre-registro, que es lo que el proyecto declara inmutable.

**Lo que la regla no abre.** El bloque fuera de muestra sigue corriendo una sola vez (`oos_corrido`, RN-26):
reanudar no es una puerta para repetirlo. Reanudar tampoco salta la firma del pre-registro (RF-02) ni el paso de datos.

**Por qué.** La corrida 50346043229 (18-dic-2026) gastó 1 h 54 min bajando 3556 archivos de las cinco fuentes y murió
después, en los eventos macro. Esa parte se salvó porque los datos ya quedaban en el bucket; los 8 bloques no tenían
nada parecido: `subir` iba después de los ocho, así que un bloque 7 que fallara se llevaba el trabajo de los seis
anteriores, y `results/` solo quedaba como artefacto de 14 días que nadie vuelve a leer. Con `timeout-minutes: 240` y
ocho bloques que nunca habían corrido, eso era perder horas cada vez. Lo pidió Sergio el 18-dic-2026, como regla y no
como el arreglo de una corrida ([ADR-005](../decisiones/ADR-005-corrida-reanudable.md)).

**Cómo se cumple en una tarea nueva.** Si agregas un paso que tarda más de unos minutos o que sale a la red, antes de
darlo por listo responde: ¿dónde queda su resultado?, ¿cómo lo encuentra la corrida siguiente?, ¿qué pasa si se cae a
la mitad? Si la respuesta a alguna es «se vuelve a hacer entero», el paso todavía no cumple RO-01.
