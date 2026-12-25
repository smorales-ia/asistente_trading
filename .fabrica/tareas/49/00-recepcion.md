# Recepción · tarea 49

## Interfaz
- IF-01 · Consola de Backtest (Spec §3.2). Tipo: `fix`. Scope: `backtest`.

## Requisitos
- RF-18 · Corrida en GitHub Actions (`docs/_md/Radar_Especificacion_Proyecto_v1_2_11.md`, línea 292, 1 línea larga; mapa `spec-mapa.md` «292 (§3.3)»). La fila ya trae SC-01 (modo `automatica` ignora `bloque` y `ambiente` y no exige elegir bloque) y SC-02 (artefactos `events/*.csv`).
- ⚠ No hay ⚠ en el mapa para RF-18. Sin marca.
- Relación con el issue: el issue pregunta si SC-01 y SC-02 entran a la Spec. **Ya están** (RF-18 y ADR-016, líneas 73–74, lo dice). Lo que falta en código: que `modo=automatica` no exija `bloque`.

## Archivos probables
- `.github/workflows/backtest-corrida.yml` → existe. Input `bloque` (línea ~29, descripción en ~41). **Riesgo alto** y fuera del candado de agentes (`.github/**`): la tarea quedará BLOQUEADA en la construcción.
- `packages/backtest/ci/backtest-corrida.yml` → existe (copia de referencia del workflow; el issue la cita en líneas 29 y 40). Nota: el issue cita esta ruta; la que corre en Actions es la de `.github/workflows/`. Confirmar cuál se usa antes de construir.
- Pruebas: `*.check.mjs` o test del workflow, si existen; a crear si no.

## Riesgo previsible
- Toca `.github/workflows/backtest-corrida.yml` (alto, candado por agente). La tarea quedará BLOQUEADA al construir. Lo dejo dicho aquí.

## Pedidos hermanos
Sin pedidos hermanos.

## Dudas
1. El issue está etiquetado `decision-de-producto`, pero la decisión ya está en RF-18 de la Spec (SC-01, SC-02) y en ADR-016. No se necesita decisión nueva de producto. Para `<responsable>`: confirmar que ese es el cierre que quería.
2. Hay dos copias del workflow (`.github/workflows/` y `packages/backtest/ci/`). Cuál es la vigente lo decide el redactor al mirar el diff.
3. Si `bloque` es `required: true` en el workflow, hay que cambiarlo a opcional. Lo confirma el redactor con el archivo.
4. El issue pide correr `pnpm spec:check` y `pnpm spec:mapa` tras un cambio de la Spec. Como la Spec ya trae el texto, no debería cambiar; si el redactor la toca, aplica ambos checks.
