## Vercel

Sección para la skill `stack-app` de un proyecto que se hospeda en Vercel. Lo propio del proyecto (plan, dominios,
qué rama es cada ambiente) va en la config y en la skill del proyecto.

### Ambientes
- Producción es el despliegue de la rama de producción; las demás ramas protegidas (integración y qa) son previews con
  su propio juego de variables. Una sesión nunca despliega a mano.
- Las variables de cada ambiente llegan desde el gestor de secretos (integración o token de servicio), no escritas a
  mano en el panel. Solo lo que empieza con `NEXT_PUBLIC_` llega al navegador: nunca un secreto con ese prefijo.
- Las previews pueden quedar públicas: protégelas (Vercel Authentication) si muestran datos.

### Build y funciones
- `vercel.json` (rutas, cabeceras, crons, región y duración de las funciones) vive en el repo y es riesgo alto.
- Las funciones tienen un tiempo máximo por plan: un trabajo largo va al orquestador o a la base, no a una ruta.
- Un cron de Vercel corre solo en producción; lo que deba correr en otros ambientes va en GitHub Actions.
- En Actions el token entra a la CLI por `env:` (`VERCEL_TOKEN`), nunca por argumento: un argumento queda a la vista
  en la lista de procesos y en la traza del shell.

### Qué mira cada agente
- **revisor-seguridad:** un secreto con prefijo `NEXT_PUBLIC_`; una preview con datos sin protección; el token en un
  log o en el repo.
- **revisor-riesgo:** `vercel.json` es `alto`.
