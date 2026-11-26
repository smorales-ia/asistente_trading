## Doppler

Sección para la skill `stack-app` de un proyecto cuyos secretos viven en Doppler (DF-005). Lo propio del proyecto
(nombre del proyecto en Doppler, qué variables lleva cada config) va en la config y en la skill del proyecto.

### Dónde viven
- Un proyecto de Doppler con una config por ambiente: `dev`, `qa` y `prd`. El hosting y GitHub Actions reciben los
  valores por la integración de Doppler o por un token de servicio de su config; nunca copiados a mano.
- La nube de la fábrica lee solo `dev`, con un token de servicio **de solo lectura** (`DOPPLER_TOKEN`) que se genera
  para ella y se puede revocar por separado. Nunca un token de `qa` ni de `prd` en una sesión.
- Nada de archivos `.env*` en el repo; uno local nunca se sube.

### Cómo se usan
- Nunca se lee `.env*`, Doppler ni las variables de entorno para mostrarlas, ni se imprime un secreto: un secreto se
  comprueba por nombre y largo. En un informe va el archivo, la línea y el tipo; nunca el valor.
- Un secreto nuevo: su nombre en la ficha de la herramienta que lo usa y en la config del proyecto; su valor, solo en
  Doppler.
- Rotar un secreto es cambiarlo en Doppler y redeplegar; el repo no cambia.

### Qué mira cada agente
- **revisor-seguridad:** un valor de secreto en el código, un test, un log o un informe; un `.env*` agregado al repo;
  una sesión con un token que no es el de solo lectura de `dev`.
