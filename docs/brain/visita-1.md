# Visita 1 de Sergio · arranque (una sola vez)

> De dónde sale: [ASESORIA_PROYECTO-CASI-SOLO-20261125](../_planes/ASESORIA_PROYECTO-CASI-SOLO-20261125.md) §2 y Spec §16.3.
> Claude te acompaña en el chat y te marca cada botón. Aquí no hay ningún valor secreto, solo dónde copiar y dónde
> pegar. Copia siempre con Ctrl+A / Ctrl+C sobre el valor (los botones «Copy» fallan en el navegador de la app).
> **8-dic-2026:** el Radar ya no tiene qa ([ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md)). Lo de qa
> que aparece abajo (rama, environment, secretos, promoción `dev` → `qa`) es historia de esta visita; hoy un cambio
> pasa de `dev` a `main` con un solo PR.

## Lo que ya quedó hecho (25-nov-2026, por Claude con tu autorización)

- La rama `qa`, creada desde `dev`.
- Los environments `dev` (rama `dev`), `qa` (rama `qa`), `produccion` (rama `main`) y `fabrica` (rama `main`), por ahora
  sin secretos.
- El ruleset «proteger dev-qa-main»: PR obligatorio, `gate` y `secretos` en verde, sin borrar ramas ni forzar push,
  sin excepciones.
- En el repo: «Allow auto-merge» activado, y Actions con permiso para abrir PR (lo necesita la actualización
  semanal de la fábrica).

## Lo que hizo Sergio (26-nov-2026, guiado; solo pegó valores)

### 1 · Secretos de Supabase en GitHub (10 min)

GitHub → `smorales-ia/asistente_trading` → Settings → Environments.

**`dev`** → «Add environment secret», cuatro veces:

| Nombre | De dónde lo copias |
|---|---|
| `SUPABASE_PROJECT_REF` | Escribe `vhqszrayahmkgaeofhvr` (no es secreto) |
| `SUPABASE_ACCESS_TOKEN` | Doppler → `iapro` → config `dev` → fila `SUPABASE_ACCESS_TOKEN` |
| `SUPABASE_DB_PASSWORD` | Doppler → `iapro` → config `dev` → fila `SUPABASE_DB_PASSWORD` |
| `SUPABASE_SECRET_KEY` | Supabase → proyecto `iapro-dev` → Project Settings → API Keys → «Secret keys» → crear una llamada `backtest-corrida` y copiarla. Pégala también en Doppler `dev`, en la fila `SUPABASE_SECRET_KEY` |

La cuarta es la que usa la corrida automática del backtest para subir los resultados (RF-12, RF-18).

**`qa`** → tres secretos:

| Nombre | De dónde lo copias |
|---|---|
| `SUPABASE_PROJECT_REF` | Escribe `dhlwmeqvybuzncdsmpxd` |
| `SUPABASE_ACCESS_TOKEN` | El mismo de `dev` |
| `SUPABASE_DB_PASSWORD` | Doppler → `iapro` → config `qa` |

### 2 y 3 · Nube: ya no hacen falta (26-nov-2026)

Claude creó las rutinas «Fábrica · Radar» y «Reanudador · Radar» por API, con el ambiente por defecto de la cuenta, y
Sergio dio acceso a la app de Claude en GitHub a este repo. No hacen falta el token de Doppler, el ambiente `radar`
ni el disparo por API: ver [rutinas-fabrica](rutinas-fabrica.md) §Identificadores.

### 4 · Los 3 merges (5 min) · hechos el 26-nov-2026

> Resultado: PR #1, #3 y #4 mergeados a `dev`, #5 a `qa` y #6 a `main`. `iapro-dev` quedó con `0001` y `0002`
> aplicadas; `iapro-qa` estaba pausado y hubo que reanudarlo ([supabase](supabase.md) §Cómo llega una migración). Con la
> llave en `main`, `fabrica-issues.yml` creó el issue #7 (Tanda 1). La Visita 1 quedó cerrada.

1. El PR de arranque (#1, a `dev`) → botón verde «Merge pull request» cuando el gate esté en verde. Al entrar a `dev`,
   `supabase-deploy` aplica las migraciones en `iapro-dev`.
2. Claude abre al tiro la promoción `dev` → `qa`: la mergeas.
3. Claude abre la promoción `qa` → `main`: la mergeas.

## Lo que pasa después, sin ti

- Con la llave en `main`, `fabrica-issues.yml` crea el issue «Tanda: Radar A · …» (cada 3 h; Claude lo lanza a mano
  apenas llegue a `main` para no esperar) y la fábrica parte sola.
- Te llega un correo cuando el PR de la Tanda 1 está listo para tu merge (= firma del pre-registro). Después, otro con
  el issue «Puerta 1».
- **Vercel queda para la Visita 2**: la consola recién existe cuando la Tanda 1 termina, y el informe de la Puerta 1
  te llega igual por el issue.
