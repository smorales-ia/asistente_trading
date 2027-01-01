# Guiar a Sergio en pantalla

> Cómo se trabaja con Sergio cuando hay que hacer algo en un navegador o apretar un botón (lo que `CLAUDE.md` resume
> como «Claude marca el botón exacto; Sergio solo pega secretos y aprieta el último botón»). Son lecciones de las
> sesiones del PC del 17 al 27-nov-2026; una sesión en la nube las usa para escribir instrucciones que él pueda seguir.
> Ningún valor secreto aquí.

## Su modo de trabajo

- Sergio es el dueño del producto, no técnico; le habla uno en español de Chile simple, con tuteo, sin inglés. Lo pidió
  así el 25-nov-2026: «que se haga casi solo, pedirme lo estrictamente necesario, tandas largas», y el 26-nov-2026:
  «yo solo pego; tú señalas y marcas dónde dentro del navegador».
- Las decisiones de producto son suyas: se le presentan como preguntas cerradas o como pendientes `D-xx` de la Spec §15,
  nunca las toma un agente. Pide que se verifique la fuente antes de informarle (nada de suposiciones).
- Un paso a la vez: un botón, se espera a que diga «listo», se comprueba, el siguiente.

## Marcarle el botón en el navegador de la app

- Lo que le sirve es un recuadro **dentro de la página**: con `javascript_tool` se agrega un `div` fijo (clase
  `.guia-claude`, borde rojo, `pointer-events: none`) sobre el botón o el campo, y se deja el cursor en el campo.
  Imágenes o capturas aparte no le sirven.
- Los botones «Copy» de Supabase y Doppler fallan en el navegador de la app: copia con **Ctrl+A / Ctrl+C** sobre el valor.
- Claude no tiene sesión en Supabase, Doppler, GitHub ni v0: cuando hace falta ver un panel, se le pide a Sergio que
  inicie sesión en el navegador de la app y se sigue desde ahí.

## Secretos

- Claude **nunca** copia, pega ni lee un valor: Sergio lo copia de donde vive (Doppler `iapro`) y lo pega donde va
  (GitHub → Environments). Claude verifica después por nombre y largo.
- Doppler muestra el valor en claro después de un clic de Sergio: mientras haya un valor revelado en pantalla **no** se
  lee la página (`get_page_text`, `read_page`) ni se toma captura. Primero se le pide que lo oculte.

## Merges y promociones

- Con el gate todavía corriendo, se le marca **«Enable auto-merge»** en el PR; el merge entra solo cuando el gate pase.
- Promoción `dev → main` (FA-164; sin `qa`, ADR-004): rama congelada `promo/<rama>-<sha8>` creada en el commit
  revisado y PR por `gh pr create`; Sergio aprieta el botón verde.
- **Relanzar un workflow lo hace Sergio, nunca una sesión.** Los comandos `gh workflow run <workflow>` y
  `gh run rerun <id>` sirven para que **él** los corra a mano en su PC (o para que apriete «Re-run jobs» en
  GitHub → Actions). Una sesión de Claude **no** puede correrlos por ninguna vía: el
  [guardia](../../.claude/hooks/guardia-comandos.mjs) bloquea los dos comandos, la misma acción por la API de GitHub
  (`gh api`, `curl`) y cualquier intento desde código, porque los workflows con secretos los lanzan GitHub o
  Sergio. Cuando un job falla por un secreto que faltaba, Claude le deja el comando exacto en pantalla para
  que lo pegue después de cargar el valor; detalle en [reglas/comandos](reglas/comandos.md).

## Rutinas de la nube

Cómo se crean, qué pide la app de Claude en GitHub y qué no se puede hacer por API: [rutinas-fabrica](rutinas-fabrica.md)
§Identificadores.

## v0.dev desde el navegador de la app (panel del Radar, 26 y 27-nov-2026)

El chat de v0 del proyecto está en el README de `docs/_sync_v0/radar-panel/`. Para generar o bajar desde la app:
- el panel del navegador tiene que estar **visible**: si está oculto, v0 corta la generación;
- el primer mensaje después de una pantalla terminada a veces se corta: se reintenta con «continúa»;
- el ZIP del espacio de trabajo se baja con POST a `/api/v2/internal/chats/<id>/workspace-download` (cuerpo
  `{paths:["."], sessionId}`), que devuelve una URL firmada que dura 5 minutos.
