# ADR-005 · La corrida que se corta sigue desde donde quedó, nunca desde cero

- **Fecha:** 18-dic-2026 · **Decidió:** Sergio · **Estado:** vigente al llegar a `dev`
- **Normado en:** [reglas/corrida](../reglas/corrida.md) RO-01. No cambia la Spec: RF-18, RN-25 y RN-26 siguen igual;
  esto es **cómo** se cumple RF-18 cuando el runner se cae, no un requisito nuevo del producto.
- **Código:** `packages/backtest/src/corrida/reanudar.ts` · `packages/backtest/src/corrida/orquestar.ts` ·
  `packages/backtest/src/corrida/datos-mercado.ts`

**Contexto.** La corrida completa del backtest nunca ha llegado al final. La del 18-dic-2026 (50346043229) fue la que
más avanzó: pasó las cinco fuentes de datos —3556 archivos en 1 h 54 min, con `dukascopy-node` 1.52.0 ya sin el 403—
y murió en el paso siguiente, los eventos macro. Los datos se salvaron porque `datos-mercado.ts` ya los deja en el
bucket; los 8 bloques de la matriz no tenían nada equivalente: `subir` corría **después** de los ocho, `results/` solo
quedaba como artefacto de GitHub por 14 días y la corrida siguiente volvía a empezar por el bloque `base`. Con
`timeout-minutes: 240` y ocho bloques que nunca habían corrido, cada caída costaba todo. Sergio, el 18-dic-2026:
«tener en cuenta que cada vez que pare, continuar desde donde quedó, para no perder lo avanzado, esto ultima
instruccion debe ser una regla».

**Decisión.**
1. **Cada bloque se guarda apenas termina,** antes de empezar el siguiente: sus corridas van a la base con `subir` y
   sus archivos de `results/<run_id>/` al bucket `datos-mercado`, bajo `corridas/<pre-registro>/results/<run_id>/`.
2. **Cada bloque terminado deja su marca** en `corridas/<pre-registro>/bloques/<bloque>.json` (bloque, las tres
   huellas del punto 4, corridas, archivos con su `sha256`, commit y hora). Un archivo por bloque: nadie reescribe la
   marca de otro, así que no hay lectura-y-escritura que se pueda perder. El orden es archivos → invalidar las marcas
   de los bloques que **dependen** de este, directa o indirectamente (rehacer `gestion` deja sin valor lo que `veto` y
   lo que cuelga de él calcularon encima; `base`, `sesgo`, `portafolio` y `prueba` no son requisito de nadie, así que
   no invalidan nada) → la marca propia, al final: si una subida falla, el bloque queda sin marca y se rehace entero, nunca a medias. Un bloque que no
   produjo ninguna corrida también se marca, con la lista vacía.
3. **`corrida automatica` se salta los bloques ya marcados** y baja sus `results/` para que los bloques siguientes y
   el informe los encuentren en disco. `corrida manual --bloque <x>` **no consulta la marca del bloque que se pide**
   —repetirlo es lo que se le pide— pero sí las de los bloques **anteriores** en el orden de RN-26, y baja sus
   `results/`: todos los requisitos (`veto` ← `gestion`, `robustez` ← `veto`, `no_vistos` ← `robustez`, `portafolio` y
   `prueba` ← `no_vistos`) vienen antes, y el runner de Actions arranca con `results/` vacío. Sin eso, un
   `corrida manual --bloque robustez` moría siempre en «el bloque robustez necesita el bloque veto en results/ y no
   está» (corregido el 21-dic-2026; era además lo que SC-05 del plan de la Tanda 1 pedía desde el principio). El
   bloque pedido deja su marca al terminar.
4. **Un resultado solo se reusa si es del mismo trabajo,** y eso son tres huellas, no una: el `hashPrereg` de
   `config/` (RN-25), el sha256 del código que decide los números (`packages/backtest/src/**` y
   `packages/radar-core/src/**`, sin tests ni fixtures) y el sha256 del manifiesto de la descarga
   (la carpeta data/ del paquete). Si cualquiera no calza,
   la marca se ignora —el log dice cuál— y el bloque se corre de nuevo. Con el pre-registro solo, una corrida podía
   reusar un bloque calculado por otra versión del motor o con otros datos, que es justo lo que RN-25 quiere impedir.
   El commit queda anotado para rastrear de dónde salió cada bloque, pero no decide la reutilización. Lo que baja del
   bucket se verifica archivo por archivo contra su `sha256`, y toda llamada al bucket se reintenta hasta 3 veces ante
   un corte de red o un 5xx, nunca ante un 4xx.
5. **La regla vale más allá del backtest:** RO-01 se aplica a cualquier paso largo o que salga a la red que el
   proyecto agregue después.

**Consecuencias.** Una corrida que muere en el bloque 7 conserva los seis anteriores y la siguiente arranca en el
séptimo: el tope de 240 minutos deja de ser un todo-o-nada. El bucket guarda una copia de `results/` por
pre-registro, que es espacio de Storage que antes no se usaba (en el plan Free del proyecto hay que mirarlo cuando la
matriz crezca). El log de la corrida es más largo: una línea por bloque guardado o saltado, a propósito, porque es lo
que deja ver en qué quedó la corrida anterior. El bloque fuera de muestra sigue corriendo una sola vez (`oos_corrido`,
RN-26): esta decisión no lo reabre.

**Consecuencia de la huella del código.** `huellaCodigo` toma `packages/backtest/src/**` entero, no solo el motor:
un cambio en la CLI, en el informe o en un texto de log invalida los ocho bloques guardados. Se eligió conservador
—más vale rehacer que mezclar— a sabiendas de que, después del fuera de muestra, un merge a `dev` que toque ese
paquete deja la corrida automática sin forma de terminar (RN-26 no deja repetir `prueba`); la salida es la misma tarea
con el OK de Sergio del párrafo siguiente. Si el costo molesta, lo que hay que acotar es la lista de carpetas de
`huella.ts`, no la comparación.

**El caso que queda abierto a propósito.** El bloque `prueba` marca `oos_corrido` en la base antes de que su marca
llegue al bucket. Si el runner muere entre las dos cosas, la base dice que el fuera de muestra ya corrió y el bucket no
tiene la marca: la corrida siguiente ni reusa ese bloque ni lo puede repetir (RN-26). Cerrar la ventana del todo pedía
que la base y el bucket se escribieran en una sola transacción, que no existe entre Postgres y Storage; se decidió
dejarla angosta (los reintentos de la subida) y **documentada**: si pasa, lo arregla una tarea con el OK de Sergio
subiendo esa corrida y escribiendo su marca, nunca repitiendo el fuera de muestra ([RO-01](../reglas/corrida.md)).

**Lo que esta decisión no arregla.** La corrida 50346043229 no murió por falta de reanudación, sino porque el BLS
responde 403 al runner y los `events/*.csv` del repo —el respaldo a mano que la Spec §7.1 ya preveía— están vacíos.
Eso va aparte.
