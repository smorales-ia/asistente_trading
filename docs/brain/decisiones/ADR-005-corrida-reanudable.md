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
2. **Cada bloque terminado deja su marca** en `corridas/<pre-registro>/bloques/<bloque>.json` (bloque, hash del
   pre-registro, corridas, archivos, commit y hora). Un archivo por bloque: nadie reescribe la marca de otro, así que
   no hay lectura-y-escritura que se pueda perder. La marca va **al final**, después de subir los archivos: si una
   subida falla, el bloque queda sin marca y se rehace entero, nunca a medias.
3. **`corrida automatica` se salta los bloques ya marcados** y baja sus `results/` para que los bloques siguientes y
   el informe los encuentren en disco. `corrida manual --bloque <x>` no consulta las marcas: repetir ese bloque es lo
   que se le pide, y deja la suya al terminar.
4. **Un resultado solo se reusa si es del mismo trabajo** (RN-25): mismo pre-registro vigente y firmado y mismo
   `hashPrereg` de `config/`. Si el hash no calza, la marca se ignora y el bloque se corre de nuevo. El commit queda
   anotado para rastrear de dónde salió cada bloque, pero no decide la reutilización.
5. **La regla vale más allá del backtest:** RO-01 se aplica a cualquier paso largo o que salga a la red que el
   proyecto agregue después.

**Consecuencias.** Una corrida que muere en el bloque 7 conserva los seis anteriores y la siguiente arranca en el
séptimo: el tope de 240 minutos deja de ser un todo-o-nada. El bucket guarda una copia de `results/` por
pre-registro, que es espacio de Storage que antes no se usaba (en el plan Free del proyecto hay que mirarlo cuando la
matriz crezca). El log de la corrida es más largo: una línea por bloque guardado o saltado, a propósito, porque es lo
que deja ver en qué quedó la corrida anterior. El bloque fuera de muestra sigue corriendo una sola vez (`oos_corrido`,
RN-26): esta decisión no lo reabre.

**Lo que esta decisión no arregla.** La corrida 50346043229 no murió por falta de reanudación, sino porque el BLS
responde 403 al runner y los `events/*.csv` del repo —el respaldo a mano que la Spec §7.1 ya preveía— están vacíos.
Eso va aparte.
