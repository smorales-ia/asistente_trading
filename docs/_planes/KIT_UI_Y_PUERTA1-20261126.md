# Kit para tus pantallas (v0) y cuestionario de la Puerta 1

- **Fecha:** 26-nov-2026 · **Para:** Sergio · **Estado:** listo para usar cuando quieras; no frena nada.
- **Por qué existe:** dijiste que las pantallas las entregas tú más adelante y que te pidamos solo lo estrictamente
  necesario. Aquí está todo armado para que hacerlas te tome lo mínimo y para que la Puerta 1 sea un solo mensaje.
- **Norma:** la Spec (`docs/_md/Radar_Especificacion_Proyecto_v1_2_0.md`) §8. Si algo choca, manda la Spec.

## 1. Cómo calzan tus pantallas con lo que ya corre (sin conflictos)

| Interfaz | Qué pasa hoy | Cuándo entran tus diseños |
|---|---|---|
| **IF-01 · Consola del backtest** (5 pantallas) | La Tanda 1 la construye **sencilla y funcional** desde la Spec, sin diseño previo (DE-07, decisión del 25-nov). Es de solo lectura | Cuando quieras. Tu diseño se aplica **encima** en una tanda corta: la fábrica cambia solo lo visual y deja los datos como están (Spec §8.4, paso 5) |
| **IF-02 · Dashboard del radar** (6 pantallas) | No existe todavía: es de la Tanda 2, que parte solo si se pasa la Puerta 1 | **Antes del bloque 8 de la Tanda 2.** Los bloques 1 a 7 (datos, ingesta, guardián, avisos, Pine, Claude) no necesitan pantallas, así que la Tanda 2 puede partir sin ellas |

## 2. Lo que haces tú en v0.dev (por pantalla, unos 10 minutos)

> **Versión recomendada (26-nov-2026):** [PROMPT_V0_RADAR-20261126](PROMPT_V0_RADAR-20261126.md): un prompt maestro y
> después una pantalla por mensaje en el mismo chat, con el diseño, los tipos de datos y la corrección por si v0 se
> desvía. Lo de abajo queda como resumen corto.

1. Entra a v0.dev y abre un chat nuevo por cada pantalla de las tablas de abajo.
2. Pega el **prompt base** y, debajo, el texto de la pantalla.
3. Pide ajustes en el mismo chat hasta que te guste.
4. Cuando quede, me pasas el **enlace del chat de v0** o el **ZIP** («Download»). Nada más.
   El resto lo hago yo: copiarlo a `docs/_sync_v0/<pantalla>/`, revisarlo (sin `@radix-ui`, sin `asChild`, sin
   `tailwind.config`, sin secretos), anotar las diferencias con la Spec y pedirle a la fábrica que lo porte.
   No necesitas conectar ningún repositorio en v0.

### Prompt base (va primero en cada chat)

```
Construye una app Next.js 16 App Router con Tailwind CSS v4 (tokens en @theme de app/globals.css, sin
tailwind.config), shadcn/ui sobre @base-ui/react (nunca @radix-ui, nunca asChild), lucide-react, sonner.
Español de Chile, segunda persona, sin exclamaciones. Datos simulados en lib/mock-data.ts y estado local.
Paleta: fondo neutro, acento #0F766E (hover #115E59), semáforo verde #15803D, ámbar #D97706, rojo #B91C1C,
siempre con texto o icono, nunca solo color. Todo botón que guarde queda deshabilitado con Loader2 y gerundio
con «…» mientras guarda. Error de red: «No pudimos completar la acción. Intenta nuevamente en unos segundos.»
Objetivo: computador de 1280 px.
```

### IF-01 · Consola del backtest (opcional: la fábrica ya la hace funcional)

| Chat | Texto de la pantalla (pegar debajo del prompt base) |
|---|---|
| `if01-corridas` | «Pantalla Corridas (/backtest): filtros por estrategia, activo, timeframe, periodo, variante y clasificación; tabla con profit factor, t-stat, drawdown, operaciones y clasificación (badge con texto: aprobada / descartada); pie con el hash de parámetros vigente. Acciones: abrir el detalle y descargar summary.csv.» |
| `if01-detalle` | «Pantalla Detalle de corrida (/backtest/corridas/[codigo]): cabecera con código, estrategia, activo, timeframe, periodo, variante y hash; tarjetas de métricas (profit factor, retorno, drawdown, acierto, ratio, expectativa en R, peor año, racha perdedora, costo promedio en R, días promedio); imagen de la curva de capital; tabla de criterios (criterio · valor · umbral · cumple o no, con texto); tabla de operaciones. Acciones: descargar CSV y curva.» |
| `if01-combinaciones` | «Pantalla Estrategias y combinaciones (/backtest/combinaciones): por estrategia (E1, E2, E3), una matriz de 5 activos × 2 timeframes con el estado de cada combinación (activa / descartada, con texto), el agregado, los activos no vistos y el fuera de muestra; cada decisión muestra su motivo. Solo lectura: sin botones de decisión.» |
| `if01-preregistro-datos` | «Dos pantallas: Pre-registro (/backtest/preregistro) muestra el texto del pre-registro, el hash, el tag de git, la fecha y si el fuera de muestra ya se corrió, solo lectura; Datos (/backtest/datos) muestra una tabla del manifiesto: archivo, fuente, filas, primera y última fecha, sha256 y fecha de descarga.» |

### IF-02 · Dashboard del radar (necesario antes del bloque 8 de la Tanda 2)

| Chat | Texto de la pantalla |
|---|---|
| `if02-senales` | «Pantalla Señales, legible también a 375 px: la señal activa en una tarjeta grande (por ejemplo «🟢 SEÑAL · ORO · largo») con entrada buy-stop, stop, objetivo, pasos y unidades, riesgo real y vencimiento; lista de validaciones «8 de 8 ✓» con cada una; explicación en texto; checklist de 5 puntos local; espacio para un widget de gráfico; historial de hoy con las rechazadas y su motivo. Acciones: «Ejecuté» (pide el precio real) e «Ignoré» (pide el motivo).» |
| `if02-posiciones` | «Pantalla Posiciones: tabla con activo, lado, entrada, stop actual, objetivo, pasos, días, R flotante, financiación acumulada en R y última regla del guardián; barra de riesgo abierto sobre 3 %, apalancamiento efectivo y margen libre. Acciones: «Cerré» (precio, motivo, swap, captura) y «Mover stop» (solo a favor).» |
| `if02-journal` | «Pantalla Journal y métricas: tabla filtrable (ejecutada / ignorada / rechazada / vencida, motivo, R, costos); métricas del mes por combinación; propuestas de pausa. Acción: exportar CSV para el contador.» |
| `if02-sistema` | «Pantalla Sistema: semáforo por activo de las alertas de TradingView (último latido, vence el); trabajos del día; notificaciones fallidas con botón «Reintentar»; calendario macro de 7 días; parámetros vigentes.» |
| `if02-parametros-entrar` | «Dos pantallas: Parámetros muestra la versión vigente y el borrador con sus diferencias y un motivo, con el botón «Publicar versión»; Entrar pide el correo y avisa que llegará un enlace mágico.» |

## 3. Cuestionario de la Puerta 1 (se responde cuando llegue el issue «Puerta 1»)

Solo importa si alguna estrategia aprueba. Si ninguna aprueba, el proyecto se cierra (Spec §1.3) y nada de esto se
pregunta. Igual que la vez anterior: «acepto todas» o cambias solo las que quieras.

| # | Pregunta | Recomendación | Qué necesita de ti |
|---|---|---|---|
| 1 | ¿Seguimos a la Tanda 2? | Sí, si el informe dice que pasó | Nada más que el sí |
| 2 | TradingView (D-04): ¿qué plan? | Premium anual si ≤ US$290; si no, Essential anual | Comprarlo tú |
| 3 | OANDA demo (D-02, D-03, D-07): unidades o lotes, desfase de la vela, tasas reales | Abrir la demo y vincularla a TradingView. Las mediciones las hago yo en tu navegador, contigo conectado | Crear la cuenta demo |
| 4 | Dólar observado (D-06) | Ingreso manual hasta el capital real (mes 4); se decide la fuente automática entonces | Nada por ahora |
| 5 | Capital del primer tramo (D-08) | 5.000 USD (lo que ya usa el backtest) | Nada por ahora (mes 4) |
| 6 | Dominio para el correo (D-09) | Sin correo en v1: avisos por Pushover y el dashboard; el correo se agrega después | Nada |
| 7 | Pantallas de IF-02 (D-12) | Las haces tú en v0 con este kit antes del bloque 8 | Tus diseños |
| 8 | Cuentas de la Tanda 2 | Pushover (app US$4,99, una vez), clave de Claude API y Railway (para n8n). Te guío con el navegador marcado | Crear las cuentas y pegar las claves |
