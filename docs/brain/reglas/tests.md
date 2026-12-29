# Reglas · tests

Las reglas de tests de la fábrica viven en su cerebro [reglas](../../../.fabrica/brain/reglas.md): FA-06 (invariantes como
test), FA-97 (transiciones irreversibles: afirmar las escrituras) y FA-134 (tipar los `vi.fn` que se leen). Cómo se
prueba este producto: skill `stack-app` §Tests y gate y skill `plataforma-datos` §Qué mira cada agente (mocks siempre,
fixtures sin red, pgTAP por tabla). Las propias del proyecto van abajo (número siguiente al
más alto de la carpeta, [README](README.md)).

## Reglas

- **RO-03 · Un test que prohíbe algo en todo el dashboard se acota a su interfaz.** Síntoma: el test C6 de la consola
  de backtest (IF-01, #7) prohibía `.rpc(` en todo `apps/dashboard/app`, `components` y `lib`; al llegar IF-02, que
  escribe por RPC según la Spec, puso el gate en rojo y costó una vuelta del aprobador. Causa: la propiedad «esta
  interfaz no escribe» se escribió sobre carpetas, no sobre la interfaz. Regla: una aserción de ausencia («nada
  escribe», «no hay X») nombra las carpetas de su interfaz y lo compartido que revisa (por ejemplo `app/backtest/**`,
  `components/backtest/**`) y afirma qué archivos sí miró; nunca barre el app entero. Al sumar una interfaz, se buscan
  los barridos de las anteriores (`apps/dashboard/app/backtest/integracion.test.tsx`). Desde 2026-12-26, #132.
- **RO-05 · El grep de un criterio también ve los comentarios: se corre sobre el archivo terminado.** Síntoma: en #7 y
  en #132 un criterio que prohibía un texto o un número con `grep` («comentarios incluidos») falló por la prosa de un
  comentario de cabecera («día 25» rompió C8 de RF-25). Causa: el criterio mide el archivo entero, no solo el código.
  Regla: quien escribe el archivo corre el grep del criterio sobre el archivo ya terminado antes de cerrar, y los
  comentarios nombran la constante, no el valor prohibido. Desde 2026-12-26, #7 y #132.
