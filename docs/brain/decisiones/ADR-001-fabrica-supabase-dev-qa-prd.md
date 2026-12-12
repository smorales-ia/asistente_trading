# ADR-001 · La fábrica se instala en este repo; Supabase es la plataforma de datos; ambientes dev → qa → prd

- **Fecha:** 17-nov-2026 · **Decidió:** Sergio (Fase 0 de la Spec, con la infraestructura de Supabase y Doppler que
  dejó lista ese día) · **Estado:** vigente en los puntos 1 y 2; **el punto 3 (dev → qa → prd) fue reemplazado** por
  [ADR-004](ADR-004-dos-ambientes-dev-prd-sin-qa.md) el 8-dic-2026: el Radar tiene solo dev y prd
- **Normado en:** Spec §2.1 (principios heredados), §2.3 DE-03 y DE-06, §6 (modelo de datos), §12 (ambientes),
  §16 (cómo construye la fábrica). Este ADR deja constancia y apunta ahí.
- **Código:** `factory.config.json` · `.fabrica/manifiesto.json` · las 4 skills de proyecto · `supabase/` ·
  `.github/workflows/supabase-deploy.yml` · [ambientes](../ambientes.md) · [supabase](../supabase.md) · [fabrica](../fabrica.md)

**Contexto.** El Radar de Oportunidades se construye con la Software Factory de `smorales-ia/if-ejecutiva`, que es
portable por diseño (DF-028 y DF-039 de la fábrica, heredados aquí): lo propio de cada proyecto va en
`factory.config.json` y en 4 skills de nombre fijo, y sus archivos son los del manifiesto. La fábrica nació con otra
plataforma de datos; este producto usa Supabase (Postgres, Auth, Storage, Edge Functions, pg_cron, Vault) y n8n solo
para transportar y avisar. La primera versión de la Spec (1.0.0) proponía dos ambientes (dev → prd); el 17-nov-2026 Sergio dejó creados los
proyectos Supabase `iapro-dev` e `iapro-qa` y Doppler `iapro` con configs `dev`, `qa` y `prd`.

**Decisión.**
1. **La fábrica se instala en este repo** copiando los archivos de su manifiesto desde `origin/dev` de
   `smorales-ia/if-ejecutiva` (versión 1.0.0), sin tocar ese repo. Lo propio de aquí: `factory.config.json` (Spec §16.1),
   las skills `reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion` y `stack-app` (Spec §16.2) y
   `docs/brain/`. Lo que la fábrica 1.0.0 trae amarrado a su proyecto de origen se adapta o se deja fuera con su motivo
   escrito ([fabrica](../fabrica.md)), y se le pide a la fábrica que lo haga portable.
2. **Supabase es la plataforma de datos y el cerebro** (Spec §1.5 regla 10): RLS en todas las tablas, escrituras solo
   por RPC `security definer` o service role, migraciones en `supabase/migrations/` con pgTAP, Vault para los secretos
   de las funciones SQL. n8n no decide nada.
3. ⛔ *Reemplazado por [ADR-004](ADR-004-dos-ambientes-dev-prd-sin-qa.md) (8-dic-2026): solo dev y prd, sin qa.*
   **Tres ambientes, igual que la fábrica: dev → qa → prd.** `dev` ↔ `iapro-dev` (ref `vhqszrayahmkgaeofhvr`), `qa` ↔
   `iapro-qa` (ref `dhlwmeqvybuzncdsmpxd`), `main` ↔ prd, que **no existe** y se crea al pasar a producción (Puerta 2) en
   una org Pro aparte. Se construye y se prueba con dev y qa. Las migraciones las aplica solo GitHub Actions al llegar a
   cada rama, con los secretos del environment de ese ambiente (copias de Doppler); ninguna sesión escribe a qa ni a prd.

**Consecuencias.** Una promoción más por cambio (`dev → qa → main`, las dos con el clic de Sergio). `factory.config.json`
lleva `ramas_promocion: ["qa", "main"]` y el ref de `iapro-dev` como `base_pruebas`; `base_produccion` es un marcador
hasta crear prd. Siete pruebas de la fábrica no corren aquí todavía (motivos en [fabrica](../fabrica.md)) y los ADR y
RO que la fábrica cita se heredan como resumen con su número. Al actualizar la fábrica (FA-150) se revisa esa lista.
