# Bibliotecario · tarea #132 (borrador para el barrido, no es decisión)
Base: capturas válidas (200 ítems, 185 firmas). 40 capturas inválidas, saltadas (abajo). `cap` = `aprendizajes/`.
| ítem (agrupado) | firma | ¿existe? (o alias de) | destino propuesto | evidencia (cap:línea) |
|---|---|---|---|---|
| Regla D: estado dentro de `<form action>` no se pinta (doble envío) y toast en `useEffect` se pierde al desmontar | `ui/regla-d-estado-dentro-de-accion` | nueva; alias `ui/estado-en-vuelo-dentro-de-transicion`, `ui/toast-en-efecto-de-componente-desmontado` | RO (costo alto, vuelta) + línea en `stack-app`; test | 05-revisor-codigo-bloque8-vuelta2:26 y :41 · 05-revisor-ux-bloque8-vuelta2:20 y :41 |
| Mock con más datos o forma distinta que la base (fuga) | `tests/mock-con-forma-real` | nueva; alias `tests/mock-con-forma-inventada` | RO en `reglas/tests.md` | 05-revisor-codigo-bloque2-vuelta1:25 · 03-constructor-bloque2-vuelta2:22 |
| Cada bloque pasa solo y el dato entre bloques no calza | `tests/contrato-json-entre-bloques` | nueva | RO en `reglas/tests.md`; test de contrato | 02-probador-rojo-bloque10:18 |
| pgTAP de un bloque cerrado se rompe con semilla o trigger posterior (3 veces) | `pgtap/conteo-tabla-entera-rompe-con-semilla` | nueva; alias `tests/pgtap-conteo-absoluto-roto-por-semilla-posterior` | RO en `reglas/tests.md`; check | 06-aprobador-bloque10-vuelta1:26 · 03-constructor-bloque10-vuelta1:37 · 06-aprobador-bloque8-vuelta1:55 |
| Test que barre todo el dashboard choca con la otra interfaz | `tests/barrido-de-ausencia-alcanza-otra-interfaz` | nueva; alias `test/propiedad-global-atada-al-app-y-no-a-la-interfaz`, `tests/solo-lectura-barrido-app` | RO en `reglas/tests.md` | 06-aprobador-bloque8-vuelta1:32 · 02-probador-rojo-bloque8-vuelta2:19 · 04-probador-gate-bloque8-vuelta1:21 |
| Copia en nodo Code de n8n sin test de identidad (la skill ya lo pide) | `tests/copia-en-nodo-code-sin-test` | dice `plataforma-automatizacion` | fuga de la skill; bitácora | 02-probador-rojo-bloque4-vuelta2:18 |
| `deno check` reescribe `package.json` sin `--config` y deja `deno.lock` | `comandos/deno-migra-workspace` | nueva; alias `deno/migra-workspace-package-json`, `comandos/deno-lock-residual` (ver `entorno/deno-en-el-gate`) | RO en `reglas/comandos.md`; el lock, issue a código | 08-auditor-ciego:95 y :154 · 03-constructor-bloque2-vuelta1:29 y :50 |
| pgTAP sí corre en la nube sin Docker; el brain dice que no | `supabase/pgtap-sin-docker-ni-ci` | existe (enviada) | dato de `docs/brain/supabase.md:56` | 03-constructor-bloque1-vuelta1:45 |
| Recepción da «a crear» un workflow que ya existe (fuga) | `factory/recepcion-premisa-archivo-existente` | alias de `fabrica/ro-48` (FA-48) | sumar fuga; buzón | 01-redactor-spec-RF-22:73 · 01-redactor-spec-RF-39:52 |
| Criterio «el diff no toca X» falla en el diff de la tanda (fuga) | `spec/criterio-diff-en-tanda` | alias de `tanda/specs-paralelas-sin-cruce` / `git/diff-de-bloque-en-tanda` (enviadas) | sumar; buzón | 08-auditor-ciego:51 |
| Candado: corta lecturas/copias (falsos positivos); el probador en rojo no puede escribir pgTAP | `factory/candado-falsos-positivos` · `factory/candado-probador-pgtap-y-fixtures` | existen (enviadas) | sumar ocurrencias | 02-probador-rojo-bloque4-vuelta2:40 · -bloque8:47 · -bloque1:17 |
| Edge Functions fuera del gate de Vitest | `tests/edge-functions-fuera-del-gate` | nueva | issue a código (gate) | 01-redactor-spec-RF-23:107 · 01-redactor-spec-RF-24:119 |
| Lectura PostgREST sin rango se corta en 1.000 filas | `api/postgrest-corte-en-max-rows` | nueva | RO; check | 05-revisor-codigo-bloque2-vuelta1:43 |
| Edge Function con service role debe validar el bearer | `api/edge-function-bearer-service-role` | nueva | línea en `plataforma-datos` | 05-revisor-seguridad-bloque2-vuelta1:44 |
| Supabase da permisos por defecto a tablas y funciones nuevas | `secretos/supabase-default-privileges` | parecida: `secretos/tabla-solo-por-rpc-revocar-service-role` | línea en `plataforma-datos` (crítico a juicio del barrido) | 03-constructor-bloque1-vuelta1:29 |
| `grep -E` con `\d` devuelve vacío en un barrido de secretos | `comandos/grep-ere-sin-d` | nueva | RO en `reglas/comandos.md` | 05-revisor-seguridad-bloque8-vuelta2:47 |
| Script de riesgo no mira `config.toml` ni cron con `pg_net` | `factory/riesgo-supabase-config-toml` | nueva | issue a código; buzón | 07-revisor-riesgo:24 y :108 |
| RN-43 nombra dos reglas distintas | `spec/rn-43-doble` | ver `spec/huecos-tanda-1` | issue `decision-de-producto` | 01-redactor-spec-RF-23:89 · 01-redactor-spec-RF-30:108 |
| Datos viejos: `seed.sql` nombra qa; brain sin `db lint` ni URL de n8n en Vault | `brain/seed-menciona-qa`, `brain/supabase-validar-sin-db-lint`, `spec/vault-sin-url-n8n` | nuevas | dato de `supabase.md` / issue | 01-redactor-spec-RF-22:91 · -RF-39:70 · -RF-29:94 |
El resto (hallazgos bajos, `regla_aplicada`, decisiones tomadas): sumar ocurrencia o cita; bitácora en 1 entrada agrupada.
## Capturas inválidas (esquema), saltadas
- `01-redactor-spec-`: INT-1, RF-26, RF-27, RF-28, RF-31, RF-36, RF-37. `02-probador-rojo-bloque7`.
- `03-constructor-`: bloque3-v1, bloque4-v1, bloque4-v2, bloque6-v1, bloque7-v1, bloque7-v2, bloque8-v1, v2, v3.
- `04-probador-gate-`: bloque2-v1, v2, bloque7-v2, bloque8-v2, v3.
- `05-revisor-seguridad-`: bloque10-v1, v2, bloque2-v2, bloque3-v1, bloque7-v1, v2, bloque8-v3.
- `06-aprobador-`: bloque1-v1, v2, bloque2-v1, bloque3-v1, bloque4-v1, v2, bloque6-v1, bloque7-v2, bloque8-v2, v3. `09-director`.
- Causas vistas: `resumen` > 200; `reglas_relacionadas` con FA/RT/RNF/«Regla D»; id o enum fuera del esquema; campos de más o faltantes.
- Ojo, barrido: ahí hay ítems caros que conviene rescatar a mano: NaN en RPC, `parametros` que falla abierto, trigger que rompe pgTAP, doble envío (aprobador b1, b2, b4, b8) y vacíos de Spec altos (INT-1, RF-28).
## `lecturas.no_encontrado` (51 en capturas válidas; candidatas a índice y batería)
- Repetida (seguridad): cuál es el archivo de `reglas/` de la «capa de servidor» (05-revisor-seguridad bloques 1, 2, 4, 6, 8).
- Supabase/pgTAP: IP real y `x-forwarded-for`; pgTAP sin Docker; `$env` en n8n; URL de `RD-notificar` en Vault.
- Huecos entre RF: `alert_name`, hi/lo del Pine, precios del guardián, `horario_mercado`, clúster anti_usd, violaciones de `mover_stop`, financiación en R, textos de avisos y toasts, columnas de CSV y `metricas_mensuales`, `pine_hash`, `alertas_tv`, reintento de notificación.
- Código: forma de `combinaciones.params`, primera fila de `parametros`, código compartido entre Edge Functions, Regla D con dos botones, sesión solo en el layout.
- Tanda: número de migración por bloque, RF sin fixtures en la nube, quién arregla el pgTAP de un bloque cerrado, renumeración frente a `alcance.mjs`.
