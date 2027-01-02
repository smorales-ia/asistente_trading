# Recepción · tarea 166 · aplicador de n8n a prd y workflow `n8n-prd.yml`

## Interfaz
- **Interfaz:** transversal (plataforma de automatización de prd; no es IF-01 ni IF-02).
- **Tipo:** `feat` · **scope:** `radar` (para todo lo que no es IF-01/IF-02, CLAUDE.md §Convención de commits).

## Requisitos
- **Spec §9.4** (línea 1229, 7 líneas): `.github/workflows/n8n-prd.yml` valida los JSON de `prd/` en PR; en `main` planifica y aplica con `scripts/n8n/aplicar.mjs` solo con `N8N_PRD_APLICAR_HABILITADO=true`; secretos `N8N_API_KEY_PRD` y `N8N_PRD_URL` solo en el environment `produccion`; un workflow apagado en prd se actualiza y no se enciende.
- **Spec §9.3** (línea 1219, 10 líneas): prd se arma solo con lo derivado; `aplicar` no lee `n8n/workflows/pruebas/`.
- **Spec §12.6 regla 5** (línea 1347 de la sección, 26 líneas; reglas 5 y 6 en líneas 1362–1366): `docs/INSTALL.md` debe nombrar `infra/n8n/` y `scripts/n8n/aplicar.mjs`. Fuera de esta tarea salvo que el redactor lo incluya.
- **RNF-06** (línea 1255, §10): errores sin secretos. **RNF-11** (línea 1260): portabilidad.
- **RF-31** (línea 384, §4.3) y **RF-39** (línea 392, §4.3): el issue dice que no cubren el despliegue a prd. Es un ⚠ de alcance: la spec §9.4 describe la pieza, pero ninguna RF la nombra (ver Dudas).

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `scripts/n8n/aplicar.mjs` | a crear (no existe) | modos `planificar` y `aplicar`; Spec §9.4 |
| `scripts/n8n/aplicar.test.mjs` | a crear (no existe) | cliente de n8n mockeado, sin red (RT-08, DE-12) |
| `scripts/producto/n8n-prd.check.mjs` | a crear (no existe) | check del workflow al estilo de `scripts/producto/supabase-deploy.check.mjs` (existe) |
| `.github/workflows/n8n-prd.yml` | a crear (no existe) | **ruta que ningún agente puede escribir** (`.github/**`, candado) |
| `infra/n8n/{pruebas,prd}/Dockerfile` | a crear (no existe; `infra/n8n/README.md` sí existe) | opcional en el issue (punto 4); fuera de alcance salvo que se decida lo contrario |
| `scripts/n8n/derivar-prd.mjs`, `n8n/workflows/prd/*.json`, `n8n/workflows/pruebas/*.json` | existen | no se tocan según el issue |

## Riesgo previsible
- **Alto, y bloqueo de candado:** `.github/workflows/n8n-prd.yml` cae en `.github/**` (riesgo alto, `scripts/fabrica/riesgo.mjs`; candado por agente de la referencia: ningún agente escribe `.github/`). La tarea quedará **BLOQUEADA** más adelante para `<responsable>`, salvo que se resuelva por otra vía (p. ej. que el responsable copie el workflow).
- **Escritura a producción:** el workflow aplica a `radar-n8n-prd` (host marcador `radar-n8n-prd.pendiente.invalid`, `factory.config.json`). Ninguna sesión ni test escribe a prd; los tests van con mocks (`plataforma-automatizacion` §Nunca en tests).
- **Secretos:** `N8N_API_KEY_PRD` y `N8N_PRD_URL` nunca se imprimen ni se escriben (RNF-06); el revisor de seguridad lo mira.
- `scripts/n8n/aplicar.mjs` es al menos medio (`plataforma-automatizacion`, riesgo).

## Pedidos hermanos
Ninguno. El issue no deja nada a «otro pedido». El issue menciona que `RD-humo` (otro issue) y `docs/INSTALL.md` (PR aparte) van por su lado; no son alcance de esta tarea.

## Dudas
1. **Dónde se construye (¿RF-31 ampliada o RF nueva?):** el issue supone «alcance de RF-31 ampliado o RF nueva con bump de la Spec». Lo decide el redactor; no es decisión de producto (el issue lo dice). Si es RF nueva, exige bump de versión y `pnpm spec:mapa`.
2. **`.github/workflows/n8n-prd.yml`:** ruta bloqueada por candado (ver Riesgo). Pregunta para `<responsable>`: ¿lo copia él o se lleva en otra tanda con llave?
3. **`infra/n8n/{pruebas,prd}/Dockerfile`:** el issue lo deja «si cabe». Propuesta: cerrarlo aparte (no cabe en esta tarea por el candado de `infra/n8n/prd/**`, riesgo alto).
4. **Tamaño:** el issue pide tres piezas (script, workflow, check) más tests. Una RF por tarea (skill `reglas-proyecto`): si el redactor ve que son dos RF, propone partirlo.

No hay decisión de producto ni `BLOQUEADO` de primera línea: la Spec §9.4 ya describe la pieza. `N8N_PRD_APLICAR_HABILITADO` queda apagado por defecto.
