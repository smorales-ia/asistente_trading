# Reglas operativas (RO-xx) · índice

Las reglas aprendidas, por tema, una en **un solo** archivo. Antes del primer comando de terminal va
[comandos](comandos.md) (RO-131); el resto, el del tema que vas a tocar. Este repo partió el 17-nov-2026 **sin reglas
propias**: las únicas que hay son las que la fábrica cita en sus agentes, heredadas de `smorales-ia/if-ejecutiva`.

| Archivo | Qué cubre |
|---|---|
| [comandos](comandos.md) | Datos del entorno (PC de Sergio, nube, CI): qué corre dónde, git, pnpm, Supabase CLI. Sin reglas RO propias todavía |
| [fabrica](fabrica.md) | Las 23 RO heredadas de la fábrica que citan sus agentes, skills y plantillas (método, comandos, tests, UI) |

## Numeración

- Cada regla conserva su número **RO-xx para siempre**: se cita en todo el repo. Nunca se renumera.
- Las heredadas conservan el número que tienen en la fábrica (`smorales-ia/if-ejecutiva`): por eso aquí hay saltos
  (RO-03, RO-05, RO-06, RO-16…). `pnpm brain:check` los avisa («falta RO-xx»): es esperado, no un error.
- Una regla nueva de este repo toma el número más alto + 1 de **todos** los archivos de esta carpeta:
  `grep -rhoE '\*\*RO-[0-9]+' docs/brain/reglas/ | sort -t- -k2 -n | tail -1` (hoy, del 151 en adelante). Si la fábrica
  trae después una regla con ese número, la de este repo se renumera **antes** de citarla en código (es la excepción
  que paga quien llegó segundo); por eso conviene agrupar las propias en un archivo de tema, no en `fabrica.md`.
- Una regla retirada o fundida deja una **lápida** de una línea en su archivo: `RO-xx · retirada el <fecha>` o
  `RO-xx · fundida en RO-yy el <fecha>`.
- Agregar, cambiar, fundir o retirar una regla exige el OK de Sergio (RO-03). Una entrada de bitácora no.
- Toda RO vigente tiene su lección en `.fabrica/aprendizajes/registro.json` (`node scripts/fabrica/sembrar-registro.mjs
  --escribir` en el mismo commit; el gate lo comprueba).

## Cómo citar

`RO-135` a secas (el número basta: `Grep "RO-135 " docs/brain/reglas/`), o con enlace al archivo del tema cuando el
lector no tenga el índice a mano.

## Datos que vencen (marcas de verificación)

- Formato: `(verificado AAAA-MM-DD · <ambiente> [· <clase>] [· <nota>])`. Si nadie lo miró en vivo:
  `(sin verificar en vivo desde AAAA-MM-DD · <clase>)`.
- Plazos por clase (`.fabrica/aprendizajes/registro.json` → `vencimientos`): `cuentas-y-accesos` 90 días ·
  `entorno-maquina` 30 · `esquema-supabase` 60 · `otro` 90 (también si la marca no trae clase).
- `pnpm brain:check` avisa la marca vencida. Quien re-verifica es el **bibliotecario** en su barrido.
