# Visita 1 de Sergio · arranque (una sola vez)

> De dónde sale: [ASESORIA_PROYECTO-CASI-SOLO-20261125](../_planes/ASESORIA_PROYECTO-CASI-SOLO-20261125.md) §2 y Spec §16.3.
> Claude te acompaña en el chat y te marca cada botón. Aquí no hay ningún valor secreto, solo dónde copiar y dónde
> pegar. Copia siempre con Ctrl+A / Ctrl+C sobre el valor (los botones «Copy» fallan en el navegador de la app).

## Lo que ya quedó hecho (25-nov-2026, por Claude con tu autorización)

- La rama `qa`, creada desde `dev`.
- Los environments `dev` (rama `dev`), `qa` (rama `qa`), `produccion` (rama `main`) y `fabrica` (rama `main`), por ahora
  sin secretos.
- El ruleset «proteger dev-qa-main»: PR obligatorio, `gate` y `secretos` en verde, sin borrar ramas ni forzar push,
  sin excepciones.
- En el repo: «Allow auto-merge» activado, y Actions con permiso para abrir PR (lo necesita la actualización
  semanal de la fábrica).

## Lo que haces tú (unos 45 minutos)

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

### 2 · Token de Doppler para la nube (3 min)

Doppler → `iapro` → config `dev` → Access → Service Tokens → «Generate» → nombre `nube-claude-code`, solo lectura.
Cópialo: lo pegas en el paso 3 y no vuelve a mostrarse.

### 3 · Ambiente de nube y rutinas en claude.ai/code (20 min)

Todo lo que hay que pegar está en [rutinas-fabrica](rutinas-fabrica.md):
1. Ambiente `radar`: red «Limitada» con los dominios de la lista; variables `BASH_DEFAULT_TIMEOUT_MS` = `600000` y
   `DOPPLER_TOKEN` = el token del paso 2; el script de arranque.
2. Rutina «Fábrica»: repo `smorales-ia/asistente_trading`, modelo Opus 5.5, ambiente `radar`, sin conectores, las
   instrucciones. Al guardar: «Add API trigger» → «Generate token». **La URL y el token se ven una sola vez**: pégalos
   al tiro en GitHub → Settings → Environments → `fabrica`, como `FABRICA_FIRE_URL` y `FABRICA_FIRE_TOKEN`.
3. Rutina «Reanudador»: igual, programada «Cada hora». Claude le cambia después el minuto a `:52`.

### 4 · Los 3 merges (5 min)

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
