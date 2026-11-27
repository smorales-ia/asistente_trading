# Prototipo v0 · Panel del Radar de Oportunidades (IF-02 e IF-01)

> **Referencia visual, no código de producción** (Spec DE-07 · §8.4). Lo porta la fábrica a `apps/dashboard`
> reemplazando los datos simulados por lecturas a Supabase y RPC. Si algo de aquí choca con la Spec, manda la Spec.

## De dónde sale

- **Chat de v0:** «Radar de Oportunidades»,
  `https://v0.app/nutricionsaludketo-8075s-projects/chat/radar-de-oportunidades-mPPyAES2qkJ`. Es el proyecto de v0 de
  Sergio, modelo v0 Max.
- **Generado el:** 26-nov-2026, por Claude desde el PC, con los prompts de
  [`docs/_planes/PROMPT_V0_RADAR-20261126.md`](../../_planes/PROMPT_V0_RADAR-20261126.md):
  - el Prompt 1 completo;
  - los prompts 2 a 4, uno por mensaje;
  - los prompts 5 y 6 juntos;
  - los prompts 7 y 8 juntos.
- **Bajado el:** 27-nov-2026 con «Download ZIP» del espacio de trabajo de v0 (rama de v0 `v0/parametros-entrar` y las
  siguientes).
- **Lo que no se copió:** `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.gitignore` y `tsconfig.tsbuildinfo`. Este repo
  tiene los suyos, y el workspace de pnpm solo incluye `packages/*` y `apps/*`: esta carpeta no se instala ni se compila.

## Qué trae (14 rutas)

| Interfaz | Ruta | Pantalla |
|---|---|---|
| IF-02 | `/radar` | Señales: señal activa, validaciones, checklist, «Ejecuté» / «Ignoré», lista de hoy. Estados `?vista=vacio` y `?vista=error` |
| IF-02 | `/radar/posiciones` | Posiciones: riesgo abierto, guardián, «Cerré», «Mover stop» (solo a favor) |
| IF-02 | `/radar/journal` | Journal con filtros, notas y exportar CSV (`;` y coma decimal) |
| IF-02 | `/radar/metricas` | Métricas por combinación, curva de capital, propuesta de pausa |
| IF-02 | `/radar/sistema` | Alertas de TradingView, trabajos de hoy, notificaciones fallidas, calendario macro |
| IF-02 | `/radar/parametros` | Versión vigente, borrador con diferencias, una versión al mes, emergencia |
| IF-02 | `/entrar` | Correo y enlace mágico |
| IF-01 | `/backtest`, `/backtest/corridas/[codigo]`, `/backtest/combinaciones`, `/backtest/preregistro`, `/backtest/datos` | Consola del backtest, solo lectura |

Componentes comunes: `components/cifra.tsx` (formato chileno), `components/semaforo.tsx`, `components/estado-badge.tsx`,
`components/boton-guardar.tsx` (regla D), `components/grafico-tradingview.tsx` (recuadro; el widget real lo pone la
fábrica). Tipos en `lib/types.ts`, con los nombres de las columnas de la Spec §6.3. Datos simulados en `lib/*.ts`.

## Auditoría al copiarlo (Spec §8.4 paso 3)

- **0** `@radix-ui` · **0** `asChild` · **sin** `tailwind.config` · **sin** secretos (script de auditoría de la sesión).
- shadcn sobre `@base-ui/react` 1.5 · Tailwind 4 con tokens en `app/globals.css` · Next 16.4.6 · React 19.
- **Avisos que se resuelven al portar:**
  - las versiones vienen con `^`: la fábrica fija versiones exactas;
  - `@vercel/analytics` y el paquete `cn` no van (la función `cn` ya está en `lib/utils.ts`);
  - Next 16.4 frente a la 16.2 de la Spec §2.2: se usa la que fije la fábrica;
  - los dos colores sueltos de `app/layout.tsx` son el `themeColor` del navegador, que el metadato exige literal.

## Diferencias con la Spec que anotó v0 (manda la Spec)

- El 🟢 de «SEÑAL» se cambió por el punto verde del semáforo del panel, para mantener los colores del diseño.
- «Ejecuté» se habilita solo con los 5 puntos del checklist marcados (RN-41), como pedía el prompt.
- Las decisiones («ejecutada», «ignorada», etc.) se guardan en memoria mientras la página está abierta: no hay base de
  datos. Al portar se cambian por las RPC `decidir_senal`, `cerrar_posicion`, `mover_stop` y
  `nueva_version_parametros` (Spec §6.4).

## Cómo se porta (sin chocar con la Tanda 1)

Ver [`docs/_planes/PLAN_PORTAR_PANEL_V0-20261127.md`](../../_planes/PLAN_PORTAR_PANEL_V0-20261127.md).
