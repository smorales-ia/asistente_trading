# Reglas de `.claude/hooks/`

- `guardia-comandos.mjs` revisa cada comando de Bash/PowerShell completo ([ADR-008](../../docs/brain/decisiones/ADR-008-guardia-de-comandos.md)). Una regla de permisos
  nueva se agrega aquí **con su caso de prueba** en `guardia-comandos.check.mjs`, no solo a `deny` en
  `settings.json`. Modificar el guardia toca los permisos de Claude: requiere el OK explícito de Sergio antes de editar.
- Adjuntos de un pedido (AD4, OK de Sergio 2-nov-2026 · DA7, RO-146): el guardia bloquea bajarlos sin
  `adjuntos.mjs` (un enlace `github.com/user-attachments` en un comando), ejecutar, abrir o descomprimir lo que hay
  en `.fabrica/tareas/<N>/adjuntos/`, y `git add -f`. Solo mira el comando escrito, no los scripts que lanza.
  Excepción al «no mergear»: PR del plan n8n a `dev`, desde el PC y en verde ([ADR-070](../../docs/brain/decisiones/ADR-070-merge-n8n-desde-el-pc.md)).
  Desde ADR-060 (OK de Sergio 5-nov-2026) bloquea también lanzar otro `claude` (o `@anthropic-ai/claude-code`, o las
  banderas `--dangerously-skip-permissions` y `--setting-sources`), `set` solo y nombrar la credencial del motor de respaldo.
- Desde AA13 el guardia lee `factory.config.json` de `refs/remotes/origin/<integración>` (dos lecturas con
  `git cat-file`, hasta `TOPE_GIT_MS` = 15 s cada una: 3 s no alcanzaba en Windows), nunca del árbol de trabajo; sin config legible bloquea todo salvo `git fetch origin`, y
  bloquea falsificar esa copia local ([ADR-039](../../docs/brain/decisiones/ADR-039-manifiesto-y-guardia-con-config-remota.md)). Sin humano, `remoto-al-dia.mjs`
  (SessionStart, OK de Sergio 3-nov-2026) hace ese fetch y `set-head --auto` al abrir la sesión; nunca bloquea ([ADR-052](../../docs/brain/decisiones/ADR-052-remoto-al-dia-al-arrancar.md)).
  Un cambio en un archivo de esta carpeta exige regenerar `.fabrica/manifiesto.json` (RO-150).
- Para correr un script, escribe su ruta completa y literal: con variables (`"$s\x.py"`) el guardia no puede abrirlo y
  lo bloquea (reglas RO de comandos: `docs/brain/reglas/comandos.md`). Pruebas: `pnpm test:hooks` (runner de Node, sin
  dependencias); los comandos peligrosos de ejemplo llevan una «~» en la palabra clave para que el guardia no bloquee su archivo.
- «Sin humano» lo decide `sin-humano.mjs`: la nube (`CLAUDE_CODE_REMOTE=true`) o el motor de respaldo de GitHub Actions
  (`FABRICA_SIN_HUMANO=1`, en su paso `claude`, o puesta por el responsable en el entorno de su PC cuando no va a estar · [DF-111](../../.fabrica/brain/decisiones/DF-111-interaccion-nula-del-responsable.md); nunca `GITHUB_ACTIONS`, que también es el gate · [ADR-060](../../docs/brain/decisiones/ADR-060-motor-de-respaldo-entre-cuentas.md)).
  Así actúan `nube-sin-preguntas.mjs`, `nube-sin-permisos.mjs` (PermissionRequest: niega con JSON, este evento ignora
  `exit 2`) y `cierre-director.mjs` (Stop); `doppler-env.mjs` y `deps-nube.mjs` (sin `node_modules`, `pnpm install`; #570) solo en la nube.
  `cierre-constructor.mjs` (SubagentStop del constructor) y `resumir-salida.mjs` (PostToolUse de Bash) actúan en
  todas partes. Los cuatro de AM9 nunca bloquean por un error propio (sin `onFailure`); los de cierre frenan una
  sola vez (`stop_hook_active`). OK de Sergio 1-nov-2026, [ADR-027](../../docs/brain/decisiones/ADR-027-hooks-de-cierre-y-topes.md).
  `cierre-director.mjs` lee el prefijo de tarea de `factory.config.json` (AA11, [ADR-031](../../docs/brain/decisiones/ADR-031-scripts-leen-config.md)).
  `memoria-pendiente.mjs` (SessionStart, AA8, OK de Sergio 1-nov-2026) solo en el PC: avisa las memorias del PC
  sin pasar al brain; nunca bloquea (sin `onFailure`) y se llama con `CLAUDE_PROJECT_DIR`, no con ruta relativa.
- `candado.mjs` (agente `constructor`; desde AM8 también los otros 11 agentes con `--agente <nombre>`: cada uno escribe
  solo sus informes, ADR-024) y `ceguera.mjs` (agente `auditor-ciego`) actúan solo con `--siempre` (hook del frontmatter)
  o si `agent_type` es el suyo (respaldo en `settings.json`); en una sesión normal dejan pasar todo. ADR-015.
- **Llave de tanda** ([ADR-107](../../docs/brain/decisiones/ADR-107-llave-de-tanda.md), OK de Sergio 19 y 20-nov-2026): `llave.mjs` decide si `.fabrica/llave.json` abre algo; la lee solo de `refs/remotes/origin/<integración>`, nunca del árbol de trabajo. Dos listas fijas (cambiarlas pide el OK de Sergio): `RUTAS_ABIERTAS` (lo que el candado deja escribir en la rama de una tanda de la llave) y `NUCLEO` (esta carpeta, `settings.json`, la llave, `gate.yml`, `auto-merge.yml` y `scripts/fabrica/llave.mjs` con su prueba), que no se abre nunca.
  `llave.mjs`, `candado.mjs` y la guardia importan solo `node:` y archivos de esta carpeta, nunca de `scripts/`: lo que la llave abre no decide permisos (lo prueba `scripts/fabrica/llave.check.mjs`). `llave-pruebas.mjs` es solo el ayudante de las pruebas.
- La guardia acepta `herramientas[]` en la config (ADR-107): suma sus hosts e identificadores de producción a lo que ya protege; salta lo que no entiende y sin la lista no cambia nada.
- Un hook bloquea con `exit 2` (stderr le llega a Claude como motivo). Ante una entrada que no puede leer, un hook de seguridad bloquea;
  si el hook mismo se cae (error, timeout, sin Node), el guardia, el candado y la ceguera también bloquean: llevan `onFailure: block` (AM2, OK de Sergio 31-oct-2026).
- `settings.json` limita los subagentes a un nivel (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1`, AM2: el director lanza agentes; un agente no lanza otros).
  Los hooks corren en la carpeta de la sesión y los de `settings.json` van con ruta relativa (`node .claude/hooks/…`): un `cd` que se quedara en otra carpeta los dejaría sin archivo y, con `onFailure: block`, bloquearía todo (#123, 1-nov-2026); por eso `CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR=1` devuelve cada comando a la raíz del proyecto (OK de Sergio, 1-nov-2026).
- **Latido y lease** ([DF-109](../../.fabrica/brain/decisiones/DF-109-latido-lease-y-relanzador.md), OK de Sergio 7-dic-2026): `latido.mjs` (PreToolUse y PostToolUse, matcher `*`) corre en cada herramienta de la sesión y de sus subagentes; sin marca de lease en `.git/` sale al tiro. Solo cuenta la marca de la tarea de la rama actual: late en segundo plano cada `motores.vigia.latido_min` y, si esa marca está perdida (o un `ls-remote` muestra que la punta del lease no es suya), bloquea `git push` y lanzar agentes. `corte-sesion.mjs` (StopFailure) y el segundo Stop de `cierre-director.mjs` dejan la tarea en relevo con `scripts/fabrica/corte.mjs`. Ninguno bloquea por un error propio (sin `onFailure`). `lease-marca.mjs` (solo `node:`) lee y escribe las marcas. Sin humano y con ese lease tomado, la guardia bloquea además `git pull`, `rebase` y el `reset`/`merge` que nombra la rama de la tarea.
