# ADR-019 · `estado_sistema()` recuerda en `jobs_runs` lo que ya avisó hoy, y lee el día de una notificación fallida de `proximo_intento`

- **Estado:** aceptada — decisión de arquitectura de una sesión en la nube (2-ene-2027), al construir RF-35; no cambia
  ninguna regla de producto ni la letra de la Spec
- **Contexto:** RF-35 · Spec §9.2 `RD-watchdog` · §4.2 Flujo E · §4.6 RF-35 P3, RF-31 P5 e INT-1 P7 · §6.3
  `alertas_tv`, `jobs_runs`, `notificaciones` · migración `supabase/migrations/0029_radar_estado_sistema.sql`

## Contexto

`estado_sistema()` estaba comprometida en la Tanda 2 (Spec §4.6 INT-1 P7) y quedó sin construir: el nodo «Estado del
sistema» de `RD-watchdog` llamaba a una RPC inexistente, en `pruebas/` **y** en `prd/`, así que el Flujo E habría
fallado en silencio salvo por `RD-error`.

La Spec pide el efecto y no nombra el mecanismo: §9.2 dice que la función «devuelve cada problema **una sola vez al
día**» y §4.6 RF-31 P5 lo confirma. Para cumplirlo hay que recordar entre llamadas qué ya se avisó, y el watchdog
pregunta siete veces por tarde (cada 15 minutos entre las 19:30 y las 21:00 de Chile).

El camino natural —mirar si ya hay una notificación 🔴 de ese problema creada hoy— **no es posible**: §6.3 no le da a
`notificaciones` ninguna columna de creación (`id`, `tipo`, `prioridad`, `canal`, `payload`, `estado`, `intentos`,
`proximo_intento`, `enviada_en`, `confirmada_en`, `error`), y ninguna migración posterior a la 0012 la altera. Además
esas filas las inserta n8n **después** de la llamada, de modo que un corte de n8n dejaría el problema sin registro.

## Decisión

1. **El registro es `jobs_runs`**, la tabla que §6.3 le da a cada cron, Edge Function y workflow «al empezar y al
   terminar». Cuando `estado_sistema()` devuelve algo, deja una fila `job = 'estado_sistema'` con
   `detalle = {"problemas": [{tipo, sujeto}, …]}`; en la llamada siguiente descarta todo par `{tipo, sujeto}` que ya
   aparezca en una fila suya **del mismo día en hora de America/Santiago**, igual que RF-36 cuenta el mes (§4.6 RF-36
   P1). Si no hay nada que devolver no escribe ninguna fila, como `reintentar_notificaciones()` de la 0017.
2. **La función queda `volatile` y `security definer`, con `execute` solo para `service_role`.** Escribe, así que
   llamarla consume el «una sola vez al día»: no es para la pantalla. La pantalla de Sistema (RF-35) sigue leyendo
   `semaforo_alertas_tv()`, que es `stable` y `security invoker`.
3. **«Del día» de una notificación `fallida` se lee de `proximo_intento`**, el único instante que la base escribe en
   toda notificación (la 0017 lo fija en cada intento) y que en una `fallida` es el de su último intento, a lo más 21
   minutos después de encolarla. La ventana del Flujo E no cruza la medianoche de Chile, así que el día coincide.

## Lo que no se hace

No se crea ninguna tabla, no se altera ninguna existente y no se toca la Spec. No se le agrega `creado_en` a
`notificaciones`: sería una migración nueva **y** un cambio de §6.3, y eso lo decide Sergio.

## Consecuencias

- Si `RD-watchdog` se cae después de llamar a la RPC y antes de encolar el 🔴, el problema ya quedó registrado y no se
  repite hasta el día siguiente. Es el precio de registrar en el instante en que se devuelve, y queda escrito en el
  comentario de la migración.
- Una notificación `fallida` insertada a mano, sin pasar por la cola y por lo tanto sin `proximo_intento`, no se avisa.
- `jobs_runs` gana una fila por tarde con problemas, nunca más de una por llamada con novedades.
- Si algún día se le agrega a `notificaciones` una columna de creación, este ADR se revisa: el punto 3 sobraría.
