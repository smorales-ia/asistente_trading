# Reglas · tests

Las reglas de tests que aplican hoy son las de la fábrica, en su cerebro [reglas](../../../.fabrica/brain/reglas.md): FA-06 (invariantes como
test), FA-97 (transiciones irreversibles: afirmar las escrituras) y FA-134 (tipar los `vi.fn` que se leen). Cómo se
prueba este producto: skill `stack-app` §Tests y gate y skill `plataforma-datos` §Qué mira cada agente (mocks siempre,
fixtures sin red, pgTAP por tabla). Este archivo recibe las reglas propias de tests cuando aparezcan (número siguiente al
más alto de la carpeta, [README](README.md)).
