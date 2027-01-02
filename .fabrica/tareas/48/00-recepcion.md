# Recepción · tarea 48 · #48 Aviso si el freno del viernes del motor y el pre-registro nombran activos distintos

**Interfaz:** transversal (factory, núcleo `radar-core` solo lectura, gate de producto). Sin IF-01 ni IF-02 propios.
**Tipo:** `test` · **scope:** `radar` (`commits.scope_por_defecto`; ninguna interfaz lo cambia aquí).
**Carril previsto:** `completo` (código de producto y gate; spec y constructor, revisores de seguridad y código).

## Requisitos
- **RF-07** (Spec §3.3, línea 285, 1 línea): «Veto macro y fin de semana… en índices, oro y plata, ningún llenado el viernes».
- **RN-12** (Spec §5.1, línea 724): sin llenados nuevos en índices, oro y plata el viernes.
- **RN-37** (Spec §5.7, línea 953): la señal del viernes se coloca para el lunes; la del jueves no se coloca.
- Fuente del lado del pre-registro: `packages/backtest/config/prereg.md` línea 30 («Fin de semana (RN-12, RN-37)»).
  Hoy dice «índices, oro y plata»: el desalineo que describe el issue ya se corrigió (PR #38, según el issue). El check es preventivo.
- Fuente del lado del motor: `packages/radar-core/src/motor/vetos.ts` línea 23 (`bloqueaViernes`, clases `indice`, `oro`, `plata`).
- Mapa: no hay ⚠ en RF-07, RN-12 ni RN-37.

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `scripts/producto/<check>.mjs` | a crear | Check que lee las clases de `bloqueaViernes` y la línea 30 de `prereg.md`; aviso, no error. Sigue el patrón de `scripts/producto/*.check.mjs`. |
| `scripts/producto/<check>.check.mjs` | a crear | Prueba del check (node --test, sin red, datos inventados). |
| `packages/radar-core/src/motor/vetos.ts` | existe, solo lectura | Fuente de las clases. No se cambia. |
| `packages/backtest/config/prereg.md` | existe, solo lectura | Texto congelado: riesgo alto, no se toca. |
| `scripts/producto/gate-paso.mjs` o `package.json` / `factory.config.json` | existe, decisión del redactor | Para que el check corra como aviso en el gate hay que engancharlo. `package.json` y `factory.config.json` son riesgo **alto** (el pedido no lo pide como error). Ver Riesgo. |

## Riesgo previsible
- Si el enganche al gate toca `package.json`, `factory.config.json` o `.github/**`: riesgo **alto**, no auto-merge, etiqueta de revisión. `.github/**` y `.claude/**` no los puede escribir ningún agente (candado).
- El script solo en `scripts/producto/` es bajo o medio (no está en la lista alta de la referencia). Un `*.check.mjs` no es test de la factory salvo que se ponga en `scripts/fabrica/`.
- `packages/backtest/config/**` (prereg.md) es riesgo alto: el check lo **lee**, no lo escribe.
- Ninguna ruta del candado en el alcance. Si el redactor pide cambiar `scripts/fabrica/**` o `.claude/**`, queda BLOQUEADO.

## Dudas
1. Enganche al gate: el issue dice «como aviso (no error) en el gate». ¿Se engancha en `scripts/producto/gate-paso.mjs` (producto) o se deja solo como script que corre el probador? Lo decide el redactor con la skill `stack-app` §Tests y gate; si exige tocar `package.json`, sube a riesgo alto (ya anotado).
2. Estado actual: prereg.md línea 30 ya nombra las tres clases, así que hoy el aviso no dispara. El redactor debe cubrir el caso en que falte una clase (p. ej. con fixture inventado), no el estado actual.
3. Nombre del check: el issue no lo fija. Lo propone el redactor.

## Pedidos hermanos
Ninguno. El issue cita la tarea #31 y el PR #38 como evidencia, no como pedidos de otro plan.

## Adjuntos
No hay `<T>/adjuntos/`.
