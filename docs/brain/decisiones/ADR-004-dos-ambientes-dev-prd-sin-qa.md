# ADR-004 · Dos ambientes, dev y prd: el Radar no tiene qa

- **Fecha:** 8-dic-2026 · **Decidió:** Sergio · **Estado:** vigente al llegar a `dev` · **Reemplaza:** el punto 3 de
  [ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md) (dev → qa → prd)
- **Normado en:** Spec §2.3 DE-06, §4 RF-39, §12.1, §12.2, §12.4 y §16.1 (v1.2.1).
- **Código:** `factory.config.json` · `.github/workflows/supabase-deploy.yml` · `.github/workflows/supabase-test.yml` ·
  `n8n/workflows/pruebas/RD-despertador.json` · [ambientes](../ambientes.md) · [supabase](../supabase.md)

**Contexto.** Desde la v1.0.1 de la Spec el Radar tenía tres ambientes, igual que la fábrica: `dev`, `qa` y `prd`.
`qa` costaba un segundo proyecto Supabase Free (`iapro-qa`, que se pausaba sin uso y obligaba a despertarlo), una
config más en Doppler, un environment más en GitHub y una promoción más por cambio. Sergio, el 8-dic-2026: «el
proyecto del radar de oportunidades, solo tendrá dev y prd. qa no tendrá. para evitar pagar en supabase y en otra
herramienta.»

**Decisión.**
1. **Dos ambientes: `dev` (rama `dev`, `iapro-dev`) y `prd` (rama `main`, se crea en la Puerta 2).** Un cambio pasa de
   `dev` a `main` con un solo PR y el clic de Sergio. `factory.config.json` lleva `ramas_promocion: ["main"]` (la
   fábrica acepta una sola) y saca `qa` de `ramas_protegidas` y el host de `iapro-qa` de `hosts_api`.
2. `supabase-deploy.yml` y `supabase-test.yml` corren solo hacia `dev` y `main`; ya no hay camino a un environment `qa`.
3. **`iapro-qa` (ref `dhlwmeqvybuzncdsmpxd`) queda sin uso**: ningún workflow, sesión ni despertador lo toca. Sergio
   lo borra (o lo pausa) en el panel de Supabase; también borra el environment `qa` de GitHub, la config `qa` de
   Doppler y, después del merge a `main`, saca `qa` del ruleset y borra la rama.
4. Sentry vigila solo `production` (`dev` queda fuera porque ahí se rompe a propósito).

**Consecuencias.** Sergio prueba en `dev` (y en el preview de Vercel de `dev`) antes de promover a `main`; no hay un
ambiente intermedio sin la fábrica. Mientras prd no exista, el paso a `main` no despliega nada en Supabase. Los
archivos de la fábrica (`gate.yml`, `auto-merge.yml`, `recolector.yml`, hooks) siguen nombrando `qa` de forma genérica y
no cambian: con una sola rama de promoción, lo de `qa` no corre.
