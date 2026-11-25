## Supabase Auth

Sección para la skill `stack-app` de un proyecto cuya autenticación es Supabase Auth (con Next.js). Lo propio del
proyecto (roles, quién entra, qué ve cada rol) va en la config y en la skill del proyecto.

### Sesión
- Entrada con magic link u OTP por correo; las URL de redirección permitidas viven en `supabase/config.toml` y se
  aplican con la CLI desde GitHub Actions, nunca a mano en el panel.
- La sesión se lee en el servidor con el cliente SSR (`@supabase/ssr`) y la refresca el middleware. En el servidor se
  confía en `getUser()` (valida el token con Supabase), no en `getSession()` sola.
- El rol vive en una tabla del proyecto (no en los metadatos que el usuario puede editar) y RLS es la segunda capa:
  cada política consulta ese rol.
- Un usuario nuevo no tiene rol hasta que una persona o una RPC `security definer` se lo da.

### Claves
- La URL y la clave `publishable` son públicas; la `secret` (o el service role) solo en el servidor, Edge Functions y
  GitHub Actions. Nunca en el navegador ni en una variable pública.

### Nunca en tests ni en la fábrica
- Tests con mocks del cliente de Supabase; nunca un usuario real ni la red de un proyecto remoto.

### Qué mira cada agente
- **revisor-seguridad:** una ruta sin sesión que debía tenerla; `getSession()` como única prueba de identidad en el
  servidor; el rol leído de metadatos editables por el usuario; la clave secreta en el cliente. Un cambio en el
  middleware o en la configuración de la autenticación es riesgo alto.
