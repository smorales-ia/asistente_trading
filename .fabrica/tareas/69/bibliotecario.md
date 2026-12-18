# Bibliotecario · tarea #69 (modo tarea · borrador para el barrido)

Tarea completa (vueltas 1, riesgo alto, etapa `pr`). Copia de la fábrica (`es_fabrica: false`). Registro y aliases consultados: ninguna firma de abajo existe aún (solo lectura). Grep de síntoma en `docs/brain/`, `**/CLAUDE.md`, `.claude/skills/`: la regla de la clave secreta vive solo en `plataforma-datos` (lo que quedó viejo).

| ítem | firma propuesta | ¿existe? | destino propuesto | evidencia |
|---|---|---|---|---|
| recepcion-01, redactor-spec-01, revisor-seguridad-01, aprobador-01, auditor-ciego-01, director-01 (6 capturas, mismo hecho) | `reglas/skill-datos-clave-secret-pc` | nueva | Skill de proyecto (no RO): `plataforma-datos` dice «secret solo en Edge/n8n/Actions» pero Spec DE-12/RT-12 y Sergio permiten el PC (bucket `datos-mercado`, `iapro-dev`). Va al carril reglas (FA-03) como `[.claude]`: 1 línea de excepción acotada. Costo alto (6 agentes, riesgo subió a alto) | 00-recepcion.json:41; 08-auditor-ciego.json (lecturas) |
| revisor-riesgo-01/02 | `factory/riesgo-clave-secret-desde-pc` | nueva | Bitácora; la regla de riesgo ya la suma `riesgo.reglas_proyecto`: proponer que `plataforma-datos` §revisor-riesgo diga «comando con SECRET_KEY desde el PC = alto» | 07-riesgo.json |
| redactor-spec-02 | `backtest/cache-necesita-manifest-local` | nueva | Bitácora (1 tarea, costo bajo) | 01-redactor-spec.json |
| redactor-spec-03 | `spec/meses-sin-datos-no-viajan-semilla` | nueva | **Duda para Sergio** (decisión de producto pendiente), no RO | 01-redactor-spec.json |
| probador-rojo-01 | `tests/contrato-fijado-por-test` | nueva | Solo captura | 02-probador-rojo.json |
| constructor-02 | `entorno/import-type-stripping` | nueva; pariente de `entorno/node-strip-types-workspace` → posible alias | Sumar ocurrencia al pariente | 03-constructor-vuelta1.json |
| constructor-03 | `tests/pedido-nuevo-corre-suite-completa` | nueva | Bitácora | 03-constructor-vuelta1.json |
| revisor-seguridad-02 | `secretos/ruta-segura-igual-que-la-corrida` | pariente de `secretos/ruta-desde-configuracion-sin-acotar` → alias probable | Sumar ocurrencia; si ya tiene RO, cuenta como fuga | 05-revisor-seguridad-vuelta1.json |
| revisor-seguridad-03 | `supabase/host-destino-en-salida` | **existe** (también alcance `plataforma:supabase`) | Sumar ocurrencia; en una copia el alcance `plataforma:*` va al buzón de salida (firma ya existente: no reenviar) | 05-revisor-seguridad-vuelta1.json |
| revisor-seguridad-04, auditor-ciego-02 | `backtest/semilla-sha-sin-recalcular` | nueva | Bitácora (`verificar-datos` lo cubre; código ya lo comprueba) | 05-revisor-seguridad / 08-auditor-ciego |
| constructor-01 | `factory/reutilizar-antes-de-copiar` (FA-125) | regla_aplicada | Solo cita | 03-constructor-vuelta1.json |
| auditor-ciego-03 | `factory/ceguera-auditor-carpeta` | **existe** | Sumar ocurrencia (regla aplicada, sin fuga) | 08-auditor-ciego.json |
| director-02 | `factory/reanudar-tras-desbloqueo-misma-sesion` | nueva; alcance `factory` | Buzón de salida (`para-la-fabrica.json`) solo si trae síntoma, causa y prevención; si no, no se envía | 09-director.json |

## Capturas inválidas
Ninguna (04 y 05-revisor-codigo sin ítems, válidas).

## `lecturas.no_encontrado` (carril reglas: índice/tema + batería)
1. DE-12 no tiene fila en `docs/brain/spec-mapa.md` (Spec §2.3, l.169): revisar si `pnpm spec:mapa` indexa DE-xx; pregunta con `ambito: spec`. Repetida en 00 y 01.
2. `docs/brain/reglas/` solo trae README, comandos y tests: la capa de servidor la describen las skills (05-seguridad). Aclararlo en `INDICE.md`.
3. ¿SECRET_KEY desde el PC, alto o medio? (07, 08): se resuelve con la línea de excepción en `plataforma-datos` (fila 1).

## Notas para el barrido
- Números vía `recolectar-senales.mjs tarea 69`, no a ojo.
- Este borrador reemplaza al anterior (escrito cuando la tarea estaba bloqueada).
