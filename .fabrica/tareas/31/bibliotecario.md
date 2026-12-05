# Bibliotecario · modo tarea · #31 (borrador para el barrido, no una decisión)

Capturas leídas: 11 en `aprendizajes/` (todas válidas salvo `02-probador-rojo.json`, ver abajo). Estado: etapa `pr`, 1 vuelta, riesgo medio. Reemplaza el borrador anterior (solo leyó 2 capturas).
Registro leído solo en lectura (firma y alias).

| ítem | firma | ¿existe? | destino propuesto | evidencia |
|---|---|---|---|---|
| redactor-spec-01 | spec/viernes-validez-4h | no | issue pedido `decision-de-producto` (RN-37 vs RN-06 en 4h) | 01:redactor-spec l.530, l.392 de la Spec |
| redactor-spec-02 | spec/viernes-feriados | no | issue `decision-de-producto` (Spec l.270 vs issue l.18) | 01-redactor-spec.json |
| redactor-spec-03 | metodo/spec-reemplaza-tests-previos | no | captura → bitácora (alcance factory: buzón/fábrica si se repite) | vetos-simular.test.ts:80 |
| probador-01 | tests/typecheck-por-paquete | no (parecida a alias de entorno/node-modules-parcial-monorepo) | captura; probable alias de esa | 02-probador-rojo.json |
| constructor-01 | entorno/node-modules-incompletos | alias de entorno/node-modules-parcial-monorepo | sumar ocurrencia (FA-138 aplicada, no fuga) | 03-constructor:comando pnpm typecheck |
| constructor-02 | metodo/premisa-medida | no | solo cita (regla_aplicada FA-48) | simular.ts |
| constructor-03 | factory/captura-fuera-de-schema | no | captura; factory → buzón. Ver 02-probador-rojo | 03-constructor-vuelta1.json |
| revisor-seguridad-01 | tests/radar-core-puro | no | solo cita (regla aplicada) | grep C8, simular.ts:286 |
| revisor-seguridad-02 | secretos/grep-falso-positivo-ce2 | no | factory (candidata): buzón; no toca agente aquí (FA-143) | 01-spec.md l.72 (CE2) |
| aprobador-01 | factory/gate-sha-vigente | alias de factory/gate-sha-vs-head | sumar cita | git diff --stat 35a033c HEAD |
| aprobador-02 | tests/criterio-regresion-pasa-en-rojo | no | captura → bitácora | 02-pruebas.md (C5) |
| revisor-riesgo-01 | factory/riesgo-motor-compartido | no | solo cita (regla de proyecto bien clasificada) | riesgo.mjs origin/dev HEAD |
| revisor-riesgo-02 / auditor-ciego-03 | spec/prereg-desalineado-con-motor | no (2 capturas, misma tarea) | bitácora; se cierra al entrar el PR #38 | prereg.md:30 |
| auditor-ciego-01 | entorno/monorepo-dependencias-parciales | alias de entorno/node-modules-parcial-monorepo | sumar ocurrencia (2.ª captura de la misma tarea) | 08-auditor-ciego.json |
| auditor-ciego-02 | spec/viernes-sin-vela-siguiente | no | issue `decision-de-producto` (en vivo no hay vela i+1) | simular.ts:286, 01-spec.md:40 |
| director-01 | reglas/prereg-ok-skill-vs-claude-md | no | costo alto (3 bloqueos): RO o línea en skill `reglas-proyecto` («salvo OK escrito de Sergio en el issue»), carril reglas con botón de Sergio | 09-director.json:26 |
| director-02 | pr/borrador-de-bloqueo-tras-desbloqueo | no | factory (DF-108/DF-008): buzón de la fábrica, no editar skill de fábrica | 09-director.json:36-48 |

## Capturas inválidas
- `02-probador-rojo.json`: `evidencia` es texto (debe ser lista de objetos) y `destino_sugerido: "proyecto"` fuera del enum (lo notó constructor-03).

## lecturas.no_encontrado
- recepcion: «¿Dónde vive el freno del viernes?» (vetos.ts y simular.ts, por Grep de `bloqueaViernes`; `INDICE.md` sin esa fila) → fila de índice y pregunta de batería ciega (ámbito proyecto), carril reglas.
- redactor-spec: «¿RN-37 aplica a 4h?» → mismo tema que redactor-spec-01 (Duda para Sergio).
- auditor-ciego: «¿Cómo se instala Deno?» → respuesta en `package.json` (devDependency 2.9.6, `pnpm install --frozen-lockfile`); corregir índice o tema `comandos`.
