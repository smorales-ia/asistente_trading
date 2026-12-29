# Pruebas en rojo · tarea 132 · bloque 10/10 «integración» (INT-1) · vuelta 0

Fecha: 2026-12-25. Datos inventados, sin red, sin base remota.

## Para el constructor (léelo antes)
1. **S2 es lo que falta.** `detectar` lee la combinación del `alert_name`, pero `ingest` guarda `alert_name = s` («largo»):
   hoy todo aviso real termina en `payload_invalido`. La combinación sale del activo y el `alert_name` del latido se arma
   como `<estrategia>_<activo>_<tf>`. `procesar.test.ts` sigue pasando sin cambios.
2. **S1 ya está hecho:** `horaIso` en `procesar.ts` ya lee `t` en milisegundos.
3. **`atr14` (defecto que la spec no nombra, medido).** `detectar` guarda `input_snapshot = { aviso: {…, atr14}, … }` y
   `decidir_senal` lee `input_snapshot ->> 'atr14'` en el primer nivel (`0013_radar_decidir_senal.sql`, RF-25 S2). En el
   flujo real la posición quedaría con `atr_entrada` nulo. El caso «C10 · detectar deja atr14…» lo fija. Arreglo mínimo:
   agregar `atr14` en el primer nivel de `input_snapshot` (es un tercer cambio en `procesar.ts`: anótalo).
4. **`supabase/tests/integracion_radar.test.sql` (C9, C10, C11) lo escribes tú**, como en los bloques 1 a 8: el candado
   del probador no deja escribir `.sql`.
   - **C10 (1) tal como está escrito fallaría en el paso (6)** (leído en `0013`, no corrido): `clusters_de` exige
     `portafolio.clusters` (objeto) y `portafolio.anti_usd_largos` (arreglo) en los parámetros vigentes. Publica
     `{"capital":{"base_usd":5000},"portafolio":{"riesgo_abierto_max_pct":3,"clusters":{},"anti_usd_largos":[]}}`.
   - C10 (3): usa la forma real de `input_snapshot` (`aviso` anidado más `atr14` arriba), no el aviso plano.
5. **C16 `redactar`:** `redactar/index.ts` ya lleva `conObservabilidad` e `iniciarSentry('redactar')`. No hay que tocarlo.

## Criterio → test
| Cn | Archivo de test | Caso | Hoy |
|---|---|---|---|
| C1 | supabase/functions/_integracion/flujo-senal.test.ts | «C1 · el aviso del Pine llega a senales» | rojo: `detectar no creó la señal: … "motivo":"payload_invalido"` |
| C2 | idem | «C2 · tv-sim y su duplicado dejan una fila» | verde (ya cumplido por RF-38 y RF-21) |
| C3 | idem | «C3 · ninguna deja el latido que lee Sistema» | rojo: `sin latido: … "payload_invalido"` |
| C4 | idem | «C4 · la señal de detectar arma el 🟢 de §8.3» | rojo: `detectar no creó la señal` |
| C5 | idem | «C5 · el 🟠 del guardián arma el texto de §8.3» | verde |
| C10 (contrato atr14) | idem | «C10 · detectar deja atr14 donde lo lee decidir_senal» | rojo: `detectar no creó la señal`; con S2 resuelto, `expected undefined to be 20` |
| C6 | apps/dashboard/app/radar/integracion.test.tsx | «C6 · el menú lleva a las seis pantallas del radar» | verde |
| C8 | idem | «C8 · sin sesión a /entrar y el lector recibe el canónico» | verde |
| C12 | idem | «C12 · la tarjeta y el 🟢 escriben los precios igual» | verde |
| C13 | idem | «C13 · la explicación que guarda redactar se ve en la tarjeta» | verde |
| C14 | scripts/producto/gate-paso-n8n.check.mjs | «C14 · el paso test suma scripts/n8n» | rojo: `deepStrictEqual`, falta el comando de `scripts/n8n` |

Los casos verdes prueban piezas que los bloques 1 a 9 ya construyeron juntas: no hay código que escribir para ellos.

Comprobación del arnés: forzando por un momento `alert_name = 'e5_xauusd_1d'` en el test (cambio revertido), C1 a C5
pasan (5 de 6) y solo queda el de `atr14`.

## Comandos corridos y resumen
- `pnpm exec vitest run supabase/functions/_integracion/flujo-senal.test.ts` → 2 pasados · 4 fallidos
- `(cd apps/dashboard && pnpm exec vitest run app/radar/integracion.test.tsx)` → 4 pasados · 0 fallidos
- `node --test scripts/producto/gate-paso-n8n.check.mjs` → 0 pasados · 1 fallido
- `pnpm typecheck` → código 0

## Criterios sin test en vitest (medidos hoy)
| Cn | Verificación | Por qué | Hoy |
|---|---|---|---|
| C7 | `pnpm --filter dashboard build` y los `grep` / `test -f` de la spec | es build y archivos | build código 0 con las rutas de `/radar`; `horaDeNuevaYork` = 1; el gráfico lo importan 2 archivos |
| C8 (parte) | el `grep` por rol de la spec | búsqueda en el repo | no imprime nada |
| C9, C10, C11 | `pnpm supabase test db` (`supabase/tests/integracion_radar.test.sql`) | pgTAP, lo escribe el constructor | NO VERIFICABLE en la nube (sin Docker); lo mide el job `pgtap` |
| C15 | `supabase-validar.mjs`, `ls … uniq -d`, `git diff … origin/dev` | comandos sobre el repo | código 0; sin duplicados; sin migraciones cambiadas |
| C16 | `vitest --dir supabase/functions`, `--dir scripts/n8n`, `pnpm deno:check` | comandos | n8n 39/39; funciones 54 pasados y 4 fallidos (los de arriba); `deno:check` nombra los cinco `index.ts` |

## Desviaciones frente a la spec
- **C6:** la spec pide `null` en las filas únicas; `riesgo_abierto_total` responde su fila en cero (con `null`, Posiciones
  muestra el canónico, y la base real siempre entrega esa fila: C9 b).
- **C14:** es un `*.check.mjs` del producto (no de la fábrica), en `scripts/producto/`, como `gate-paso.check.mjs` del
  bloque 2; el candado lo permite.

## Candado (el constructor no puede editarlos)
- supabase/functions/_integracion/flujo-senal.test.ts
- apps/dashboard/app/radar/integracion.test.tsx
- scripts/producto/gate-paso-n8n.check.mjs
