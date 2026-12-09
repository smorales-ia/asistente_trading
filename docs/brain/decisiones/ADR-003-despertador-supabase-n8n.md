# ADR-003 · El despertador de Supabase corre en el n8n de pruebas de la fábrica

- **Fecha:** 28-nov-2026 · **Decidió:** Sergio (pidió el aviso diario con el n8n de la fábrica), con el equipo de
  datos, automatización, seguridad y operación · **Estado:** vigente hasta que exista `radar-n8n-pruebas` (Tanda 2);
  desde el 8-dic-2026 despierta solo `iapro-dev` ([ADR-004](ADR-004-dos-ambientes-dev-prd-sin-qa.md): sin qa)
- **Normado en:** Spec §11 RT-04 (Free se pausa tras una semana sin actividad), §9.1 (n8n solo transporta), §9.3
  (dónde viven los JSON), §4 RF-37 (keep-alive en healthchecks).
- **Código:** `n8n/workflows/pruebas/RD-despertador.json` · pasos en [supabase](../supabase.md) §Despertador.

**Contexto.** `iapro-dev` e `iapro-qa` están en el plan Free y ya se pausaron una vez (qa, 26-nov-2026): sin uso
durante una semana, Supabase los duerme y los despliegues fallan hasta reanudarlos a mano. La Spec (RT-04) pide «un
check de healthchecks que hace `GET` a PostgREST dos veces al día» desde la semana 4, pero healthchecks.io solo
**recibe** pings: no llama a nadie. Hace falta algo que haga la llamada, y el n8n del Radar no existe hasta la Tanda 2.
Supabase dice que cuenta la **actividad de base de datos** (unas pocas consultas al día), no basta con abrir una
conexión ni con pedir el esquema de PostgREST.

**Decisión.**
1. El workflow `RD-despertador` vive en la instancia **de pruebas** del n8n de la fábrica (la única que existe hoy y
   que alcanzan las sesiones), nunca en su producción. Solo transporta: no decide nada.
2. Un disparo, `0 9,21 * * *` en `America/Santiago` (dos veces al día, como RT-04), que despierta `iapro-dev`. Hasta
   el 8-dic-2026 había un segundo disparo independiente para `iapro-qa`; se sacó con ADR-004.
3. Cada disparo hace `GET /storage/v1/bucket` con la clave **publicable** del proyecto. Storage responde la lista de
   buckets consultando `storage.buckets` en Postgres con el rol `anon` (bajo RLS: devuelve `[]` y no expone nada). Es
   una consulta real a la base con un `200`, sin crear funciones ni tablas: la Tanda 1 es dueña de las migraciones
   0003 en adelante y una migración aquí chocaría con ella.
4. La clave publicable va en una credencial «Header Auth» de n8n (`RD-supabase-dev-publica`, cabecera `apikey`; la
   de qa, `RD-supabase-qa-publica`, sobra desde ADR-004) que pega Sergio; el JSON del repo solo nombra la credencial.
   Nunca la clave secreta, el service role ni el token de la CLI: la de `anon` basta y no puede escribir nada.
5. Hasta 3 intentos por llamada, 5 s entre uno y otro (skill `plataforma-automatizacion`).

**Descartado.** GitHub Actions con `schedule` (habría servido, pero Sergio pidió n8n y así el despertador queda donde
vivirá el `RD-watchdog`). `pg_cron` (corre dentro del mismo proyecto: no cuenta como uso de afuera). Una RPC `latido()`
nueva (choca con la numeración de migraciones de la Tanda 1). Un `GET` a la raíz de PostgREST (sale del caché del
esquema: no toca la base). Pasar a Pro ahora (la Spec lo deja para la Puerta 2).

**Consecuencias.**
- Si n8n de pruebas se cae o una llamada falla, la ejecución queda en rojo en n8n y **no avisa sola**. La red de
  seguridad es el correo que Supabase manda al dueño antes de pausar. El aviso por falla llega con el keep-alive de
  healthchecks (RF-37) y `RD-error` en la Tanda 2.
- Cuando exista `radar-n8n-pruebas`, el mismo JSON se carga allá (las credenciales ya tienen nombre `RD-`) y se apaga
  en el n8n de la fábrica. prd no lo necesita: será Pro y Pro no se pausa.
- Ningún archivo del producto nombra la empresa ni el dominio del proyecto de origen de la fábrica (RT-13): se dice
  «el n8n de pruebas de la fábrica».
