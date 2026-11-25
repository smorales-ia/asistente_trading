# La Software Factory instalada en este repo

> Decisión: [ADR-001](decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md). Qué es fábrica y qué es producto: Spec §12.6.
> Cómo opera: `.fabrica/README.md`, skill `fabrica`, `.claude/skills/fabrica/referencia.md`. Heredados de la fábrica:
> [ADR-028](decisiones/ADR-028-portabilidad.md) (portabilidad) y [ADR-039](decisiones/ADR-039-manifiesto-y-guardia-con-config-remota.md) (manifiesto).

## Versión y origen

- Fábrica **1.1.0** (`.fabrica/VERSION`), instalada el 25-nov-2026 desde `smorales-ia/fabrica` (su repo propio desde
  el 23-nov-2026, commit `31fdef8`) con su instalador: `node <fabrica>/scripts/fabrica/instalar.mjs --desde <fabrica>
  --raiz .`. Reemplaza a la 1.0.0 copiada a mano el 17-nov-2026 desde `if-ejecutiva`.
- Lo propio de este repo (el instalador no lo toca): `factory.config.json` (Spec §16.1), las 4 skills de proyecto
  (`reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion` y `stack-app`, Spec §16.2), `docs/brain/`,
  `.fabrica/desvios.json` (si existe) y la clave `permissions` de `.claude/settings.json`.
- **Actualizarla:** llega sola. `.github/workflows/fabrica-actualizar.yml` corre los lunes 12:29 UTC (y a mano): si
  `smorales-ia/fabrica` publicó una versión mayor, la instala en una rama y abre el PR con las lecciones de la versión.
  Ese PR es riesgo alto: lo mergea Sergio. Un workflow nuevo o cambiado no llega por esa vía (va en un PR a mano).
- **Llave de tanda vigente:** `.fabrica/llave.json` (`radar-tanda1-20261125`, vence el 25-dic-2026), con el plan en
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`. La borra el PR de la Tanda 1.

## Desvíos frente a la fábrica (archivos de la fábrica tocados aquí, con motivo)

| Archivo | Qué cambió | Por qué |
|---|---|---|
| `.github/workflows/gate.yml` | sin el paso «next typegen» ni la variable ficticia de autenticación del build; dos pasos nuevos, `deno:check` y `portabilidad:check` | este repo no es una app Next en la raíz; los pasos del producto son los de Spec §16.1 |
| `.github/workflows/fabrica-motor.yml` | la lista de red del runner (`allowed-endpoints`) es la de este proyecto (Supabase, Deno, Doppler, GitHub) | la propia fábrica lo prevé: «otro proyecto pone la suya» |
| `scripts/brain/verificar-brain.mjs` | el mapa de la Spec (`rutas.spec_mapa`) no se revisa como archivo «vivo»; en los textos de la fábrica (agentes y skills, menos las 4 de proyecto) una ruta, versión o cita que aquí no existe es aviso, no error | el mapa es generado y repite títulos de la Spec que nombran archivos de la Tanda 1; los textos de la fábrica describen su contrato para cualquier repo (nombran archivos de una app Next que aquí no hay) y se arreglan en su repo de origen |
| `scripts/brain/spec-mapa.mjs` | `--refs` no revisa `*.check.mjs` ni `*.test.mjs` | sus fixtures citan secciones de otra Spec (`avance.check.mjs` nombra la sección 1.6.2 de la Spec del proyecto de origen) y ponían rojo `spec:check` |
| `.github/ISSUE_TEMPLATE/*.yml` | textos de ejemplo del producto; ids y opciones intactos | no son de la fábrica (no están en el manifiesto) pero los vigila `formularios.check.mjs` |
| `.github/gitleaks.toml` | nombre del repo, regla `supabase-secret-key`; conserva las reglas y excepciones que exige `gitleaks.check.mjs` | tampoco es del manifiesto; lo corre el job `secretos` |

No existe aquí nada de esto, a propósito: los workflows del proyecto de origen (adaptadores, capturas, medidor-corte,
n8n-*), su configuración del robot de capturas, su archivo de servidores MCP y su launch.json del editor.

## Pruebas de la fábrica que no corren aquí (`scripts/producto/test-hooks.mjs`)

| Prueba | Motivo (hoy) | Qué tendría que cambiar en la fábrica |
|---|---|---|
| `scripts/fabrica/config.check.mjs` | exige que `factory.config.json` sea igual a `POR_DEFECTO` de `config.mjs` (los valores de if-ejecutiva) y compara con archivos de ese proyecto | separar «la config del repo es válida y la leen los scripts» de «la config es la de if-ejecutiva» |
| `scripts/fabrica/portabilidad.check.mjs` | su lista `EXCEPCIONES` nombra archivos del proyecto de origen y falla si una excepción no se usa | excepciones que no fallen cuando el archivo no existe, o leídas de la config |
| `scripts/fabrica/riesgo.check.mjs` | prueba las `reglas_proyecto` del proyecto de origen con sus rutas | fixtures propios en vez de las reglas del repo |
| `scripts/fabrica/base-vigente.check.mjs` | usa `rutas.plantillas_produccion` y las plantillas de correo del proyecto de origen (su carpeta de artefactos, que aquí no existe) | ídem |
| `scripts/fabrica/capturas.check.mjs` | lee `.github/capturas.json` y `capturas.yml`, que aquí no existen (sin app todavía) | saltarse si el robot no está instalado |
| `scripts/fabrica/bateria.check.mjs` | fija los ids de ámbito «factory» de la batería ciega de if-ejecutiva | leer los ids de la batería del repo |
| `scripts/fabrica/entorno.check.mjs` | relanza en tres entornos las pruebas que leen el entorno y alguna de las relanzadas sigue amarrada al origen (sale en rojo adentro, aunque aquí pasa en el proceso principal) | pendiente de aislar cuál; mientras, queda fuera |
| `scripts/fabrica/gitleaks.check.mjs` | necesita el binario de gitleaks: la corre el job `secretos` del gate con `GITLEAKS_OBLIGATORIO=1` | nada: aquí solo se evita el salto silencioso |

Y quince pruebas sueltas que se saltan por nombre (`--test-skip-pattern`, por `NODE_OPTIONS` para que rijan también en
las que `entorno.check.mjs` relanza), con el resto de su archivo corriendo; la lista con motivos está en
`PRUEBAS_OMITIDAS` de `scripts/producto/test-hooks.mjs`: fixtures que suponen la carpeta `lib/`, el scope `cu-002`,
los pasos del gate, los topes de PR, la API simulada del repo de origen, las tareas reales #27/#37/#74 y las 127 RO
del proyecto de origen.

Lo que sí corre (y pasa): el manifiesto, el candado, la guardia, la ceguera, los cierres, el estado, los frenos, el
disparo, los adjuntos, el alcance, los formularios de issue, los workflows, el entorno, el registro y la siembra.

## Lo heredado (ADR y RO de la fábrica)

Los agentes, skills, hooks y plantillas de la fábrica citan por número decisiones (`ADR-003` … `ADR-092`) y reglas
(`RO-03` … `RO-150`) de su repo de origen, y `pnpm brain:check` exige que existan aquí. Se heredan **con su número**:
- `docs/brain/decisiones/ADR-0xx-*.md` (46 archivos con el mismo nombre que en if-ejecutiva): resumen de la decisión,
  fecha, dónde está el texto completo y qué vale aquí. Las decisiones propias de este repo son ADR-001 y ADR-002 y las
  siguientes toman el número después de la última fila «de este repo» del README (los heredados no se renumeran).
- `docs/brain/reglas/fabrica.md`: las 23 RO citadas, resumidas y traducidas a este proyecto.
Los avisos «falta ADR-0xx» y «falta RO-xx» de `brain:check` son esperados.

**Pendientes para la fábrica** (issues en `smorales-ia/if-ejecutiva`, los abre Sergio o el bibliotecario): que la
fábrica viaje con sus ADR y sus RO de alcance «factory»; que `config.check.mjs`, `portabilidad.check.mjs`,
`riesgo.check.mjs`, `base-vigente.check.mjs`, `capturas.check.mjs` y `bateria.check.mjs` pasen en otro repo; que
`gate.yml` no traiga `next typegen` ni la clave ficticia de autenticación; que `recolector.yml` y
`recolector-sentry.mjs` no traigan la org y el proyecto de Sentry del origen; que `alcance.mjs`, `riesgo.mjs`,
`sembrar-registro.mjs` y `verificar-brain.mjs` no nombren las plataformas del proyecto de origen.

## Etiquetas del repo (las crea Claude con `gh label create`)

`fabrica` (disparo) · `fabrica-pausa` · `revision-sergio` · `en-dev` · `riesgo:bajo` · `riesgo:medio` · `riesgo:alto` ·
`origen:sentry` · `origen:bibliotecario` · `origen:pedido` · `parte-diario` · `actualizar-rama` · `conflicto-dev` ·
`error` · `pedido` · `mejora` · `aprendizaje-a-codigo` · `decision-de-producto`. **No** se crean `fabrica-cuenta-pro` ni
`fabrica-motor-respaldo`: son interruptores (existir = encendido).

## Lo que Sergio deja listo una vez (Fase 0)

Ver [visita-1](visita-1.md): ahí está lo que ya hizo Claude el 25-nov-2026 (rama `qa`, environments, ruleset,
auto-merge, permisos de Actions) y lo que falta de Sergio (secretos, ambiente de nube, rutinas, los 3 merges).
