# Pruebas · tarea 152 · bloque 7/7 «integración» (INT-1)

Estado: ROJO confirmado. Falla 1 caso (C14: falta `[functions.detectar]` en `supabase/config.toml`). Los demás pasan de
entrada porque INT-1 comprueba lo que los bloques 1 a 6 ya construyeron.

## Cn → test

`F` = `supabase/functions/_integracion/flujo-ajustes.test.ts` · `P` = `apps/dashboard/app/radar/integracion-ajustes.test.tsx`.
Todos los casos se llaman «INT-1 T3 · Cn · …».

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| C1 | F | «lo que subir copia es lo que detectar acepta» | pasa de entrada |
| C2 | F | «el aviso deja la señal y el latido» | pasa de entrada |
| C3 | F | «la señal arma el 🟢 con el activo corto y la unidad» | pasa de entrada |
| C4 | F | «el BE que guarda el guardián llega al 🟠» | pasa de entrada |
| C5 | F | «la foto de semana llega al correo con la caída» | pasa de entrada |
| C10 | P | «del correo a /radar y de una consola a la otra» | pasa de entrada |
| C11 | P | «Posiciones con broker y financiación estimada» | pasa de entrada |
| C12 | P | «el lector recibe el canónico; la pantalla no decide» | pasa de entrada |
| C13 | P | «la pantalla y los correos dicen lo mismo» | pasa de entrada |
| C14 | F | «cada Edge Function fija verify_jwt = false en config.toml» | `expected [ 'guardian', 'ingest', …(3) ] to deeply equal [ 'detectar', 'guardian', …(4) ]` |

## Comandos corridos

- `pnpm exec vitest run --dir supabase/functions _integracion/flujo-ajustes` → 5 pasados · 1 fallido (C14, por la aserción).
- `pnpm --filter dashboard exec vitest run app/radar/integracion-ajustes.test.tsx` → 4 pasados · 0 fallidos.
- `pnpm typecheck` → sin errores.

## Para el constructor

- **Choque de C4 (clave del precio): ya no está vivo.** `grep -c stop_nuevo scripts/n8n/plantillas.ts` = 0 y
  `stop_propuesto` = 3. No se tocan las cuatro filas condicionales de §4 (`plantillas.ts`, su test y las dos
  `RD-notificar.json`).
- Pone en verde el único rojo: agregar `[functions.detectar]` con `verify_jwt = false` y su comentario.
- Falta escribir el pgTAP `supabase/tests/integracion_radar_ajustes.test.sql` (C6–C9, spec S5).

## Sin test de vitest

| Cn | Motivo | Verificación |
|---|---|---|
| C6–C9 | pgTAP; el candado del probador no abre `supabase/tests/` (spec S5) | job `pgtap` de `supabase-test.yml` en el PR |
| C15 | nombres de archivos y diff | los comandos del criterio (corridos hoy: `OK · supabase/`, sin repetidos, 6, 6, sin diff, 6) |
| C16 | búsquedas en el código | los `grep` del criterio (corridos hoy: la salida que pide) |
| C17 | suite completa, deno, hooks y build | los seis comandos y el job `pgtap`; aquí solo se corrió `typecheck` |

Las partes de comando de C4 y C12 (`grep`) se corrieron hoy y dan la salida pedida; el `grep` de `ORO (XAU/USD)` de
C17 no imprime nada, también con los dos tests nuevos.

## Candado

- `supabase/functions/_integracion/flujo-ajustes.test.ts`
- `apps/dashboard/app/radar/integracion-ajustes.test.tsx`
