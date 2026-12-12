# Recepción · tarea 46 · Backtest: Yahoo en un pedido por serie y esperas largas ante 429

- **Interfaz:** IF-01 (Backtest, `factory.config.json` → `interfaces`) · **Tipo:** fix · **Scope:** backtest

## Requisitos
| ID o § | Fila del mapa (línea inicial · nº de líneas) | Nota (⚠ si el mapa la marca) |
|---|---|---|
| RF-03 | 266 (§3.3) · sección §3.3 en 257 · 26 líneas | Descarga reproducible: caché por mes, manifiesto, reintentos. C10 a C12 (`http.test.ts`) y C14 (`descargar.test.ts`) lo prueban |
| §7.1 (fila Yahoo) | 619 · 16 líneas (fila en 623) | «No oficial: puede cambiar o limitar; bajar **una vez**» |
| D-11 | 1046 (§15 · cerrada) | Yahoo como fuente de ^GSPC, ^NDX, ^GDAXI (resuelto, v1.1.0) |
| DE-12 | 168 (§2.3) | Corridas completas en Actions o en el PC; la fábrica solo prueba con fixtures |
| RT-12 | 854 (§11) | La nube de la fábrica no sale a Yahoo; los tests no salen a la red |
| RN-25 | 459 (§5) | Pre-registro firmado; el cambio no toca `packages/backtest/config/**` |

Sin ⚠ en las filas leídas.

## Archivos probables
| Ruta | Existe / a crear | Por qué |
|---|---|---|
| `packages/backtest/src/datos/yahoo.ts` | existe | `velasYahoo` (l. 26) y el descargador de un pedido por mes (l. 54): pasa a un pedido por serie |
| `packages/backtest/src/datos/http.ts` | existe | `pedirConReintentos` (l. 23): hace falta un parámetro opcional para la espera larga de Yahoo; sin cambiar el comportamiento por defecto |
| `packages/backtest/src/datos/yahoo.test.ts` | existe | Servidor falso de Yahoo: debe devolver velas de cada mes del rango |
| `packages/backtest/src/datos/descargar.test.ts` | existe | C14 (l. 176): se adapta, sigue probando que una falla no borra lo ya bajado |
| `packages/backtest/src/datos/http.test.ts` | existe | C10 a C12 deben seguir intactos |
| `packages/backtest/src/datos/descargar.ts` | existe | Orquesta el caché por mes y el manifiesto (RF-03); puede necesitar ajuste si el pedido es por serie |

No se toca: `packages/backtest/config/**`, `.github/**` (workflow), `corrida/`, otras fuentes.

## Riesgo previsible
**bajo.** Solo código de `packages/backtest/src/datos/` y sus tests. Ninguna ruta de la lista alta del contrato
(`.github/**`, `.claude/**`, `scripts/fabrica/**`, `packages/backtest/config/**` no entra en el diff). Si el diff pasa de
`frenos.limite_lineas_riesgo` líneas de código, sube a medio (lo mide el script).

## Pedidos hermanos
Ninguno. El issue no deja nada a otro pedido.

## Dudas
- **Límite de la espera.** El issue da ejemplos (15, 30, 60, 120, 240 s) con «por ejemplo»: el redactor fija los valores
  concretos en la spec, sin decisión de producto. Con 4 intentos, la espera total puede superar el tiempo de un job
  de Actions: el redactor lo anota como riesgo, no como bloqueo.
- **Caché y «bajar una vez» (§7.1).** El cambio mantiene la caché por mes y el manifiesto, así que no vuelve a bajar lo que
  ya está. Coherente con §7.1 y RF-03; no hay conflicto con la Spec.
- **Pre-registro.** El `prereg-2026-12-05` cubre `params`, `criteria` e `instruments`, no el descargador. El cambio no
  altera esos archivos ni su `canonical_hash`. Lo confirma el redactor en «Alcance NO».
- **«Listo cuando» (relanzar la corrida con probabilidad razonable de pasar Yahoo).** La prueba real es una corrida
  en Actions, no una cifra que decida si vale la pena el cambio: no es `medición previa`. Sigo.
- **Alcance de tests.** El issue pide adaptar `yahoo.test.ts` y `descargar.test.ts` (no tocar `*.check.mjs`). Sin conflicto con el candado.
- Ninguna RF distinta de RF-03 en el pedido: una RF por tarea se cumple.

## Adjuntos
No hay `adjuntos/INDICE.md`: sin adjuntos.
