# Prompt para v0 · Panel del Radar de Oportunidades

- **Fecha:** 26-nov-2026 · **Para:** Sergio · **Norma:** Spec §4, §5.7, §6.3 y §8 (si algo choca, manda la Spec).
- **Equipo que lo armó:**
  - una diseñadora de producto (qué ves primero en tu ventana de las 21:05);
  - un trader de swing (qué datos deciden una orden);
  - un especialista en v0 (cómo pedirle para que no se desvíe);
  - un ingeniero de front (Next.js 16, Tailwind 4, shadcn sobre base-ui);
  - alguien de datos (que cada campo calce con las tablas de Supabase, para que portarlo sea mecánico).

## Cómo usarlo (lo único que haces tú)

1. En v0.dev, abre **un solo chat** y pega el **Prompt 1**. Espera a que termine.
2. **En el mismo chat**, pega los prompts 2 a 6, uno a la vez y en orden. Espera que cada uno termine antes del
   siguiente. Así todas las pantallas salen con el mismo diseño.
3. Si algo no te gusta, pídelo en tus palabras en el mismo chat («la tarjeta de la señal más grande», «menos colores»).
   Si v0 se desvía de las reglas, pega el prompt de corrección de la §4.
4. Cuando te guste, me pasas el **enlace del chat** o el **ZIP** («Download»). El resto lo hago yo: lo copio a
   `docs/_sync_v0/`, reviso las reglas y lo dejo listo para que la fábrica lo conecte a los datos reales.

Los prompts 7 y 8 (la consola del backtest) son opcionales: úsalos si quieres que el backtest se vea igual que el radar.

**Por qué así:**
- **Un prompt maestro y después una pantalla por mensaje:** v0 rinde más así que con todo de una vez, y mantiene el diseño.
- **Los tipos de datos con los nombres de las columnas de Supabase:** conectar a los datos reales queda casi automático.
- **Las reglas técnicas (sin Radix, tokens en `@theme`) dichas explícitamente y repetidas en la corrección:** son lo que
  v0 más tiende a cambiar.

---

## 1. Prompt 1 · Base del panel y pantalla Señales (pegar entero)

```
Eres un diseñador de producto y desarrollador frontend senior. Construye el panel de control "Radar de Oportunidades":
un sistema personal de swing trading en gráfico diario. El sistema detecta señales con reglas fijas, valida el riesgo
con código y avisa; NUNCA opera solo: la persona decide y coloca la orden en su broker. Hay un solo usuario, que entra
una vez al día en una ventana fija (21:05–21:40 hora de Chile) a decidir en pocos minutos. El panel debe dejar la
decisión clara en 10 segundos: qué activo, qué dirección, dónde entrar, dónde salir, cuánto, y si todo está en regla.

STACK (obligatorio, no lo cambies):
- Next.js 16 App Router, TypeScript estricto, Server Components por defecto; "use client" solo donde haya estado o eventos.
- Tailwind CSS v4 con TODOS los tokens en @theme dentro de app/globals.css. No crees tailwind.config. Ningún color hex
  suelto en los componentes: solo clases que usen los tokens.
- shadcn/ui construido sobre @base-ui/react. NUNCA @radix-ui, NUNCA la prop asChild (usa la prop render de base-ui).
- Iconos lucide-react. Toasts con sonner. Formularios con react-hook-form + zod.
- Datos simulados en lib/mock-data.ts y tipos en lib/types.ts (abajo te los doy). Sin fetch, sin APIs, sin claves.

DISEÑO (tokens en @theme, tema claro y oscuro):
- Fondo neutro (claro: casi blanco; oscuro: gris carbón, no negro puro). Superficies con borde sutil, radio 12px.
- Acento teal #0F766E (hover #115E59) para la acción principal y la navegación activa.
- Semáforo con significado fijo, SIEMPRE acompañado de texto o icono, nunca solo color:
  verde #15803D = señal / sano · ámbar #D97706 = cerrar / atención · rojo #B91C1C = sistema / error.
- Tipografía: sans moderna para texto; TODAS las cifras con tabular-nums (alineadas en columnas).
- Densidad media: es una herramienta de trabajo, no una landing. Sin ilustraciones ni gradientes decorativos.
- Objetivo computador 1280px. La pantalla Señales debe verse bien también a 375px (se revisa desde el celular).
- Accesible: contraste AA, foco visible, navegable con teclado, aria-label en botones de icono.

IDIOMA Y FORMATO (Chile):
- Todo en español de Chile, segunda persona singular ("tú"), sin exclamaciones, sin tecnicismos ni errores técnicos.
- Números con coma decimal y punto de miles: 4.088,5 · 0,95 % (espacio antes de %) · +1,4R / −0,8R (signo siempre).
- Fechas "26 nov 2026"; horas en hora de Chile con "(17:00 NY)" al lado cuando sea un cierre de mercado.
- Mensaje único de error de red: "No pudimos completar la acción. Intenta nuevamente en unos segundos."

REGLA DE BOTONES QUE GUARDAN (regla D): todo botón que guarda queda deshabilitado mientras guarda, con
<Loader2 className="animate-spin" /> a la izquierda y el texto en gerundio con "…" ("Guardando…"). Al terminar: toast
de éxito o un Alert destructive con el mensaje único. Simula la espera con un setTimeout de 1 segundo.

ESTRUCTURA DE LA APP:
- Barra lateral (colapsable a íconos; en móvil, menú inferior) con dos secciones:
  "Radar": Señales (/radar), Posiciones (/radar/posiciones), Journal (/radar/journal), Métricas (/radar/metricas),
  Sistema (/radar/sistema), Parámetros (/radar/parametros).
  "Backtest": Corridas (/backtest), Combinaciones (/backtest/combinaciones), Pre-registro (/backtest/preregistro),
  Datos (/backtest/datos). Por ahora las páginas de Backtest muestran solo un título y "Próximamente".
- Barra superior fija con: estado del sistema (chip verde "Sistema en orden" o rojo "Revisa Sistema" con el número de
  avisos), ventana de operación ("Ventana 21:05–21:40 · faltan 1 h 12 min" o "Ventana abierta · quedan 18 min" en
  ámbar), riesgo abierto ("Riesgo abierto 1,9 % de 3 %" con barra), escalón de riesgo de la semana ("Riesgo por
  operación 1 %"), y un selector de tema claro/oscuro.
- Componentes reutilizables: Cifra (formatea número chileno con signo opcional y tabular-nums), Semaforo (punto + texto),
  EstadoBadge (estado de señal o posición con color y texto), GraficoTradingView (por ahora un recuadro con borde
  punteado que dice "Gráfico de TradingView · OANDA:XAUUSD" y la atribución "Gráfico de TradingView"; NO cargues
  scripts externos).

PANTALLA SEÑALES (/radar) — la más importante:
1. Arriba, la SEÑAL ACTIVA en una tarjeta grande, con borde verde:
   - Encabezado: "🟢 SEÑAL · ORO · largo" + estrategia ("E1 · Pullback a EMA20") + "Vence al próximo cierre · 23 h 40 min".
   - Tres cifras grandes en fila: Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5 (2R).
   - Debajo: Tamaño "6 pasos (0,6 oz)" · Riesgo real "0,95 %" · Margen "8 % del capital libre".
   - Validaciones: "8 de 8 ✓" con un desplegable que lista cada una con ✓/✗ y texto:
     combinación activa; sin evento macro de alto impacto en 24 h; clúster libre; riesgo abierto + 1 % ≤ 3 %;
     regla de fin de semana; tamaño ejecutable (0,7–1,1 %); escalón de riesgo de la semana; topes de 2 entradas por día
     y 4 por semana.
   - Sesgo macro como etiquetas informativas (no condición): "USD ↓ · tasas ↑ · riesgo on".
   - Explicación en 5 líneas de texto (la redacta Claude; si no hay, una plantilla) con una etiqueta pequeña
     "Redactado a partir de las cifras; no cambia ningún número".
   - Checklist de 5 puntos que la persona marca antes de ejecutar: activo correcto · dirección correcta · tamaño
     correcto · stop puesto en el broker · objetivo puesto en el broker.
   - Botones: "Ejecuté" (primario teal; se habilita SOLO con los 5 puntos marcados) e "Ignoré" (secundario).
     "Ejecuté" abre un diálogo que pide el precio real de entrada; si el precio supera la entrada en más de 0,3 ATR
     (ATR de ejemplo 45,2), muestra un aviso ámbar "Entraste lejos de la entrada planeada: se registrará como
     perdida por reapertura". "Ignoré" abre un diálogo que exige elegir un motivo (lista: no estaba disponible, no
     confío en esta señal, evento personal, otro) y un comentario opcional. Ambos siguen la regla D.
   - Si la señal está vencida o ya decidida, no muestra botones: muestra su estado con EstadoBadge.
2. A la derecha (o debajo en móvil): GraficoTradingView del activo de la señal.
3. Abajo, "Hoy" : lista de todas las señales del día, incluidas las rechazadas con su motivo en texto claro
   ("Rechazada · clúster ocupado por S&P 500"), las vencidas y las ignoradas.
4. Estado vacío (sin señales hoy): "Sin señales hoy. El radar revisa cada activo al cierre (19:00 Chile · 17:00 NY)."
   con la hora del próximo cierre.
5. Estados de carga con skeletons y un estado de error con el mensaje único.
6. Un indicador discreto "En vivo" (punto verde pulsante) que significa que la señal aparece sola sin recargar.

TIPOS (lib/types.ts) — usa exactamente estos nombres de campos, en snake_case:
type Lado = 'largo' | 'corto'
type EstadoSenal = 'nueva' | 'notificada' | 'ejecutada' | 'ignorada' | 'rechazada' | 'vencida' | 'cancelada'
type Validacion = { id: string; nombre: string; ok: boolean; detalle: string }
type Senal = { id: string; activo: string; simbolo_oanda: string; estrategia: string; lado: Lado; estado: EstadoSenal;
  entrada: number; stop: number; objetivo: number; pasos: number; unidades: string; riesgo_real_pct: number;
  margen_pct: number; atr: number; validaciones: Validacion[]; motivo_rechazo: string | null;
  sesgo: { usd: 'sube'|'baja'|'neutral'; tasas: 'suben'|'bajan'|'neutral'; riesgo: 'on'|'off' } | null;
  explicacion: string[] | null; parametros_version: number; vence_en: string; creado_en: string }
type EstadoPosicion = 'abierta' | 'breakeven' | 'reducida' | 'cerrada'
type Posicion = { id: string; senal_id: string; activo: string; lado: Lado; estado: EstadoPosicion; entrada_real: number;
  stop_inicial: number; stop_actual: number; objetivo: number; pasos: number; abierta_en: string; dias: number;
  r_flotante: number; financiacion_r: number; ultima_regla_guardian: 'ema50'|'t15'|'t25'|'gap'|'be'|'ninguna';
  motivo_cierre: 'stop'|'tp'|'be'|'trail'|'t15'|'t25'|'ema50'|'gap'|'manual' | null; r_real: number | null;
  resultado_usd: number | null; swap_usd: number | null }
type RiesgoAbierto = { riesgo_abierto_pct: number; tope_pct: 3; apalancamiento: number; margen_libre_pct: number }
Crea en lib/mock-data.ts: 1 señal activa (la del ejemplo de ORO), 3 señales más del día (una rechazada por clúster,
una vencida, una ignorada), 2 posiciones abiertas (NASDAQ largo día 9 con +0,6R; S&P 500 largo día 3 con −0,2R),
riesgo abierto 1,9 %, capital 5.000 USD. Activos posibles: S&P 500 (SPX500USD), NASDAQ (NAS100USD), ORO (XAUUSD),
EUR/USD (EURUSD), BTC (solo largos).

NO HAGAS: no inventes funciones de operar automáticamente ni botones de "comprar"; no uses Radix ni asChild; no crees
tailwind.config; no uses colores fuera de los tokens; no pongas textos en inglés en la interfaz.
```

---

## 2. Prompts 2 a 6 · Una pantalla por mensaje (mismo chat, en orden)

### Prompt 2 · Posiciones

```
Ahora la pantalla Posiciones (/radar/posiciones), con el mismo diseño, tokens y reglas.
- Arriba: tres tarjetas de resumen: riesgo abierto (barra 1,9 % de 3 %, verde bajo 2 %, ámbar desde 2 %, rojo en 3 %),
  apalancamiento efectivo ("1,8×") y margen libre ("72 %").
- Tabla de posiciones abiertas: activo, lado, entrada, stop actual, objetivo, pasos, días, R flotante (verde si es
  positivo, rojo si es negativo, siempre con signo), financiación acumulada en R, y la última regla del guardián como
  badge con texto ("Sin aviso", "Día 15 sin +1R", "Cierre bajo EMA50", "Día 25", "Gap en el stop", "Breakeven").
- Una posición con aviso del guardián va primero y con borde ámbar: "🟠 CERRAR · NASDAQ · día 15" y la acción sugerida
  "Cierra a mercado en tu ventana".
- Acciones por fila: "Cerré" (diálogo: precio de cierre, motivo de la lista stop / objetivo / breakeven / trailing /
  día 15 / día 25 / EMA50 / gap / manual, swap en USD, enlace a una captura opcional) y "Mover stop" (diálogo con el
  stop nuevo; solo se permite a favor: en largo solo más arriba, en corto solo más abajo; si va en contra, el botón
  Guardar queda deshabilitado con el texto "El stop solo se mueve a favor"). Regla D en ambos.
- Debajo: GraficoTradingView de la posición seleccionada.
- Estado vacío: "No tienes posiciones abiertas."
```

### Prompt 3 · Journal y Métricas

```
Ahora dos pantallas con el mismo diseño: Journal (/radar/journal) y Métricas (/radar/metricas).
JOURNAL: tabla filtrable de todas las señales y posiciones del historial (40 filas de ejemplo de los últimos 3 meses):
fecha, activo, estrategia, lado, resultado (ejecutada / ignorada / rechazada / vencida, con badge y texto), motivo,
R real, costos en R, días, resultado en USD, dólar observado y resultado en CLP. Filtros por resultado, activo,
estrategia y rango de fechas. Notas de la persona expandibles por fila. Botón "Exportar CSV para el contador"
(simulado; el archivo usa separador ";" y coma decimal).
MÉTRICAS: selector de mes; por combinación (estrategia + activo): operaciones, profit factor, drawdown, expectativa en
R, acierto, ignoradas que habrían ganado y salidas por regla dura que habrían llegado al objetivo. Una curva de capital
simple (línea). Si hay una propuesta de pausa (PF del mes bajo 1,0 con 8 operaciones o más), una tarjeta ámbar
"Propuesta de pausa · E2 · NASDAQ" con el motivo y el texto "La aplicas tú publicando una versión nueva de
parámetros". Con menos de 8 operaciones en el mes: "Muy pocas operaciones para evaluar este mes."
```

### Prompt 4 · Sistema

```
Ahora la pantalla Sistema (/radar/sistema), con el mismo diseño. Es para saber en 5 segundos si el radar está sano.
- Semáforo por activo de las alertas de TradingView: activo, último latido ("hoy 19:00"), vence el ("12 ene 2027"),
  estado con Semaforo y texto: sana (verde), sin latido hoy (rojo), por expirar en menos de 7 días (ámbar), expirada
  (rojo). Un activo sin latido hoy debe verse en rojo CON TEXTO, no solo color.
- Trabajos de hoy: lista de procesos (detectar, guardián, notificar, semana, watchdog) con hora de inicio, duración y
  estado ok / error / omitido.
- Notificaciones fallidas: tipo, canal (email / push), intentos, error en lenguaje simple, botón "Reintentar" (regla D).
- Calendario macro de los próximos 7 días: fecha, país, evento (FOMC, IPC, empleo de EE. UU., BCE) e impacto; los de
  alto impacto marcan con texto "Sin entradas 24 h antes".
- Parámetros vigentes: versión, fecha y un resumen; enlace a Parámetros.
- Si todo está bien, un encabezado verde "Todo en orden"; si hay algo, uno rojo con la lista de lo que revisar.
```

### Prompt 5 · Parámetros

```
Ahora la pantalla Parámetros (/radar/parametros), con el mismo diseño.
- Muestra la versión vigente (número, fecha, quién y motivo) y su contenido en una lista legible agrupada (riesgo,
  estrategias activas, gestión, vetos), no como JSON crudo.
- Un borrador editable de la versión siguiente con un diff claro frente a la vigente (lo que cambia resaltado).
- Campo obligatorio "Motivo del cambio". Interruptor "Cambio de emergencia" que exige un motivo más largo.
- Aviso fijo: "Los parámetros se cambian una vez al mes, con el informe; nunca después de una pérdida."
- Si ya hubo un cambio este mes y no es de emergencia, el botón "Publicar versión" queda deshabilitado con el texto
  "Ya publicaste una versión este mes".
- Botón "Publicar versión" con regla D. Historial de versiones anteriores, solo lectura.
```

### Prompt 6 · Entrar

```
Ahora la pantalla Entrar (/entrar), con el mismo diseño, centrada y simple: logo de texto "Radar de Oportunidades",
campo de correo y botón "Enviarme el enlace" (regla D). Al enviar: "Te enviamos un enlace a tu correo. Ábrelo desde
este mismo equipo." No hay registro ni contraseña: solo el dueño puede entrar.
```

---

## 3. Prompts 7 y 8 · Consola del backtest (opcionales, mismo chat)

### Prompt 7 · Corridas y detalle

```
Ahora la sección Backtest con el mismo diseño, reemplazando los "Próximamente".
CORRIDAS (/backtest): filtros por estrategia (E1, E2, E3), activo, timeframe (1d, 4h), periodo (diseño, gestión, veto,
sesgo, robustez, no vistos, prueba, portafolio), variante y clasificación; tabla con código, estrategia, activo,
timeframe, periodo, operaciones, profit factor, t-stat, drawdown máximo, clasificación (badge "Aprobada" verde o
"Descartada" rojo, con texto) y motivo corto; pie con el hash de parámetros vigente; botón "Descargar summary.csv".
DETALLE (/backtest/corridas/[codigo]): cabecera con código, estrategia, activo, timeframe, periodo, variante y hash;
tarjetas de métricas (profit factor, retorno neto, drawdown máximo, acierto, ratio promedio, expectativa en R, t-stat,
peor año, mayor ganadora como % del neto, racha perdedora, costo promedio en R, días promedio, saltadas por tamaño,
Monte Carlo DD P95 y PF P5); curva de capital; tabla de criterios (criterio · valor · umbral · "Cumple"/"No cumple"
con icono); tabla de operaciones. Botones "Descargar CSV" y "Descargar curva". Todo solo lectura.
```

### Prompt 8 · Combinaciones, pre-registro y datos

```
Ahora tres pantallas más de Backtest, solo lectura, mismo diseño.
COMBINACIONES (/backtest/combinaciones): por estrategia (E1, E2, E3) una matriz de 5 activos × 2 timeframes; cada celda
dice "Activa" (verde) o "Descartada" (rojo) con PF y t-stat, y al pasar el cursor el motivo. Además, por estrategia:
resultado agrupado, activos no vistos y fuera de muestra. Encabezado: "La decisión la aplica el código con los
criterios pre-registrados." Sin botones de decisión.
PRE-REGISTRO (/backtest/preregistro): texto del pre-registro, hash, tag de git, fecha de firma, quién firmó (con su
merge) y si el fuera de muestra ya se corrió. Sin botón de firma.
DATOS (/backtest/datos): tabla del manifiesto: archivo, fuente (Yahoo, FRED, Dukascopy, Binance, Bitstamp), filas,
primera y última fecha, sha256 abreviado con botón copiar, y fecha de descarga.
```

---

## 4. Si v0 se desvía (pegar tal cual en el mismo chat)

```
Corrige sin cambiar el diseño: (1) elimina todo uso de @radix-ui y de asChild; usa shadcn sobre @base-ui/react con la
prop render; (2) borra tailwind.config si existe y deja todos los tokens en @theme de app/globals.css; (3) reemplaza
todo color hex suelto en componentes por clases de los tokens; (4) todas las cifras con formato chileno (coma decimal,
punto de miles, signo en R) y tabular-nums; (5) todo texto visible en español de Chile, sin exclamaciones; (6) todo
botón que guarda sigue la regla D. Al final, lista los archivos que cambiaste.
```

## 5. Antes de pasármelo (30 segundos)

- Que se vean las 6 pantallas del radar (y las de backtest, si hiciste los prompts 7 y 8).
- Que la señal activa se lea bien en el celular: en v0, el ícono de vista móvil.
- Que «Ejecuté» se habilite solo con los 5 puntos del checklist marcados.

Si algo de esto falla, pídeselo a v0 en el mismo chat. Si no sabes cómo, pásamelo igual y lo arreglo yo al copiarlo.
