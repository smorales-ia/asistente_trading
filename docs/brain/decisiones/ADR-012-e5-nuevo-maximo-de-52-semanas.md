# ADR-012 · E5 · Nuevo máximo o mínimo de 52 semanas

- **Estado:** aceptada — decisión de producto de Sergio, 24-dic-2026
- **Contexto:** [ADR-010](ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md) (E4 y la regla «un intento, no veinte») ·
  [ADR-009](ADR-009-e2-y-e3-no-generan-senales-suficientes.md) · Spec §1.4 · RN-43 (Spec v1.2.13) · corrida 51474007236

## Contexto

La corrida 51474007236 (24-dic-2026), la primera con E2 sin filtro de extensión (PR 117), dejó a las **cuatro**
estrategias descartadas en el diseño. Ya no por falta de muestra: E2 llegó a 437 operaciones (de 93) y con esa muestra
quedó bajo los cuatro umbrales a la vez (expectativa +0,0915R contra 0,20R; PF 1,17 contra 1,3; t-stat 1,64 contra 2;
PF P5 1,01 contra 1,1). Su expectativa cayó a la mitad al incorporar las operaciones que el filtro dejaba fuera: la
advertencia escrita en el pre-registro se cumplió. Ninguna combinación viva; robustez, no vistos, portafolio y el fuera
de muestra no corrieron. **El fuera de muestra 2019–2026 sigue intacto.**

Sergio pidió una estrategia nueva, inferida de los datos y con su simulación. Lo que los datos del proyecto permiten
inferir con rigor, medido sobre las cuatro:

| | Dispara en | Ventaja bruta (neta + costo ~0,05R) |
|---|---|---|
| E1 | 45,8 % de las velas | +0,0001R |
| E4 | 51,8 % | −0,0224R |
| E3 | 0,5 % | −0,2478R |
| E2 | 1,8 % | +0,1415R (437 operaciones) |

Las dos que disparan en la mitad de las velas tienen ventaja bruta cero: una condición que se cumple la mitad del
tiempo no selecciona nada. **Ni con costo cero** alguna de las cuatro llega al umbral: a E2 le falta un 41 % de ventaja
bruta, no menos costo. El problema está en la señal, no en lo que cuesta ejecutarla.

## Lo que decidió el diseño

1. **La hipótesis es anterior a los datos.** Una E5 «sacada de la data» de 2005–2018 nace sobreajustada y se cae en el
   fuera de muestra, gastándolo. Por eso E5 se deriva de un mecanismo con publicación **previa** al período de diseño:
   George y Hwang (2004), *The 52-Week High and Momentum Investing*, *Journal of Finance*: la cercanía al máximo de
   52 semanas predice el retorno mejor que el momentum clásico, por **anclaje**: cuesta comprar cerca del máximo del
   año, la información buena se incorpora despacio y, roto el máximo, el precio continúa. Técnicamente, tras un máximo
   anual no hay resistencia previa.
2. **Una condición.** E1 y E4 demostraron que la EMA como filtro de tendencia no aporta; E2 (ruptura) es la única con
   ventaja bruta positiva. E5 es una ruptura más rara y de horizonte largo (252 velas contra 20), sin exigir expansión
   de rango ni sesión. Mecanismo distinto al de E2 (anclaje, no explosión de volatilidad), no un reajuste de su ventana.
3. **La geometría es la del proyecto y limita la hipótesis.** `gestion.ts` resuelve el objetivo 2R en cada vela también
   con trailing: ninguna variante deja correr. Un seguimiento de tendencia clásico (Tortugas, Donchian 55/20) vive de las
   colas gordas y acá no puede; E5 tiene que ganar por **acierto a 2R en ~8 días**, no por dejar correr. Se declara.
4. **Parámetros de la literatura, no de probar.** 252 velas = 52 semanas bursátiles; 1.512 en 4h, el ×6 que ya usa E2.
   En BTC (siete días) son ~8 meses: se acepta, RN-23 prohíbe parámetros por activo. **No se reajustan según el
   resultado.**

## Lo que la simulación sí pudo comprobar, y lo que no

- **Sí:** el comportamiento del criterio de aprobación. Con estrategias **sin** ventaja real (acierto neutro, costo
  0,05R) y la estructura real de RN-29/RN-30, la probabilidad de aprobar la Puerta 1 por azar con 50 operaciones es
  15,8 % con una estrategia, 49,4 % con cuatro y 57,3 % con cinco; con 250 operaciones, 1,2 %, 4,6 % y 5,5 %. Por eso
  E5 solo tiene sentido **con las otras cuatro cerradas**: es el segundo intento nuevo (29 % con 50 ops, 2,3 % con
  250), no el quinto boleto de la misma lotería.
- **Sí:** la estructura de E5 sobre los fixtures sintéticos (48 velas evaluables por activo, orientativo): dispara en
  el 7,5 % de las velas antes del tope (E1/E4 46–52 %, E2 1,8 % en datos reales) y el tope de RN-07 descarta el 72 %.
- **No:** la rentabilidad. Los únicos datos del repo son sintéticos (300 velas) y RT-12 prohíbe descargar datos de
  mercado en la nube. **Ninguna cifra de este ADR proviene de simular E5 sobre datos reales.** Eso lo hace la corrida
  en Actions, una vez, con el pre-registro firmado: igual que E4.

## Decisión

**E5 · Nuevo máximo o mínimo de 52 semanas** (RN-43, Spec v1.2.13). `packages/radar-core/src/estrategias/e5.ts` +
`e5.test.ts` (8 casos); `Estrategia` suma `'E5'`; `ESTRATEGIAS` corre cinco; `params.yaml` suma `e5.ventana_velas`;
migración `0009_estrategia_e5.sql` con pgTAP (la fila en el catálogo entra con el código, para no repetir el PR 113).
El pre-registro se firma de nuevo (RN-25).

**Regla que E5 deja escrita:** si E5 no aprueba el diseño, **no hay un tercer intento** sin revisar antes los criterios
(el umbral de 50 operaciones de RN-29 deja pasar un 15,8 % de ruido aun con una sola estrategia; subirlo a 250 lo baja
a 1,2 %) y sin que Sergio decida el cierre que la Spec §1.4 ya preveía como resultado base.

## Consecuencias

- Cambiar `radar-core/src/**` **invalida las huellas y rehace los 8 bloques** (RO-01): la próxima corrida parte de
  cero y crece un cuarto en tiempo por la quinta estrategia.
- Las decisiones de producto que siguen abiertas y que E5 no toma: cerrar E1, E3 y E4 por mérito propio (ventaja bruta
  cero o negativa con muestra abundante); subir `prueba.operaciones_min` de 50 a 250; RN-06 (la orden vive una vela:
  sigue siendo el primer o segundo filtro de todas las estrategias, 18–35 %).
- §5.4 de la Spec sigue diciendo «3 estrategias» en la matriz (30/12/6 corridas) desde antes de E4; la corrida real
  hace 40/20/10 con cinco. No se corrigió en este cambio: es texto, no regla, y se anota.

## Alternativas descartadas

- **Time-series momentum de 12 meses** (Moskowitz, Ooi y Pedersen, 2012): la base académica más sólida, pero su
  horizonte (un mes) no encaja con un gatillo diario a 2R en ~8 días.
- **Sistema de las Tortugas / Donchian 55-20:** el más documentado históricamente, pero vive de dejar correr, y acá el
  objetivo 2R corta siempre (punto 3).
- **Reversión corta tras caídas consecutivas:** E3 ya mostró que apostar contra el movimiento pierde −0,25R brutos en
  estos activos y con esta geometría.
- **Minar los datos 2005–2018** buscando qué funcionó: produce un ganador falso con la misma cara que uno verdadero y
  gasta el fuera de muestra.
