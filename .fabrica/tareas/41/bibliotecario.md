# Bibliotecario · tarea 41 (borrador para el barrido, no decide)

Rutas de captura relativas a `.fabrica/tareas/41/aprendizajes/`. Repo copia (`es_fabrica: false`): lo de fábrica va al buzón, sin tocar sus archivos.

| ítem | firma | ¿existe? (o alias de) | destino propuesto (escalera) | evidencia |
|---|---|---|---|---|
| redactor-spec-01 | `factory/leccion-a-codigo-en-ruta-fija` | Nueva (sin firma, alias ni pedido en el registro) | Buzón de salida (trae síntoma, causa y prevención) → `enviada`; entra en la entrada de bitácora de la tarea | `01-redactor-spec.json:43` |
| redactor-spec-02 | `spec/config-propuesta-desactualizada` | Nueva | `captura` + línea en la bitácora; la captura sugiere `issue_producto` (poner al día la Spec §16.1 la decide Sergio: Duda) | `01-redactor-spec.json:63` |
| recepcion-01 | `factory/candado-config-fabrica` | Nueva; ya lo dice `referencia.md:142` (tabla FIJAS) y BC-15 (`bateria-ciega.json:22`) | Cita de regla vigente, sin texto nuevo; alias común con la fila siguiente | `00-recepcion.json:25` |
| constructor-01 | `factory/constructor-fijas-sin-llave-bloqueado` | Nueva; misma regla (FIJAS + BC-15) | Alias de `factory/candado-config-fabrica`; cita, sin fuga | `03-constructor-vuelta1.json:24` |
| constructor-02 | `factory/premisa-medida-antes-de-construir` | Alias de `fabrica/ro-48` (FA-48; ya tiene `datos/premisa-medida-antes-de-construir`) | Sumar ocurrencia y cita, sin fuga | `03-constructor-vuelta1.json:40` |
| probador-rojo-01 | `factory/config-sin-test-verifica-por-comando` | Nueva (sin firma ni alias en el registro) | Solo `captura`, como cita; no sube con 1 tarea y costo bajo | `02-probador-rojo.json:21` |

## Notas para el barrido
- Bitácora: una sola entrada agrupada (el pedido recorrió recepción, spec y pruebas y se bloqueó en construcción: `factory.config.json` está en FIJAS).
- El pedido de origen es `factory/riesgo-origen-de-datos-backtest` (`issue pedido (AA7)`): la regla de riesgo sigue sin aplicarse; no darla por bajada.
- La prevención de redactor-spec-01 toca cómo el bibliotecario escribe sus pedidos: si el destino cae en FIJAS, el cuerpo del issue debe decir que lo aplica Sergio o una sesión manual con su OK.

## Capturas inválidas
- `09-director.json`: `director-01.resumen` tiene 310 caracteres (máximo 200 en `.fabrica/aprendizajes.schema.json`). Se salta. Su firma es la misma de redactor-spec-01 (`09-director.json:20`), así que no se pierde la lección.

## `lecturas.no_encontrado`
- `01-redactor-spec.json`: «¿Cómo avanza una tarea cuyo único archivo está en FIJAS del candado (factory.config.json), si nadie de la factory puede escribirlo?» (buscó en `referencia.md`, `SKILL.md`, `constructor.md`, `recepcion.md`).
  - Barrido: BC-15 ya cubre «marco BLOQUEADO para Sergio», no quién aplica el cambio. Candidata a pregunta de batería (`ambito: factory`) y a puntero en el índice del proyecto; lo de la fábrica viaja en el buzón.
