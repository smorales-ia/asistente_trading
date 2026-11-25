# DF-014 · Gate de CI en GitHub Actions y build que valida tipos

- **Estado:** vigente · sale de la decisión 014 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un workflow corre en cada PR y en cada push a las ramas protegidas, sin secretos del repo. El check `gate`
instala con el lockfile congelado y corre los pasos de `gate.pasos` de la config (typecheck, lint, test, `test:hooks`,
`brain:check`, `spec:check`, build); el check `secretos` corre gitleaks en versión fija solo sobre los commits nuevos. El
build no ignora errores de tipos. El gate es el chequeo que usa el auto-merge.
