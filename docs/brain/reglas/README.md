# Reglas operativas del proyecto (RO-xx) · índice

Las reglas aprendidas **de este proyecto**, por tema, una en **un solo** archivo. Antes del primer comando de terminal
va [comandos](comandos.md) (FA-131); el resto, el del tema que vas a tocar.

**Dos cerebros** (asesoría «dos cerebros», `docs/_planes/ASESORIA_DOS-CEREBROS-20261119.md`):
- Las reglas **de la fábrica** se llaman FA-nn, viven en [`.fabrica/brain/reglas.md`](../../../.fabrica/brain/reglas.md),
  viajan con ella y se actualizan solas con cada versión. Aquí no se copian.
- Las reglas **del proyecto** (RO-xx) viven aquí y solo aquí; las vigentes, en la tabla de abajo. El proyecto
  partió el 17-nov-2026 sin reglas propias. Las 23 RO que se habían copiado de `if-ejecutiva` se borraron el 25-nov-2026 (fábrica 1.1.0) y cada
  cita pasó a su FA con el mismo número.
- Una lección de alcance fábrica que aprenda este proyecto no se vuelve RO: el bibliotecario la manda al buzón de la
  fábrica (`proyecto.es_fabrica` = false), y vuelve como FA en la versión siguiente.

| Archivo | Qué cubre |
|---|---|
| [comandos](comandos.md) | Datos del entorno (PC de Sergio, nube, CI): qué corre dónde, git, pnpm, Supabase CLI. Sin RO propias todavía |
| [tests](tests.md) | Cómo se prueba este producto: **RO-03** (un test de ausencia se acota a su interfaz) · **RO-05** (el grep de un criterio ve los comentarios) · **RO-06** (la paridad backtest/radar se prueba en toda la vida del aviso) |
| [corrida](corrida.md) | La corrida del backtest y cualquier proceso largo: **RO-01** (se reanuda desde donde quedó) · **RO-02** (cada cosa corre donde corresponde: Actions, el PC o una sesión) |
| [interfaz](interfaz.md) | Lo que se ve en las pantallas del dashboard: **RO-07** (el ámbar va en el icono o el borde, el texto chico en color neutro) |
| [datos](datos.md) | RPC, triggers y Edge Functions que leen configuración y deciden: **RO-04** (una regla de riesgo falla en cerrado) · **RO-08** (las cifras que cita el prompt llevan su precisión y su contexto) |

## Numeración

- Cada regla conserva su número **RO-xx para siempre**: se cita en todo el repo. Nunca se renumera.
- Una regla nueva de este repo toma el número más alto + 1 de esta carpeta (la primera será la número 1). Los números RO del
  proyecto y FA de la fábrica no chocan: son series distintas.
- Una regla retirada o fundida deja una **lápida** de una línea en su archivo: `RO-xx · retirada el <fecha>` o
  `RO-xx · fundida en RO-yy el <fecha>`.
- Agregar, cambiar, fundir o retirar una regla exige el OK de Sergio (FA-03). Una entrada de bitácora no.
- Toda RO vigente tiene su lección en `.fabrica/aprendizajes/registro.json` (`node scripts/fabrica/sembrar-registro.mjs
  --escribir` en el mismo commit; el gate lo comprueba).

## Cómo citar

Una RO del proyecto o `FA-135` a secas (el número basta), o con enlace al archivo del tema cuando el lector no tenga el índice a mano.

## Datos que vencen (marcas de verificación)

- Formato: `(verificado AAAA-MM-DD · <ambiente> [· <clase>] [· <nota>])`. Si nadie lo miró en vivo:
  `(sin verificar en vivo desde AAAA-MM-DD · <clase>)`.
- Plazos por clase (`.fabrica/aprendizajes/registro.json` → `vencimientos`): `cuentas-y-accesos` 90 días ·
  `entorno-maquina` 30 · `esquema-supabase` 60 · `otro` 90 (también si la marca no trae clase).
- `pnpm brain:check` avisa la marca vencida. Quien re-verifica es el **bibliotecario** en su barrido.
