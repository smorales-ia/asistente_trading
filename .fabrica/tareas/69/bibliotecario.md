# Bibliotecario · tarea #69 (modo tarea · borrador para el barrido)

Tarea bloqueada en recepción (decisión de producto: subir la semilla de Yahoo desde el PC con la clave secreta).
Copia de la fábrica (`es_fabrica: false`); todos los ítems traen `alcance: proyecto` → nada va al buzón.

| ítem | firma | ¿existe? | destino propuesto (escalera) | evidencia |
|---|---|---|---|---|
| recepcion-01 | `secretos/clave-service-fuera-de-actions` | nueva (pariente de `supabase/rpc-solo-service-role` y `secretos/tabla-solo-por-rpc-revocar-service-role`, que hablan de RPC, no de dónde corre la clave) | captura → bitácora (1 tarea, costo bajo: frenó antes de spec). La pregunta a Sergio ya está en el `BLOQUEADO` de la tarea; si él la contesta, va a la Spec (§7.1 / RT-12) como decisión de producto, no a una RO | 00-recepcion.json:41-47; estado.json:9 |
| director-01 | `datos/clave-secreta-desde-el-pc` | nueva · propongo **alias** de `secretos/clave-service-fuera-de-actions` (mismo hecho, contado desde el director) | sumar ocurrencia a la de arriba; sin texto propio | 09-director.json:19-24 |

Grep hecho (2–3 palabras: «clave secreta», «desde el PC», `SECRET_KEY`) en `docs/brain/`, `docs/aprendizajes.md`,
`.claude/skills/`: la regla vive solo en `.claude/skills/plataforma-datos/SKILL.md` («la `secret`/service role solo en
Edge Functions, n8n y GitHub Actions»); ninguna RO ni tema la repite. Sin fuga (la regla se aplicó: frenó la recepción).
No es verificable con código (decide Sergio) → sin issue `aprendizaje-a-codigo`.

## Capturas inválidas
Ninguna (las dos con `version: 3`, `items` y `lecturas` completos).

## `lecturas.no_encontrado` (carril reglas: índice/tema + pregunta de batería)
1. «¿En qué fila del mapa está DE-12?» — `docs/brain/spec-mapa.md` no tiene filas `DE-xx` (Grep `DE-1[0-9]` vacío);
   la respuesta está en la Spec §2.3 (línea 169). Corrección: fila de §2.3 / DE-xx en el mapa (lo genera `pnpm spec:mapa`:
   revisar si el generador indexa DE-xx) + pregunta para `bateria-ciega.json` con `ambito: spec`.
2. «¿Qué RO-xx aplican a los tests del backtest?» — `docs/brain/reglas/tests.md` no tiene ninguna RO (0 coincidencias
   de `RO-`), sin respuesta. Corrección: que `docs/brain/INDICE.md` (fila backtest) diga dónde están las reglas de
   tests del backtest (DE-12 fixtures sin red, skill `stack-app` §Tests) + pregunta de batería con `ambito: backtest`.

## Notas para el barrido
- Números (vueltas 0, relanzados 0, minutos 8) a confirmar con `recolectar-senales.mjs tarea 69`.
- Bitácora: una entrada agrupada «#69 bloqueada en recepción por clave secreta desde el PC» cuando cierre la tarea.
