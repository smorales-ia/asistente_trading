# Reglas · tests

Las reglas de tests que aplican hoy son las heredadas de la fábrica en [fabrica](fabrica.md): RO-06 (invariantes como
test), RO-97 (transiciones irreversibles: afirmar las escrituras) y RO-134 (tipar los `vi.fn` que se leen). Cómo se
prueba este producto: skill `stack-app` §Tests y gate y skill `plataforma-datos` §Qué mira cada agente (mocks siempre,
fixtures sin red, pgTAP por tabla). Este archivo recibe las reglas propias de tests cuando aparezcan (número siguiente al
más alto de la carpeta, [README](README.md)).
