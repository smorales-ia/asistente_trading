# Reglas · pantallas del dashboard

Lo que vale para lo que se ve en `apps/dashboard` (IF-01 e IF-02). Los innegociables de interfaz están en la skill
`stack-app` §Innegociables y la Regla D y los mensajes, en la skill `reglas-proyecto`. La capa de servidor (layouts,
Server Actions, Route Handlers) no tiene reglas aquí: ver `docs/brain/INDICE.md`. Las propias del proyecto van abajo
(número siguiente al más alto de la carpeta, [README](README.md)).

## Reglas

- **RO-07 · El ámbar del semáforo va en el icono o el borde; el texto chico que lo acompaña, en color neutro.**
  Síntoma: en la Tanda 2 (#132) y otra vez en la Tanda 3 (#152) los revisores de UI y de UX marcaron texto chico en
  ámbar `#D97706` sobre blanco (incoherencias y «Pausa propuesta» en `apps/dashboard/components/radar/tarjeta-senal.tsx`,
  línea 146): queda cerca de 3,2:1, bajo el contraste AA que pide RNF-10. Causa: la paleta de Spec §8.1 fija el color
  del semáforo, pero no dice si va en el texto o en el icono, y las specs pidieron la clase en el texto. Regla: el ámbar
  se usa en el icono, el borde o un fondo suave; el texto que lo acompaña va en el color de texto neutro. Una spec que
  pida el color del semáforo lo pide en el icono, y el revisor de UI lo mide. Desde 2027-01-01, #132 y #152.
