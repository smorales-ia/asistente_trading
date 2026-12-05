VEREDICTO: PASA

# Auditoría ciega · tarea 29 · vuelta 1

- **Rama auditada:** `fabrica/29-sp-nasdaq-solo-diario` · **SHA:** `14518bd205d6e3ddf49d8281ef2626ae6905029e`
- **Diff medido:** `git fetch origin dev` y `git diff origin/dev...HEAD -- . ':(exclude).fabrica'`
- **Leído de la carpeta de la tarea:** solo `01-spec.md` (ceguera intacta; `issue.md`, informes 02–07, `estado.json` y
  `contexto.md` no leídos). Fuentes de fondo: `factory.config.json`, `CLAUDE.md` raíz, `docs/brain/INDICE.md`,
  `docs/brain/reglas/{README,comandos,tests}.md`, Spec por el mapa (§5.3–§5.4 RN-24/25/26, §7.1, RF-10, RF-18, D-11),
  `docs/_planes/RESPUESTAS_TANDA1-20261128.md` (filas RF-04 · P3, RF-10 · P5, SC-04, SE-06), las 4 skills de proyecto.

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 29`, salida literal)

```
CE1 OK · 25 archivos, todos en la spec o en .fabrica/tareas/29/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
CE4 no aplica (el diff no toca `n8n/workflows/prd/**`). El aviso de tamaño de `revisor-ux.md` es un aviso de
`brain:check` sobre un archivo que esta tarea no toca (no está en el diff): no es error ni FAIL.

## Criterios del cambio

| Cn | Veredicto | Evidencia |
|---|---|---|
| C1 | OK | `packages/backtest/src/matriz/plan.ts:122-126` filtra `TIMEFRAMES` por `ORIGEN[a]?.[tf] !== undefined`; `origen.ts:23-24` declara `spx` y `ndx` solo con `'1d'`. Test «C1 · plan base sin 4h de índices: 24 corridas» (`plan.test.ts:36-58`) afirma 24 códigos únicos iguales a `base-<e>-<par>-base` sobre los 8 pares, ninguno con `-spx-4h-`/`-ndx-4h-`, `periodo` `diseno`, `variante` `base`, `variante_gestion` `sin_be`, `veto_macro` `true`, 1 combinación y fechas 2005-01-01→2018-12-31 (BTC 2017-01-01→2021-12-31). Verde en vitest (34 ms). |
| C2 | OK | `plan.ts:231-240` (`gestion` y `veto` usan `todasDiseno`). Test «C2 · gestion y veto agrupan solo las 8 combinaciones con datos» (`plan.test.ts:70-106`): 12 y 6 corridas, códigos `gestion-<e>-agrupado-agrupado-<v>` y `veto-<e>-agrupado-agrupado-<con|sin>` (los de hoy), 8 combinaciones iguales a los 8 pares de C1 en cada una. Verde (20 ms). |
| C3 | OK | `correr.test.ts:41-46` (`crearRaiz` sin `spx_4h.csv` ni `ndx_4h.csv`) y test «C3 · base corre sin velas 4h de índices» (`correr.test.ts:266-280`): `codigo` 0, stdout «bloque base: 24 corridas», `simular` 24 veces, 24 carpetas `base-` sin `-spx-4h-`/`-ndx-4h-`, salida sin `spx_4h.csv` ni `ndx_4h.csv`. Verde (38 ms). |
| C4 | OK | Test «C4 · gestion corre sin velas 4h de índices» (`correr.test.ts:282-289`): `codigo` 0, «bloque gestion: 12 corridas», 12 carpetas `gestion-`. Verde (16 ms). |
| C5 | OK | `correr.ts:78-113` (`validar` exige el CSV de cada combinación del plan y `correr.ts:199-201` frena el bloque). Test «C5 · falta una vela con datos: el bloque no corre» (`correr.test.ts:291-302`): por cada archivo (`xauusd_4h.csv`, `spx_1d.csv`) `codigo` ≠ 0, salida con el nombre, `simular` no llamado, `results/` vacío. Además «C13 · validación previa» pasó su caso de `ndx_4h.csv` a `xauusd_4h.csv` (`correr.test.ts:209`). Verde (18 ms). |
| C6 | OK | Test «C6 · el plan de diseño pide solo velas que se construyen» (`plan.test.ts:60-68`) compara el conjunto de pares del plan con los `ORIGEN[activo][tf]` definidos para los 5 activos del diseño, y con los 8 pares. Verde (12 ms). `origen.ts` no cambió (no está en el diff). |
| C7 | OK | Test «C7 · bloque base del tamaño real sin 4h de índices en < 120 s» (`rendimiento.test.ts:52-87`): series 1d de los 5 activos y 4h solo de `xauusd`, `eurusd`, `btcusdt` (l. 69-75), motor real sin `simular`, `codigo` 0, `ms < 120_000`, 24 carpetas `base-`, `fetch` no llamado. Corrió de verdad (reporter verbose): **5061 ms**. |

## Alcance (archivo del diff → dentro / fuera)

| Archivo | §4 de la spec | Veredicto |
|---|---|---|
| `packages/backtest/src/matriz/plan.ts` (+5 −1) | sí (modificar) | dentro |
| `packages/backtest/src/matriz/plan.test.ts` (+24 −10) | sí (modificar) | dentro |
| `packages/backtest/src/matriz/correr.test.ts` (+47 −4) | sí (modificar) | dentro |
| `packages/backtest/src/matriz/rendimiento.test.ts` (+3 −2) | sí (modificar) | dentro |

Alcance NO respetado: `git diff --stat origin/dev...HEAD -- docs/_md packages/backtest/config .github .claude scripts`
→ vacío (Spec, pre-registro, workflows, hooks y scripts intactos). `correr.ts`, `elecciones.ts`, `subir.ts`,
`velas/**`, `corrida/**` no están en el diff. Ningún registro «sin datos» agregado. Ninguna lectura de `data/velas/`
al vuelo en `plan.ts` (la regla sale de `ORIGEN`, constante en código; `validar` sigue exigiendo cada CSV del plan).

## Reglas duras

- **§1.5 intacto:** el cambio no toca ninguna regla fija; `radar-core` no está en el diff (sin `deno:check` necesario).
- **RN-40 / señal fuera de `radar-core`:** no aplica (sin Claude, sin señales); ningún número pre-registrado cambió
  (`packages/backtest/config/**` fuera del diff; hash del pre-registro sin tocar).
- **`docs/_md/` sin cambios** (R4): confirmado por `git diff --stat`. `pnpm spec:check` verde (mapa al día, 118 archivos
  revisados, 0 errores): la cita `Spec §7.1 · D-11` del comentario nuevo en `plan.ts:122` existe.
- **Stack:** sin `@radix-ui`, `asChild` ni `tailwind.config` en el diff (grep: ninguno); sin dependencias nuevas
  (`package.json` y lockfile fuera del diff); tests sin red (`fetchNunca`/`vi.fn`, `https://ejemplo.invalid`, claves de
  prueba ya existentes); `radar-core` sin dependencias (no tocado).
- **Datos / automatización:** sin migraciones, sin n8n, sin escrituras a Supabase; no aplica.
- **Scope de commits:** `fix(backtest)` y `test(backtest)` = IF-01, correcto.
- **Choque spec ↔ Spec (S1 de la spec):** el texto de RN-26 (Spec l. 466: «3 estrategias × 5 activos × 2 timeframes =
  30») y el «Listo cuando» de RF-18 (l. 280: «30 filas nuevas») siguen diciendo 30. La propia Spec no da fuente 4h para
  `^GSPC`/`^NDX` (§7.1 l. 622 y D-11 l. 1045: Yahoo solo diario; §7.1 l. 624 «último recurso diario: Yahoo (sin 4h)»), y
  la decisión es de producto y del responsable (`**Respuesta:**` citada en C1 y C3; SC-04 opción A en
  `RESPUESTAS_TANDA1-20261128.md` l. 209). No es FAIL: el código cumple la respuesta citada (DF-047) y la skill
  `reglas-proyecto` deja esa decisión en Sergio. **Pendiente para el PR:** SE-06 (`RESPUESTAS…` l. 260) debe llevar el
  texto de RN-26 y RF-18 a «combinaciones con datos: índices solo en diario (24)»; ojo que SE-06 dice «(26)» y la cuenta
  correcta es 24 (3 × 8), como explica S2 de la spec. Hasta ese bump, la Spec y el código difieren en esa cifra.

## Comandos que corrí (en la nube, `node_modules` presente; Node 22.23.5, pnpm 9.15.9)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 29` | CUMPLE (salida arriba) |
| `pnpm --filter backtest exec vitest run src/matriz` | 8 archivos, **37 tests en verde**, 5,47 s |
| `pnpm --filter backtest exec vitest run src/matriz --reporter=verbose` | C1, C2, C3, C4, C5, C6, C7, C13 y C17 listados con ✓ (C7 en 5061 ms) |
| `pnpm test` | dashboard 20 archivos / 63 tests · radar-core 25 / 131 · backtest 46 / 206: **todo verde** |
| `pnpm typecheck` | dashboard, radar-core y backtest: Done, sin errores |
| `pnpm lint` | verde |
| `pnpm spec:check` | mapa al día (sha 7fb5f4cd8cbed0e4) · 118 archivos · 0 errores · 0 avisos |
| `pnpm portabilidad:check` | 2 tests, 0 fail |
| `pnpm build` | no corrido: el diff no toca páginas ni configuración (solo `packages/backtest/src/matriz/**`) |

## FAIL

Ninguno.
