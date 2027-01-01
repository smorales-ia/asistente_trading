---
name: reglas-proyecto
description: Reglas de producto e interfaz de este proyecto (Radar de Oportunidades · IF-01 Consola de Backtest · IF-02 Dashboard del Radar) — quién decide, scope de commits por interfaz, una RF por tarea salvo las dos tandas, cero lógica de negocio en la UI, Regla D, mensaje canónico, idioma, decisiones que ninguna tarea cambia (Spec §1.5), zonas y trampas de la Spec. La cargan todos los agentes de la fábrica (skill de proyecto de nombre fijo, DF-028 · DF-032 de la fábrica); si choca con la spec de una tarea, gana esta skill.
---

# Reglas del proyecto · producto e interfaz

Skill de proyecto de nombre fijo (DF-028 · DF-032 de la fábrica): lo propio del Radar de Oportunidades que los
agentes de la fábrica no nombran. Si choca con la spec de la tarea, **gana esta skill** y lo reportas. Si choca con
`CLAUDE.md` raíz, con la Spec o con un ADR de `docs/brain/decisiones/`, mandan ellos (esta skill quedó vieja: dilo).

## Producto y quién decide
- **Radar de Oportunidades**: sistema personal de swing trading en gráfico diario. Primero un **backtest** honesto
  (Tanda 1, **IF-01** Consola de Backtest) y, solo si una estrategia aprueba fuera de muestra (Puerta 1), un **radar**
  que vigila, avisa y registra (Tanda 2, **IF-02** Dashboard del Radar). **El sistema nunca opera solo** (Spec §1).
- **Sergio** es el dueño del producto y no es técnico: lo que él lee (PR, dudas, cierres) va en español de Chile
  simple, con tuteo. Una decisión de producto (una regla de trading, un umbral, un texto de aviso, un activo) es suya:
  `BLOQUEADO: decisión de producto — <pregunta>`; nunca la toma un agente (Spec §16.6).
- **Scope de commits:** `backtest` para IF-01 (Spec §3), `radar` para IF-02 (Spec §4) y para todo lo demás (núcleo,
  fábrica, brain, CI). Es `interfaces[].scope` de `factory.config.json`.
- **Una RF por tarea.** Excepciones: las tres tandas de la Spec §16.4 («Tanda: Backtest» = RF-01…RF-18; «Tanda: Radar»
  = RF-20…RF-39, solo tras la Puerta 1; «Tanda: Ajustes del Radar» = RF-28 y lo que §4.6 cambia, §4.7), cada una en un
  solo PR con fase «solo specs» y bloques (§3.4, §4.5 y §4.7).

## La Spec
- Única y normativa: `docs/_md/Radar_Especificacion_Proyecto_v*.md` (~1.200 líneas); el nombre exacto, con la
  versión vigente, está en la cabecera de `docs/brain/spec-mapa.md`. Se lee por el mapa (skill `leer-spec`); la
  portada y el historial (líneas 1–40) no se leen para construir.
- Zonas: §1 visión, puertas y reglas fijas (§1.5) · §2 arquitectura y decisiones DE-xx (§2.3) · §3 Tanda 1 IF-01 ·
  §4 Tanda 2 IF-02 · §5 estrategias y reglas de trading (RN) · §6 modelo de datos · §7 integraciones · §8 UI ·
  §9 n8n · §10 RNF · §11 RT · §12 ambientes · §13 índice de RN · §14 glosario · §15 pendientes D-xx · §16 fábrica.
- **Trampas de IDs:** los `D-xx` son **pendientes de definición** de §15 (quién decide, qué pasa mientras), no
  decisiones; las decisiones del equipo son `DE-xx` (§2.3). Las `RN-xx` son **reglas de trading** (§5, índice en
  §13), no reglas de interfaz. `INT-1` es el bloque de integración de una tanda, no una RF. Las `RO-xx` son reglas
  operativas del brain (`docs/brain/reglas/`), no de la Spec.

## Decisiones de producto que ninguna tarea cambia (Spec §1.5)
1. Primero demostrar la ventaja, después construir (Puerta 1 antes de la Tanda 2).
2. Lo que se opera es exactamente lo que se backtesteó: un solo código (`radar-core`) para backtest y radar (RNF-01).
3. La señal la decide código determinista; Claude redacta después y no cambia ningún número (RN-40).
4. El sistema avisa y propone; nunca ejecuta. Stop y objetivo viven en el broker desde el primer segundo.
5. Riesgo 1 % por operación con escalera por drawdown; 3 posiciones, 1 por clúster; tamaño solo si es ejecutable.
6. Nada interactivo, gratuito o nuevo en el camino crítico (webhook → señal).
7. Toda señal, ejecutada, ignorada o rechazada, queda en el journal con motivo.
8. Las reglas del guardián se backtestean como las de entrada; el stop solo se mueve a favor.
9. Los parámetros son una tabla versionada: una vez al mes con el informe, nunca después de una pérdida.
10. La base de datos es el cerebro; **n8n solo transporta y avisa**; la UI solo muestra y captura.
Un issue que pida lo contrario → `BLOQUEADO: decisión de producto — <qué regla de §1.5 toca>`.

## Cero lógica de negocio en la UI
La pantalla muestra y captura; nunca decide. La máquina de estados de `senales` y `posiciones`, la clasificación
de un backtest y el límite de posiciones viven en Postgres (RPC `security definer` y triggers, skill
`plataforma-datos`). Un `if` de negocio en un componente o un `UPDATE` directo desde el cliente es hallazgo alto.

## Regla D · feedback de progreso en mutaciones (Spec §8.1)
Todo botón que escriba (RPC) queda `disabled` en vuelo, con `<Loader2 data-icon="inline-start" className="animate-spin" />`,
gerundio con `…` (U+2026: «Guardando…») e inputs deshabilitados. Reset en `finally`, salvo que el éxito desmonte el
componente (entonces solo en `catch`). Resultado por toast sonner + Alert destructive. Una mutación sin Regla D que
permita doble envío es bloqueante.

## Mensajes al usuario
- Error de red, de Supabase, de n8n o de configuración: **«No pudimos completar la acción. Intenta nuevamente en
  unos segundos.»** Nunca el nombre de una variable, un código Postgres ni el cuerpo de un servicio.
- Español con tildes; segunda persona singular; sin exclamaciones; sin exponer errores técnicos. Los términos del
  dominio, iguales al glosario de la Spec §14 (señal, posición, guardián, escalera, clúster, pre-registro).
- El semáforo (verde señal · ámbar cerrar/atención · rojo sistema) siempre con texto o icono, nunca solo color.

## Qué mira cada agente aquí
- **recepción:** Interfaz = IF-01 · IF-02 · transversal (núcleo `radar-core`, fábrica, brain, CI); el scope sale de ahí.
  Un pedido que toque §1.5, una RN o un parámetro pre-registrado (`packages/backtest/config/**`) se frena con la causa;
  una RN o un parámetro pasan solo si la Spec ya trae el cambio y el issue trae el OK escrito de Sergio (`CLAUDE.md`).
- **redactor · probador:** camino de error con el mensaje canónico; Regla D si hay mutación; una RF por tarea; los
  tests nunca usan la red (fixtures congelados en `packages/`, DE-12).
- **revisor-ux:** mensaje canónico, Regla D completa, semáforo con texto, hora de Chile y UTC donde la Spec lo pide
  (RNF-07), español con tildes.
- **auditor:** §1.5 intacto; `docs/_md/` sin cambios salvo que el alcance lo pida; ninguna señal decidida fuera de
  `radar-core`; ningún número cambiado por el redactor con Claude (RN-40).
