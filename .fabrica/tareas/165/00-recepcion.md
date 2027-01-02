# Recepción · tarea 165 · RD-humo (n8n)

**Interfaz:** transversal (n8n es la capa de automatización; no es IF-01 ni IF-02).
**Tipo:** `feat` (workflow nuevo) · `docs` (ampliación de RF-31 en la Spec).
**Scope:** `radar` (`commits.scope_por_defecto`; IF-02 usa el mismo scope).
**Carril previsto:** `completo` (hay `.md` y JSON/`.mjs`; ver «Archivos probables»).

## Requisitos

| Requisito | Fila del mapa | Nota |
|---|---|---|
| RF-31 (n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`, `RD-informe`) | `docs/brain/spec-mapa.md` línea 149 (§4.3, línea 384, 1 línea de tabla) | El issue dice línea 383; el mapa dice 384. Se usa el mapa. |
| Spec §9.2 fila `RD-humo` (disparo GET `/webhook/<amb>/humo`, respuesta `{"ok":true,"motor":"n8n"}`, sin credenciales) | §9.2, línea 1207 (sección de 12 líneas, la fila está en la línea 1211) | Texto normativo a copiar, no a inventar. |
| §9.3 dónde viven y cómo se prueban (`pruebas/` y `prd/` derivados, sin credenciales ni hosts de prd en `pruebas/`) | §9.3, línea 1219 (10 líneas) | |
| RNF-11 y §12.6 regla 6 (criterio de integración de la Tanda 2: `RD-humo` responde) | RNF-11 línea 1260 (§10) · §12.6, línea 1347 (26 líneas) | Contexto del porqué; no es requisito de construcción. |

Nota: la Spec nombra `RD-humo` solo en §9.2 (líneas 1211 y 1367). RF-31 hoy no lo nombra: el cambio pedido es
agregarlo a RF-31 (§4.3) con bump de versión de la Spec.

## Archivos probables

| Ruta | Existe | Por qué |
|---|---|---|
| `docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md` | sí (a renombrar a la versión nueva) | RF-31 nombra `RD-humo`; bump de versión, cabecera e historial. Riesgo alto (`docs/_md/**`). |
| `docs/brain/spec-mapa.md` | sí | Regenerar con `pnpm spec:mapa` en el mismo commit. |
| `CLAUDE.md` (raíz) | sí | Cita el nombre de la Spec `v1_2_15` (línea 27): el bump la toca. Cualquier `CLAUDE.md` es riesgo alto. |
| `docs/CLAUDE.md`, `docs/brain/INDICE.md`, `docs/_fuentes/README.md`, `README.md` | sí | Citan el nombre `v1_2_15`; el bump las toca (`docs/brain/INDICE.md` es riesgo alto). |
| `n8n/workflows/pruebas/RD-humo.json` | a crear | Nodo Webhook GET `pruebas/humo` + respuesta fija. Sin credenciales. Riesgo bajo. |
| `n8n/workflows/prd/RD-humo.json` | a crear (derivado) | Generado con `scripts/n8n/derivar-prd.mjs`, no editado a mano. Riesgo alto (`n8n/workflows/prd/**`). Es `plantillas_produccion` (CE4). |
| `scripts/n8n/derivar-prd.mjs` | sí | Lo corre el constructor para derivar; no se modifica. |
| `scripts/n8n/workflows.test.mjs` | sí | Casos nuevos: existencia del JSON de `pruebas/`, sin credenciales ni host de prd, cuerpo exacto, derivado idéntico salvo prefijo. Sin red. |

## Riesgo previsible

- **Alto** por `docs/_md/**` (Spec), `CLAUDE.md` (nombre de la Spec citado) y `docs/brain/INDICE.md` si se toca,
  y por `n8n/workflows/prd/**` (plantilla de producción).
- Ninguna ruta del candado: `.claude/`, `.github/` y `*.check.mjs` no se tocan. `scripts/n8n/workflows.test.mjs` es
  `*.test.mjs`, no `*.check.mjs`.
- El derivado a prd: que `RD-humo` en `prd/` salga con `/webhook/prd/humo` por el script, no a mano.

## Pedidos hermanos

Ninguno. El issue no deja nada a «otro pedido». `RD-telegram` queda fuera porque §9.2 lo marca «(v2)» (ya está fuera
hoy, no es alcance de esta tarea).

## Dudas

1. **Creación de workflow nuevo.** `CLAUDE.md` (skill `plataforma-automatizacion` §Workflows nuevos) exige OK
   explícito de Sergio antes de crear un workflow, salvo los cinco de la Spec §9.2 de RF-31. `RD-humo` no es uno de
   los cinco. La etiqueta `fabrica` la puso `smorales-ia` (dueño del repo) y el cuerpo la pide. Lo tomo como el OK
   de `<responsable>`; que el director lo confirme antes de construir.
2. **Secuencia con la Tanda «Radar».** RF-31 pertenece a la tanda Radar (RF-20…RF-39), que la skill `reglas-proyecto`
   dice que va «solo tras la Puerta 1». El issue no dice si la Puerta 1 ya pasó. Si no pasó, `RD-humo` se construye
   igual por ser una prueba de instalación, pero `<responsable>` debe confirmarlo.
3. **Número de línea de RF-31.** El issue dice 383; el mapa dice 384. No cambia el alcance.
4. **Drift sin dueño visible.** `n8n/workflows/pruebas/RD-despertador.json` existe y no está en la tabla de §9.2; la
   Spec (RF-37 P1, línea 523) dice que se mueve a la instancia de pruebas en una tarea aparte. No entra en esta
   tarea: se deja anotado.
5. **Texto del issue.** El cuerpo dice «si el director entiende lo contrario, que lo deje BLOQUEADO». Es una
   instrucción dirigida al director, no un dato del pedido. No la sigo aquí; el supuesto queda escrito en la
   Dudas 1.

No hay `BLOQUEADO`: el alcance está cubierto por §9.2 y RF-31, y la creación del workflow depende del OK del
responsable (Duda 1).
