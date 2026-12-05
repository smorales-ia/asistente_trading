VEREDICTO: PASA

# Auditoría ciega · tarea 31 · vuelta 1

- Rama: `fabrica/31-viernes-indices-oro-plata` · HEAD auditado: `3a10c0386b158ed1439c442bc8e646fc2e78995a` · base: `origin/dev`
- Leído: `01-spec.md`, la Spec por el mapa (RF-07 l. 270, RN-06 y RN-12 l. 392–398, RN-37 l. 530), el código de `simular.ts` y
  los dos tests. No leí informes 00, 02–07, `estado.json` ni `contexto.md`.
- Árbol limpio (`git status --short` vacío): lo auditado es exactamente lo commiteado.

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 31`, salida literal)
```
CE1 OK · 27 archivos, todos en la spec o en .fabrica/tareas/31/
CE2 OK · ninguna línea agregada con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
El aviso `[tamano]` de `revisor-ux.md` no es de esta rama (el archivo no está en el diff); queda anotado para el responsable.

## Criterios del cambio
| Cn | Veredicto | Evidencia |
|---|---|---|
| C1 | OK | `packages/radar-core/src/motor/vetos.test.ts:30-44` · «#31 · viernes en índices, oro y plata › C1 · viernes en índices, oro y plata»: los 8 vectores de la spec, en el mismo orden y con los mismos esperados (`plata` 03-08 → `true`; `plata` 03-07 → `false`; `indice` 03-11T21 → `false`). Implementación `vetos.ts:24`: `(clase === 'indice' \|\| clase === 'oro' \|\| clase === 'plata') && diaSemana(diaUtc(…)) === 5`. Test en verde (vitest verbose). |
| C2 | OK | `vetos-simular.test.ts:151-161`: clases `indice`, `oro`, `plata`, `forex`; `llenado` = `'2024-03-11T21:00:00Z'`, precio ≈ 100, `rechazadas` `[]`, exactamente una operación o abierta por clase. Verde. |
| C3 | OK | `vetos-simular.test.ts:163-169`: vela del lunes 99,2/99,8/99/99,5; `operaciones` y `abiertas` vacías; `rechazadas` igual a `[{ activo: 'T', tiempoCierreUtc: '2024-03-11T21:00:00Z', motivo: 'orden_vencida' }]`. Verde. Lo sostiene `simular.ts:243-244` (la orden vence al cierre de la vela siguiente, RN-06). |
| C4 | OK | `vetos-simular.test.ts:171-188`: `A` en `indice`/`oro`/`plata` con `riesgoMaxFinDeSemanaPct: 1.5`; `rechazadas` exactamente `[{ A, '2024-03-07T21:00:00Z', 'viernes' }]`; `colocadas` = `['B']` (A sin operación ni abierta); `B` llena `'2024-03-08T21:00:00Z'` a 100. Verde. Lo sostiene `simular.ts:286-287`: la señal se rechaza antes de `e.orden = …` (l. 316), así no ocupa cartera. |
| C5 | OK | `vetos-simular.test.ts:190-205`: (a) jueves 03-28 → lunes 04-01 llena a 100 sin rechazos; (b) 4h 03-08 08Z→12Z rechazada `viernes` con `tiempoCierreUtc` de la vela de señal `'2024-03-08T08:00:00Z'`; (c) 4h jueves 12Z→16Z llena a 100. Verde. |
| C6 | OK | `vetos-simular.test.ts:207-228`: con 1,5 `A` llena el lunes y `rechazadas` = `[{ B, '2024-03-08T21:00:00Z', 'fin_de_semana_riesgo' }]`; con 2 `colocadas` = `['A','B']`, ambas el `'2024-03-11T21:00:00Z'`, `rechazadas` `[]`. Verde. |
| C7 | OK | `pnpm --filter radar-core test` → `Test Files 25 passed (25) · Tests 135 passed (135)`, exit 0. En verbose pasan `casos.test.ts` C29 y C30, `simular.test.ts`, `gestion-simular.test.ts`, `portafolio.test.ts` y de `vetos-simular.test.ts` «C7 · la señal del día previo a FOMC no entra», «C9 · sin llenados el viernes en índices y oro», «C10 · riesgo abierto en CFD hasta 2 %», «C11 · el viernes al cierre nunca supera 2 %». `git diff origin/dev...HEAD --stat -- packages/radar-core/src/motor/casos.test.ts packages/radar-core/fixtures ':(exclude).fabrica'` no imprime nada. |
| C8 | OK | `grep -nE "from ['\"](node\|npm\|jsr):\|Date\.now\|new Date\(\)\|Math\.random\|process\.env" packages/radar-core/src/motor/vetos.ts packages/radar-core/src/motor/simular.ts` → sin salida, exit 1. `pnpm deno:check` → `Check packages/radar-core/src/mod.ts`, exit 0. |

## Alcance (diff `origin/dev...HEAD`, sin `.fabrica`)
| Archivo | §4 | Dentro |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` (+3/−3) | sí | dentro: `bloqueaViernes` con `plata`; comentarios de cabecera y de la función ya dicen «sin llenados el viernes en índices, oro y plata» |
| `packages/radar-core/src/motor/simular.ts` (+5/−2) | sí | dentro: freno en `decidir` sobre `a.velas[i + 1]` (l. 286-287); resguardo en `llenar` se mantiene (S5); comentarios l. 241 y 283-285 actualizados |
| `packages/radar-core/src/motor/vetos.test.ts` (+7/−4) | sí | dentro: C1 reemplaza «C4 · viernes solo en índices y oro»; C5 y C6 de RF-07 intactos |
| `packages/radar-core/src/motor/vetos-simular.test.ts` (+86/−15) | sí | dentro: borra «C8 · la señal de un viernes…» de RF-07 (lo pide §4), agrega el `describe` «#31 · viernes en índices, oro y plata» con C2–C6; C7, C9, C10 y C11 intactos |
Nada fuera del alcance. Intactos (`git diff --stat` vacío): `docs/_md/**`, `packages/backtest/config/**`, `package.json`, `pnpm-lock.yaml`, `tipos.ts`, `mod.ts`, `portafolio.ts`, `fills.ts`, `escalera.ts`, `casos.test.ts` y `fixtures/`.
`Grep "índices y oro|sin entradas el viernes"` en `src/motor/`: solo queda el título de «C9 · sin llenados el viernes en índices y oro», que la spec deja tal cual.

## Reglas duras
- Spec §1.5: intacto. La regla 2 (un solo código para backtest y radar) se respeta: el cambio vive en `radar-core`, sin copia en `packages/backtest`.
- Ninguna señal decidida fuera de `radar-core`; sin Claude ni números redactados (RN-40 no aplica).
- `radar-core` puro (RT-01 · RNF-02): grep de C8 vacío; `deno:check` verde; cero dependencias nuevas.
- Sin mirar el futuro (§5.8): el freno lee solo `tiempoCierreUtc` de la vela `i + 1`, nunca sus precios (`simular.ts:286-287`); `casos.test.ts` C30 sigue verde.
- Sin UI, sin Supabase, sin n8n, sin secretos (CE2 OK). `docs/_md/` sin cambios. Ningún `@radix-ui`, `asChild` ni `tailwind.config` (no toca la app).
- Skills de proyecto vs. spec: sin choque.

## Comandos que corrí (en la nube, tras `pnpm install --frozen-lockfile`, FA-138)
| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 (faltaban las dependencias de `apps/dashboard` y el binario `deno` 2.9.6; antes de instalar `pnpm test` y `pnpm typecheck` fallaban por `next: not found` y `Cannot find package 'class-variance-authority'`, nada de esta rama) |
| `pnpm test` | exit 0 · radar-core 25/25 archivos, 135 tests · dashboard 20/20, 63 tests · backtest 46/46, 221 tests |
| `pnpm typecheck` | exit 0 (dashboard, radar-core, backtest) |
| `pnpm lint` | exit 0 |
| `pnpm deno:check` | exit 0 · `Check packages/radar-core/src/mod.ts` |
| `pnpm --filter radar-core test` (C7) | exit 0 · 135 tests |
| grep de C8 | sin salida, exit 1 |
| `node scripts/fabrica/alcance.mjs verificar 31` | CUMPLE (arriba) |
`pnpm build` no corrido: el diff no toca páginas ni configuración (solo `packages/radar-core/src/motor/**`).

## Observaciones (no son FAIL)
1. **Para la Tanda 2 (radar en vivo):** el freno de `decidir` depende de que exista `a.velas[i + 1]`; con la última vela cerrada (el caso del radar, que decide con la serie hasta hoy) `llenado` es `undefined` y «no aplica», así que la señal del jueves en índice, oro o plata se colocaría en vivo. La spec lo deja así a propósito (§3 SÍ «Si no hay vela siguiente, no aplica»; §3 NO deja RN-37 «calendario» para la Tanda 2), por lo que es conforme hoy; conviene que la RF del radar que use `radar-core` traiga el calendario de sesiones como fuente (RN-37) y no la vela siguiente. Lo anoto en la captura como pendiente de producto.
2. Pendiente que la spec ya nombra (§6): hasta que entre el PR #38, `packages/backtest/config/prereg.md` l. 30 («sin entradas nuevas en índices y oro el viernes») dice una cosa y el código otra. Fuera del alcance de esta tarea; va a «Pendientes» del PR.
3. `brain:check` emite un aviso de tamaño sobre `.claude/agents/revisor-ux.md` (61/60 líneas), preexistente en `dev`.
