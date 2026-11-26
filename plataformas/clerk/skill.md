## Clerk

Sección para la skill `stack-app` de un proyecto cuya autenticación es Clerk (con Next.js App Router). Lo propio del
proyecto (roles, qué rutas son públicas, qué ve cada rol) va en la config y en la skill del proyecto.

### Sesión
- El middleware aplica `auth.protect()` a todo `/api/*` salvo las rutas públicas que el proyecto liste (entrada y
  salud). El `auth()` de cada Route Handler es la segunda capa: rol antes de leer o escribir.
- El rol vive en los metadatos públicos del usuario y lo asigna una persona en el panel o un script de servidor;
  nunca el propio usuario desde el navegador.
- Componentes de Clerk en la pantalla; nada de leer la sesión con un fetch propio.

### Claves y ambientes
- `CLERK_SECRET_KEY` solo en el servidor. La publicable (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`) no es secreta:
  `pk_test_…` en desarrollo, `pk_live_…` en producción. Una instancia por ambiente.
- El build del CI necesita una publicable con formato válido: se usa una **ficticia y pública** (`pk_test_` + base64
  de un dominio de ejemplo terminado en «$»), nunca una real.
- El robot de capturas entra con un usuario de prueba de la instancia de desarrollo, nunca con uno real.

### Nunca en tests ni en la fábrica
- Tests con mocks de `auth()` y de `currentUser()`; nunca la red de Clerk.

### Qué mira cada agente
- **revisor-seguridad:** una ruta de `/api/*` fuera de la protección del middleware; un handler sin `auth()` ni rol;
  la clave secreta en el cliente, en una variable pública, en un test o en un log. Un cambio en el middleware es
  riesgo alto.
- **auditor:** ninguna variable pública con un secreto.
