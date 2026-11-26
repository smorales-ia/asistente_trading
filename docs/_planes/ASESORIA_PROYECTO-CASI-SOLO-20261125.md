# Asesoría · Que el Radar se haga casi solo, con tandas largas y lo mínimo de Sergio

- **Fecha:** 25-nov-2026 · **Para:** Sergio · **Estado:** propuesta. Las decisiones del §6 son tuyas.
- **Tu pedido:** «que se haga este proyecto todo casi solo, pues se debe pedir a mí lo estrictamente necesario.
  Regla: se trabajará enviando tandas largas, haciendo uso eficiente de la fábrica».
- **Qué leímos:**
  - La Spec v1.0.1 del Radar entera: §1, §3, §4, §7, §8.4, §12, §15, §16 y §17.
  - El [PR #1](https://github.com/smorales-ia/asistente_trading/pull/1).
  - La fábrica 1.1.0 tal como está hoy en `smorales-ia/if-ejecutiva` (`origin/dev`, commit `c2ed78c8`, 25-nov-2026):
    - la skill `fabrica`, el Reanudador, `estado`, `frenos`, `riesgo`, `issue`, `llave`, `crear-issues`, `instalar` y `actualizar`;
    - los workflows `fabrica-*` y `auto-merge`;
    - `operacion.md`, `rutinas-fabrica.md` y `ambientes.md`;
    - los ADR-106, 107, 108 y 112.
  - El repo nuevo de la fábrica, `smorales-ia/fabrica`, creado el 23-nov, versión 1.1.0. Su lista de proyectos ya incluye este repo.
- **Qué probamos hoy:**
  - Las descargas de datos desde este PC (§3).
  - **No** probamos nada en la nube ni en tus cuentas.
- **Equipo:**
  - un arquitecto de la fábrica (tandas, llave, Reanudador);
  - un especialista en Claude Code en la nube (rutinas, cuotas de uso);
  - un especialista en GitHub y seguridad (rulesets, environments, secretos);
  - un especialista cuantitativo (backtest honesto: qué control humano se puede reemplazar sin perder rigor);
  - un operador que cuenta tus clics y tus minutos.

---

## 1. Respuesta directa

**Se puede bajar todo el proyecto a 3 visitas tuyas y 2 merges de tanda. Fuera de eso, solo operas tú cuando haya
señales, porque el sistema nunca opera solo.**

Hoy, tal como está escrita la Spec, el proyecto te pediría unas **25 intervenciones**, varias de horas:
- prototipos en v0;
- exportar velas de TradingView;
- revisar 15 operaciones a mano;
- poner la etiqueta, contestar después de las specs y quitar la etiqueta;
- correr la matriz a mano;
- decidir hasta 30 combinaciones una por una;
- firmar el pre-registro en pantalla;
- y los botones de la Fase 0.

La propuesta saca de tu camino todo lo que no es estrictamente tuyo, con cuatro movimientos:

1. **Todas las decisiones de una vez.** Un cuestionario único (§6) con nuestra recomendación en cada punto. Si
   respondes «acepto todas», eso es un solo mensaje. Lo que no afecta la Tanda 1 se pregunta recién en la Puerta 1.
2. **Un solo PR de arranque.** Junta la fábrica 1.1.0, la Spec 1.1.0 con tus respuestas, la tanda escrita y una
   **llave** que hace que la Tanda 1 parta sola, sin pausa después de las specs y con el PR listo al final.
   Ya existe en la fábrica (ADR-107) y se usó en las tandas A, B y C.
3. **La Tanda 1 completa, en una sola tanda larga:**
   - construye el backtest;
   - al entrar a `dev`, corre sola la matriz, sube los resultados y escribe el informe;
   - aplica los criterios pre-registrados a cada combinación, sin que tú decidas una por una.
4. **Tu merge vale como firma.** El merge de la Tanda 1 es la firma del pre-registro: deja tag y hash. Tu único
   control de esa tanda es también el que la Spec exige.

**Lo que no se puede quitar, y por qué:**
- Las decisiones de producto: la fábrica no decide producto (Spec §16.6).
- Las cuentas y los pagos a tu nombre (TradingView, OANDA, Supabase Pro).
- Pegar secretos: Claude nunca escribe claves.
- El merge de cada tanda y las promociones a `qa` y `main`: la fábrica bloquea a propósito que un agente mergee
  código del producto (ruleset «sin excepciones», guardia, riesgo alto).
- Operar: el sistema avisa, tú decides y ejecutas.

---

## 2. Tus 3 visitas, una por una

| Visita | Cuándo | Qué haces tú | Tiempo |
|---|---|---|---|
| **1 · Arranque** | Ahora, una sola vez | Respondes el cuestionario (§6); dices «sí» en el chat para que Claude configure GitHub; pegas los secretos que solo tú puedes copiar; creas el ambiente de nube y 2 rutinas en claude.ai/code con textos listos; 3 merges seguidos del PR de arranque (`dev` → `qa` → `main`) | 45–60 min, guiado paso a paso |
| *(sola)* | 1 a 3 días | **Tanda 1 · Backtest**: parte sola, se construye por bloques y se retoma sola si se corta. Al terminar te llega un correo con el PR | 0 min |
| **Merge 1** | Cuando llegue el correo | Mergeas el PR de la Tanda 1 = firmas el pre-registro. La matriz corre sola en GitHub (< 10 min), sube a Supabase y deja el informe | 2 min |
| **2 · Puerta 1** | Cuando llegue el informe | Lees 1 página: ¿alguna estrategia aprobó en ≥ 3 de 5 activos?<br>**Si no:** el proyecto se cierra, como dice la Spec, con costo ≈ US$0.<br>**Si sí:** respondes el segundo cuestionario (D-02, D-03, D-06 a D-09) y abres las cuentas de la Tanda 2 con guía: TradingView, OANDA demo, Pushover, clave de Claude API y Railway. Pegas sus claves en Doppler | 30–60 min |
| *(sola)* | 2 a 4 días | **Tanda 2 · Radar**: parte sola con una segunda llave, que entra en el mismo PR donde queda registrada la Puerta 1 | 0 min |
| **Merge 2** | Cuando llegue el correo | Mergeas la Tanda 2 | 2 min |
| **3 · Producción** | Puerta 2 (semana 8) | Creas Supabase prd (pago, org Pro). Pegas el Pine y el secreto en las alertas de TradingView (Claude te lleva hasta la pantalla). Haces 2 promociones a `main` | 30–45 min |

Después de eso, el sistema te avisa por push y correo cuando hay señal, y tú decides en el broker. El informe mensual
llega solo.

---

## 3. Lo que frenaría una tanda larga hoy, y cómo lo resolvemos

La fábrica se detiene cuando una spec queda BLOQUEADA o cuando un «Listo cuando» exige algo que ella no puede hacer.
Revisamos la Tanda 1 completa buscando eso y encontramos seis frenos:

| # | Freno | Dónde | Propuesta (tú decides en §6) |
|---|---|---|---|
| 1 | **Stooq ya no deja descargar en automático.** Hoy responde con una verificación de navegador que pide JavaScript | RF-03 (^SPX, ^NDX, ^DAX, plata diario) | **Yahoo** (mismo dato diario, de contado) como fuente principal, con el mismo manifiesto y caché. Su respuesta llegó bien hoy |
| 2 | **Dukascopy no respondió desde este PC** (se agotó la espera). Puede ser la red local | RF-03 (oro, forex y plata 1h) | Sin cambio: la tanda la prueba desde GitHub; si falla ahí, usa el export manual que ya prevé la Spec, marcado como pendiente. No te frena |
| 3 | **RF-01 exige 300 velas exportadas de TradingView por activo.** Exportar requiere plan pago, y la Spec dice comprar recién después del bloque base | RF-01 | En la Tanda 1, comparar con una **referencia independiente**: las fórmulas publicadas de Pine más una prueba que demuestra la semilla correcta. La comparación con TradingView real pasa a la Tanda 2, que ya la tiene (RF-30) |
| 4 | **RF-05 pide 5 operaciones por estrategia «verificadas a mano en el gráfico»**: 15 revisiones tuyas | RF-05 | **Casos construidos con resultado conocido**: gap, stop y objetivo en la misma vela, financiación de viernes, salto por tamaño. La fábrica los arma y los verifica sola. Es más estricto que mirar un gráfico, porque cubre justo los casos borde |
| 5 | **Interfaz IF-01 desde v0.dev**: tú abres chats en v0 y copias el código | §8.4, RF-15 a RF-17 | IF-01 es una consola de lectura: la fábrica la construye directo con sus reglas de interfaz y los colores de la Spec. v0 queda para IF-02, si lo quieres |
| 6 | **Pasos manuales al final**: firmar el pre-registro en pantalla, correr la matriz (`workflow_dispatch`) y decidir cada combinación con un botón | RF-02, RF-16, RF-18 | Tu merge de la tanda es la firma (tag más hash). La matriz corre sola al llegar a `dev`. La decisión por combinación la aplica el código con los criterios pre-registrados (RN-28 a RN-30), y tú solo confirmas la Puerta 1 |

También **verificamos D-01** (de dónde salen los datos del sesgo macro). FRED entrega las series `DTWEXBGS` (índice dólar)
y `DGS10` (bono a 10 años) en CSV, sin clave y en automático: hoy bajó `DGS10` desde 1962. La propuesta de la Spec
funciona tal cual.

**Visto por el especialista cuantitativo:** los puntos 3, 4 y 6 no le quitan honestidad al backtest:
- los parámetros quedan congelados con hash **antes** de cualquier corrida;
- el fuera de muestra corre una sola vez, porque el código se niega a repetirlo (RN-25);
- la decisión sale de criterios escritos de antemano.

Lo que más sesga un backtest es una persona eligiendo después de ver los resultados, y eso aquí no puede pasar.

---

## 4. Por qué la tanda puede ser larga sin romperse

- **Una tanda, 18 requisitos y 9 bloques.** La fábrica no tiene tope de requisitos por tanda. Corre 3 bloques por
  sesión y después hace un relevo: la sesión siguiente parte con la memoria limpia y sigue. La Tanda 1 son unas
  3 sesiones encadenadas, sin que hagas nada.
- **Si se corta** (cuota agotada, error, sesión muerta), el Reanudador la retoma cada hora desde el último commit.
  Un corte a mitad de bloque rehace solo ese bloque.
- **Respuestas por adelantado.** Tus respuestas del §6 van escritas en la Spec 1.1.0 y en la sección `## Respuestas`
  del issue. Así el redactor no tiene que preguntarte nada.
- **Sin pausa después de las specs.** Con la llave, si ninguna spec queda BLOQUEADA, la tanda sigue directo a construir.
  Si alguna queda bloqueada (una duda de producto que no previmos), la tanda se detiene y te escribe **una sola vez**
  con todas las preguntas juntas.
- **El riesgo real es la cuota de Claude.** La fábrica de la Ejecutiva está muy activa (25-nov: varias tandas en el
  día) y comparte la cuota con el Radar.
  - Propuesta: lanzar la Tanda 1 cuando la Ejecutiva no tenga una tanda corriendo.
  - Si la cuenta se agota, la tarea queda cortada y se retoma sola cuando la cuota se renueva.
  - El botón `fabrica-cuenta` (cambiar a la cuenta Pro) es opcional: solo si quieres que siga al tiro.

---

## 5. Por qué no te quitamos también el merge de cada tanda

Lo discutimos en el equipo, y estas fueron las posiciones:
- **El operador** quería que todo entrara solo a `dev`. La fábrica sí tiene esa opción (`auto-merge-si-verde`), pero
  hoy solo vale para cambios a la propia fábrica: para código del producto la llave no la abre (`llave.mjs juzgar`).
- **El especialista en seguridad** pidió mantener el merge humano en las tandas de producto. Es la barrera que tú
  mismo pusiste para que ningún agente se dé permisos.
- **El especialista cuantitativo** agregó que en la Tanda 1 ese merge **es** la firma del pre-registro, así que no es
  un clic de más: es el control que la Spec exige.

**Consenso:** 1 merge por tanda (2 en total). Si más adelante quieres quitarlo también, el cambio va en la fábrica,
no en el Radar (§8).

---

## 6. Cuestionario único (Visita 1)

Responde «acepto todas las recomendaciones» o indica solo las que cambias.

| # | Pregunta | Recomendación | Alternativa |
|---|---|---|---|
| 1 | ¿Apruebas la Spec y archivamos los documentos de origen en `docs/_fuentes/`? (D-00) | **Sí** | Seguir revisando antes |
| 2 | Sesgo macro (D-01): ¿FRED `DTWEXBGS` y `DGS10`, con las fórmulas de la Spec? | **Sí** (verificado hoy) | Dejar el bloque `sesgo` sin correr |
| 3 | Índices diarios: Stooq bloquea la descarga automática. ¿Usamos Yahoo como fuente principal? | **Sí** | Bajar los CSV a mano (una tarea tuya) |
| 4 | ¿En la Tanda 1 verificamos los indicadores con una referencia independiente y dejamos la comparación con TradingView para la Tanda 2? | **Sí** | Mantener RF-01: exportas 300 velas por activo con TradingView pagado |
| 5 | ¿Reemplazamos la revisión a mano de 15 operaciones por casos construidos con resultado conocido? | **Sí** | Mantener RF-05: revisas tú en el gráfico |
| 6 | ¿IF-01 (consola del backtest) la construye la fábrica sin v0? | **Sí, sin v0**. IF-02 lo vemos en la Puerta 1 | Prototipos en v0 (tu tiempo en v0.dev) |
| 7 | ¿Tu merge de la Tanda 1 vale como firma del pre-registro, y la decisión por combinación la aplica el código con los criterios pre-registrados? | **Sí** | Firmar y decidir en pantalla |
| 8 | ¿Dónde ves la consola? (D-05) | **Vercel Hobby**: entras con tu GitHub, 2 min en la Visita 1 | Sin consola: solo el informe por correo |
| 9 | TradingView (D-04): la ventana del 23 al 30-nov probablemente no alcanza a tener el resultado del bloque base | **No comprar hasta pasar la Puerta 1**, aunque se pierda el precio de esta semana | Comprar ya el Essential anual (US$155,40) |
| 10 | ¿Autorizas a Claude, con tu cuenta de GitHub en este PC, a configurar el repo? Incluye: environments `dev`, `qa`, `produccion` y `fabrica`; rama `qa`; ruleset «proteger dev-qa-main»; «Allow auto-merge»; permisos de Actions para abrir PR | **Sí**. Claude no toca secretos: esos los pegas tú | Lo haces tú con la guía (unos 20 min más) |
| 11 | ¿Activamos la llave de la Tanda 1 (arranque sola, sin pausa después de las specs, PR listo al final; **el merge sigue siendo tuyo**)? Vence en 30 días | **Sí** | Arranque normal: pones la etiqueta, contestas después de las specs, quitas la etiqueta y pasas el PR a «listo» |

**Lo que no se pregunta ahora** (no afecta la Tanda 1, va en la Puerta 1): D-02, D-03 y D-07 (se miden en la demo de
OANDA), D-06 (dólar observado), D-08 (capital), D-09 (dominio de correo). Mientras tanto rige lo que ya dice la Spec.

---

## 7. Qué hace Claude después de tus respuestas (sin pedirte nada)

1. **Actualiza el PR #1** (o lo reemplaza por uno nuevo) para que lleve:
   - la fábrica **1.1.0**, instalada con el instalador de `smorales-ia/fabrica`. Así las versiones siguientes
     llegan solas cada lunes como PR;
   - la **Spec 1.1.0** con tus respuestas y los RF-01, RF-03, RF-05, RF-16 y RF-18 ajustados según el §6;
   - D-00 aplicado;
   - las asesorías y los dos diagramas de arquitectura que están sin guardar;
   - la **llave** de la Tanda 1 con el texto del issue.
2. **Configura GitHub**, si dices que sí en la pregunta 10, y deja todo verificado.
3. **Te guía en la Visita 1**, un paso a la vez:
   - qué copiar de Doppler y de Supabase, y dónde pegarlo;
   - los textos de las rutinas listos para pegar;
   - los 3 merges.
4. **Vigila el arranque:** confirma que la Tanda 1 partió y te avisa solo si algo necesita tu mano.

---

## 8. Para más adelante: mejoras a la fábrica que bajarían todavía más tus clics

No hacen falta para el Radar ahora. Servirían a todos tus proyectos y se harían en `smorales-ia/fabrica`.

| Mejora | Qué te ahorra | Hallazgo |
|---|---|---|
| Llave de producto con auto-merge a `dev` para proyectos **sin producción** | El merge de cada tanda mientras no hay prd | Hoy `auto-merge-si-verde` solo cubre las rutas de la fábrica |
| Cambio de cuenta automático cuando una se agota | El botón `fabrica-cuenta` y pausar o encender a mano los Reanudadores | `operacion.md` §cuenta; ADR-092 |
| Completar la guía de proyecto nuevo (`instalar.mjs nuevo`) | Pasos que hoy faltan y se descubren tarde | La guía no menciona «Allow auto-merge», los permisos de Actions, el modelo fijo de las rutinas ni el cron `52 * * * *` |
| Revisar qué secretos pide la guía para el ambiente de nube | Un riesgo de seguridad | Pone **todos** los secretos de las fichas como variables de la nube, incluidas claves de producción que la ficha de n8n dice que van solo en GitHub |

---

## 9. Lo que no pudimos verificar

- Que Doppler sincronice solo hacia los environments de GitHub. Si funciona, pegarías cada secreto una sola vez en
  Doppler y nunca más en GitHub. Se prueba en la Visita 1; si no, los pegas en GitHub (4 valores para dev y qa).
- Que Dukascopy responda desde GitHub (desde este PC no respondió).
- El tiempo real de la Tanda 1: depende de la cuota libre. El estimado de 1 a 3 días es nuestro, no está medido.
