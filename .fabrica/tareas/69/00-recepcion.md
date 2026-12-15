BLOQUEADO: decisión de producto — ¿permites subir la semilla de Yahoo al bucket `datos-mercado` desde tu PC con `SUPABASE_SECRET_KEY` (`--subir`)? La skill `plataforma-datos` reserva la clave secreta a Edge Functions, n8n y GitHub Actions; si no, la carga queda fuera de esta tarea y lo demás se construye igual.

# Recepción · tarea 69 · Backtest: la corrida usa los datos de Yahoo sembrados desde el PC

- **Interfaz:** IF-01 (Backtest)
- **Tipo:** feat · **Scope:** backtest

## Requisitos
| ID o § | Fila del mapa (línea inicial · nº de líneas) | Nota |
|---|---|---|
| RF-03 | 267 · §3.3 | Descarga reproducible; correr dos veces no vuelve a bajar lo ya bajado |
| RF-18 | 282 · §3.3 | Corrida en GitHub Actions (`backtest-corrida.yml`) |
| §7.1 | 620 · 16 | Datos de mercado gratuitos: Yahoo no oficial, bajar una vez, guardar en `datos-mercado/`, respaldo CSV |
| DE-12 | sin fila en el mapa; en la Spec, línea 169 (§2.3) | Corridas completas en Actions o en el PC; la nube de la fábrica no descarga |
| RT-12 | 855 · §11 | La nube de la fábrica no sale a Yahoo |
| RNF-06 | 830 · §10 | Observabilidad: `jobs_runs` y secretos fuera de logs |
| RNF-08 | 832 · §10 | Reproducibilidad: manifiesto con sha256 por archivo |
| D-11 | 1047 · §15 (cerrada) | Fuente de los índices diarios: Yahoo |

## Archivos probables
| Ruta | Existe / a crear | Por qué |
|---|---|---|
| `packages/backtest/src/corrida/datos-mercado.ts` | existe | Rama sin `data/manifest.json`: bajar la semilla antes de `descargar` |
| `packages/backtest/src/corrida/datos-mercado.test.ts` | existe | Tests de esa rama, con mocks del cliente y de Yahoo |
| `packages/backtest/src/datos/semilla.ts` | a crear | Punto de entrada `yahoo [--subir]` con Node 22 sin dependencias |
| `packages/backtest/src/datos/semilla.test.ts` | a crear | Test co-ubicado, sin red ni Storage real |
| `packages/backtest/src/datos/yahoo.ts` | existe | Descargador que la semilla reutiliza (mismas rutas, sha256 y filas) |
| `packages/backtest/src/datos/manifiesto.ts` | existe | Filas del `data/manifest.json` que incluyen los archivos sembrados |

Fuera de alcance según el issue: `packages/backtest/config/**`, `.github/**`, la firma del pre-registro.

## Pedidos hermanos
Ninguno. El issue no nombra otro pedido.

## Riesgo previsible
Bajo o medio. Ninguna ruta de nivel alto del contrato. Sube a medio si el diff pasa de `frenos.limite_lineas_riesgo`. Revisor de seguridad: la semilla con `--subir` lee la clave secreta; la regla de la skill decide (ver Dudas).

## Dudas
- **Clave secreta fuera de Actions (bloqueante, ver arriba).** `--subir` pide `SUPABASE_SECRET_KEY` en el PC de Sergio. Choca con `plataforma-datos` (la clave solo en Edge Functions, n8n y Actions) y con CLAUDE.md (secretos en Doppler, nunca impresos). La skill gana. Sin esa decisión, el redactor puede construir solo la descarga local (sin `--subir`), pero «Listo cuando» (subir al bucket) no se cumple.
- **Dos piezas, dos RF.** El issue toca RF-03 (semilla en `datos-mercado.ts`) y RF-18 (la corrida en Actions) más el punto de entrada nuevo. Según `reglas-proyecto`, una RF por tarea: propongo partirlo en (a) semilla en la corrida (RF-18) y (b) comando de siembra desde PC (RF-03).
- **Sin fila de DE-12 en el mapa.** Está en la Spec, línea 169 (§2.3); el redactor la cita por esa línea.
- **Fuente de la semilla.** El issue pide que sea genérica por fuente. La tabla de fuentes (`datos/fuentes.ts`) no se toca, solo se lee.
- **Node 22 sin dependencias.** `yahoo.ts` y sus imports deben poder correr con `node` solo; el redactor lo verifica al leer las rutas de importación.
