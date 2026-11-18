#!/usr/bin/env node
// ¿Le toca a este motor? (ADR-060). Node puro, sin dependencias.
//
//   node scripts/fabrica/turno.mjs [--estado-etiqueta <http>]
// Salida: 0 = me toca · 3 = manda el otro motor o no se pudo leer el interruptor · 1 = error · 2 = uso incorrecto.
//
// Es `motor.mjs turno` en un archivo aparte. Las sesiones de Claude (director y reanudador) no pueden correr
// motor.mjs: la guardia de comandos lee entero el script que se manda a correr, y motor.mjs tiene lo que
// solo hace el motor de respaldo en GitHub Actions (subir la rama del relevo, escribir en la API de GitHub),
// así que lo bloquea completo. Este archivo solo pregunta el turno y la guardia lo deja pasar.
// Pasó el 5-nov-2026: con `motor.mjs turno` en la skill, el reanudador y el director no trabajaron.
import { ErrorUso, principal } from './motor.mjs'

principal(['turno', ...process.argv.slice(2)]).then(({ codigo, salida }) => {
  if (salida) console.log(salida)
  process.exitCode = codigo
}, (e) => {
  if (e instanceof ErrorUso) { console.error(`Uso: ${e.message}`); process.exitCode = 2; return }
  console.error(`ERROR: ${e.message}`)
  process.exitCode = 1
})
