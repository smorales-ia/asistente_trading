# La Software Factory instalada en este repo

> Decisión: [ADR-001](decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md). Qué es fábrica y qué es producto: Spec §12.6.
> Cómo opera: `.fabrica/README.md`, skill `fabrica`, `.claude/skills/fabrica/referencia.md`. Decisiones de la fábrica:
> [DF-028](../../.fabrica/brain/decisiones/DF-028-portabilidad.md) (portabilidad) y [DF-039](../../.fabrica/brain/decisiones/DF-039-manifiesto-y-guardia-con-config-remota.md) (manifiesto).

## Versión y origen

- Fábrica **1.1.0** (`.fabrica/VERSION`), instalada el 25-nov-2026 desde `smorales-ia/fabrica` (su repo propio desde
  el 23-nov-2026, commit `31fdef8`) con su instalador: `node <fabrica>/scripts/fabrica/instalar.mjs --desde <fabrica>
  --raiz .`. Reemplaza a la 1.0.0 copiada a mano el 17-nov-2026 desde `if-ejecutiva`.
- Lo propio de este repo (el instalador no lo toca): `factory.config.json` (Spec §16.1), las 4 skills de proyecto
  (`reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion` y `stack-app`, Spec §16.2), `docs/brain/`,
  los desvíos que se declaren en `.fabrica/` (hoy ninguno) y la clave `permissions` de `.claude/settings.json`.
- **Actualizarla:** llega sola. `.github/workflows/fabrica-actualizar.yml` corre los lunes 12:29 UTC (y a mano): si
  `smorales-ia/fabrica` publicó una versión mayor, la instala en una rama y abre el PR con las lecciones de la versión.
  Ese PR es riesgo alto: lo mergea Sergio. Un workflow nuevo o cambiado no llega por esa vía (va en un PR a mano).
- **Llave de tanda vigente:** `.fabrica/llave.json` (`radar-tanda1-20261125`, vence el 25-dic-2026), con el plan en
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`. La borra el PR de la Tanda 1.

## Desvíos frente a la fábrica

**Ninguno desde la 1.1.0** (25-nov-2026): `gate.yml` y `fabrica-motor.yml` leen sus pasos y su red de
`factory.config.json`, y `verificar-brain.mjs` y `spec-mapa.mjs` ya sirven a cualquier repo. Si alguna vez hace falta
uno, se declara en el archivo de desvíos de `.fabrica/` (ruta → motivo, ver `scripts/fabrica/manifiesto.mjs`) para que la actualización automática lo respete.

Al instalar la 1.1.0 se borró `scripts/fabrica/formularios.check.mjs`: era un resto de la 1.0.0 que la fábrica ya no
trae y que el instalador no borra solo. Una actualización futura puede dejar restos así: `manifiesto.mjs verificar`
los muestra como archivos de más.

Fuera del manifiesto, y propios de este repo: `.github/ISSUE_TEMPLATE/*.yml` (textos del producto),
`.github/gitleaks.toml` (regla `supabase-secret-key`) y `.github/workflows/supabase-deploy.yml`.

No existe aquí nada de esto, a propósito: los workflows del proyecto de origen (adaptadores, capturas, medidor-corte,
n8n-*), su configuración del robot de capturas, su archivo de servidores MCP y su launch.json del editor.

## Dos cerebros: el de la fábrica y el del proyecto

Asesoría «dos cerebros» (`docs/_planes/ASESORIA_DOS-CEREBROS-20261119.md`), implementada en la fábrica 1.1.0.

| | Cerebro de la fábrica | Cerebro del proyecto |
|---|---|---|
| Dónde | `.fabrica/brain/`: reglas FA-nn (`reglas.md`), decisiones DF-nnn (`decisiones/`), `respuestas.json` | `docs/brain/`: índice, temas, reglas RO-xx (`reglas/`), decisiones ADR-nnn (`decisiones/`), `.fabrica/aprendizajes/registro.json` |
| Qué guarda | Cómo trabaja la fábrica, para cualquier proyecto | El contexto del Radar: Spec, ambientes, Supabase, decisiones y reglas propias |
| Quién lo cambia | Solo la fábrica (`smorales-ia/fabrica`). Aquí es de solo lectura: viaja en el manifiesto y el candado lo protege | El bibliotecario de este repo, con el OK de Sergio para reglas y decisiones |
| Cómo se actualiza | Solo, con cada versión: `fabrica-actualizar.yml` abre el PR los lunes | Con el trabajo del proyecto |

**El camino de vuelta (lo que el Radar aprende sobre la fábrica):** cada agente marca el alcance de lo que aprende
(`factory`, `proyecto` o `plataforma:<nombre>`). Como este repo es una copia (`proyecto.es_fabrica` = false en
`factory.config.json`), el bibliotecario manda lo de alcance fábrica al buzón (`scripts/fabrica/buzon.mjs`); la fábrica
lo recoge con `fabrica-recoger.yml` (este repo ya está en su lista de proyectos), lo decide con evidencia de varios
proyectos y lo devuelve como FA en la versión siguiente. `respuestas-fabrica.mjs aplicar` cierra aquí la lección enviada.

**Lo que se borró el 25-nov-2026:** los 46 resúmenes de decisiones (números 003 a 092) y las 23 reglas
(su archivo de reglas heredadas) que se habían copiado de `if-ejecutiva` el 17-nov. Cada cita del proyecto pasó a su DF o FA con el
mismo número, y las 23 lecciones del libro mayor se cerraron apuntando a su FA. Las decisiones propias siguen siendo
[ADR-001](decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md) y [ADR-002](decisiones/ADR-002-backtest-en-typescript.md).

## Pruebas de la fábrica que no corren aquí

Ningún archivo excluido. Dos pruebas sueltas omitidas, con su motivo, en `PRUEBAS_OMITIDAS` de
`scripts/producto/test-hooks.mjs`: «código de la factory sin palabras del proyecto» (pendientes 1 y 2) e «INT-1 · C8 · las
dos revisiones de citas…» (pendiente 5).

## Pendientes para la fábrica (se piden en `smorales-ia/fabrica`)

1. `guardia-comandos.mjs` trae la lógica del «plan n8n» de `if-ejecutiva` (DF-070). En un proyecto cuya plataforma de
   automatización es n8n, como este, la prueba de portabilidad lo marca.
2. La prueba de portabilidad revisa también los workflows que el manifiesto declara en `deriva` (son del proyecto:
   aquí, `supabase-deploy.yml`).
3. **Que la actualización entre sola cuando solo trae lo publicado:** `carril-actualizacion.mjs` (FB-18) ya decide si
   el PR de una versión nueva trae solo archivos del manifiesto con su huella, pero ningún workflow lo llama. Engancharlo
   en `auto-merge.yml` es del núcleo de la fábrica. Mientras tanto, el PR semanal de actualización lo mergea Sergio.
4. `capturas.yml` falla en un PR que lo toca si el proyecto aún no tiene `.github/capturas.json`. No es un check
   requerido.
5. `cerebro.mjs comprobar` usa su modo completo (el del repo de origen) en cuanto hay `docs/brain/` y libro mayor, aunque
   `proyecto.es_fabrica` sea false: en una copia con cerebro propio debería quedarse en formato y citas.

## Etiquetas del repo (las crea Claude con `gh label create`)

`fabrica` (disparo) · `revision-sergio` · `en-dev` · `riesgo:bajo` · `riesgo:medio` · `riesgo:alto` ·
`origen:sentry` · `origen:bibliotecario` · `origen:pedido` · `parte-diario` · `actualizar-rama` · `conflicto-dev` ·
`error` · `pedido` · `mejora` · `aprendizaje-a-codigo` · `decision-de-producto`. **No** se crean `fabrica-cuenta-pro` ni
`fabrica-motor-respaldo` ni **`fabrica-pausa`**: son interruptores (existir = encendido). `fabrica-pausa` se creó por error el
17-nov-2026 y tuvo la fábrica en pausa hasta que Sergio la borró el 26-nov; para pausar, se crea; para seguir, se borra.

## Lo que Sergio deja listo una vez (Fase 0)

Ver [visita-1](visita-1.md): ahí está lo que ya hizo Claude el 25-nov-2026 (rama `qa`, environments, ruleset,
auto-merge, permisos de Actions) y lo que falta de Sergio (secretos, ambiente de nube, rutinas, los 3 merges).
