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

Fuera de alcance según el issue: `packages/backtest/config/**`, `.github/**`, la firma del pre-registro, otras fuentes.

## Pedidos hermanos
Ninguno. El issue no nombra otro pedido.

## Riesgo previsible
Bajo o medio. Ninguna ruta de nivel alto del contrato (`packages/backtest/config/**` queda fuera). Sube a medio si el diff pasa de `frenos.limite_lineas_riesgo`. Revisor de seguridad: `semilla.ts` con `--subir` lee `SUPABASE_SECRET_KEY` del entorno; ver Dudas.

## Dudas
- **Clave secreta fuera de Actions (choque con la skill).** El issue trae el OK escrito de Sergio (15-dic-2026): `--subir` desde su PC con `SUPABASE_SECRET_KEY`, solo para el comando de la semilla y solo a `datos-mercado` de `iapro-dev`. Eso choca con `plataforma-datos` (la clave `secret` solo en Edge Functions, n8n y GitHub Actions). No es un bloqueo de producto porque el dueño ya lo autorizó por escrito en el issue; se reporta como excepción acotada. El redactor la deja escrita en «Alcance» con esa cita, y el revisor-seguridad la revisa: la clave solo se lee del entorno, nunca se imprime ni va a un archivo ni a un test.
- **Dos piezas, dos RF.** El issue toca RF-03 (semilla en `datos-mercado.ts`, ya construida en la descarga) y RF-18 (la corrida en Actions) más el punto de entrada nuevo de la siembra. Según `reglas-proyecto`, una RF por tarea: propongo partirlo en (a) semilla en la corrida (RF-18) y (b) comando de siembra desde PC (RF-03). Si `<responsable>` prefiere una sola tarea, el redactor la escribe como dos bloques y lo deja anotado.
- **Sin fila de DE-12 en el mapa.** Está en la Spec, línea 169 (§2.3); el redactor la cita por esa línea.
- **Fuente de la semilla.** El issue pide que sea genérica por fuente. La tabla de fuentes (`datos/fuentes.ts`) no se toca, solo se lee.
- **Node 22 sin dependencias.** `yahoo.ts` y sus imports deben poder correr con `node` solo; el redactor lo verifica al leer las rutas de importación.
