# ADR-015 · Puerta abierta de E2 al fuera de muestra, para compararla con E5

- **Estado:** aceptada — decisión de producto de Sergio, 24-dic-2026 («Prueba E2 en la data fuera de muestra y luego
  compara su resultado con lo que se obtuvo con E5 en dicha data»)
- **Contexto:** [ADR-013](ADR-013-puerta-abierta-e5-y-refirma-declarada.md) · [ADR-014](ADR-014-fuera-de-muestra-agrupado-y-rejuicio-de-e5.md)
  · corrida 51647590625 · issue 126 · RN-44 · RN-25 · RN-29 · RN-31 (Spec v1.2.12)

## Contexto

La corrida 51647590625 (24-dic-2026, 15:52 a 16:43 de Concepción) juzgó el fuera de muestra de E5 agrupado: 50
operaciones, PF 1,59, +0,263R, caída máxima 8,7 %; Puerta 1: sí, con BTC 4h, EUR/USD 1d y oro 1d activas. E2, sin el
filtro de extensión (v1.2.4), había cerrado el diseño `descartada` con 437 operaciones y +0,0915R, bajo los cuatro
umbrales de rentabilidad de RN-28 (el 46 % del mínimo de expectativa; E5 estaba al 88 %).

Sergio preguntó si convenía probar «los 3 mejores activos de E2» fuera de muestra. La respuesta del equipo fue que no, y
por qué: elegir activos después de mirar el diseño es la selección que RN-31 prohíbe; RN-44 se escribió para una sola
estrategia a un paso del umbral; E2 y E5 son primas (las dos compran rupturas) y E5 ya aprobó; cada estrategia que entra
al fuera de muestra sube el falso positivo conjunto (≈ 6 % con dos, ≈ 13 % con cinco); y un fuera de muestra gastado no
se recupera. Sergio reafirmó el pedido. Es una decisión de producto suya (Spec §16.6) y se ejecuta de la única forma
honesta: declarada antes de mirar un dato, con todas las combinaciones, sin tocar un parámetro.

## Decisión

1. **RN-44 pasa de una estrategia a una lista declarada** (`excepciones.puerta_abierta.estrategias: [E5, E2]`). El código
   lee la lista en un solo lugar (`excepciones.ts`, `puertasAbiertas` y `puertaAbierta(criterios, e)`); `elecciones`,
   `decidir` R3 y el informe por estrategia la consultan igual que antes. La forma vieja (`estrategia: E5`) se sigue
   aceptando.
2. **E2 entra tal cual**: parámetros base de la v1.2.4, con todas sus combinaciones de PF ≥ 1,0 en la corrida `veto`
   agrupada (nunca «los 3 mejores»); si tiene menos de 3 activos con PF ≥ 1,0 no entra (RN-28) y ese resultado se acepta.
   RN-29 agrupado es su único juez, con la expectativa de su diseño agrupado (+0,0915R) como referencia; si pasa se
   opera donde PF ≥ 1,0 (RN-30); si no, queda descartada con el fuera de muestra gastado.
3. **E5 no se re-juzga.** La corrida completa rehace todo (RO-01), pero el motor es determinista sobre datos congelados
   al 2026-11-01: su corrida agrupada da las mismas operaciones y el mismo veredicto. La comparación E2 contra E5 se lee
   del issue «Puerta 1», que trae las métricas RN-29 de la corrida agrupada de cada estrategia (PR 127).
4. **Re-firma declarada** (RN-25): reemplaza al `55f63939…` con `rejuzga_fuera_de_muestra: true`, porque el vigente ya
   corrió su fuera de muestra. La Spec amplía el significado del flag: también cubre abrir el fuera de muestra a otra
   estrategia declarada sin tocar lo ya juzgado. Queda anotado en `preregistros.rejuzga_oos` y en el motivo.

## Por qué así y no de otra forma

- **Declarada antes de mirar.** Nadie leyó un número de E2 en 2019–2026: el artefacto de la corrida no se puede bajar
  desde la nube y los informes están en Storage autenticado. La regla y el riesgo quedan escritos en `prereg.md` antes
  de la corrida, como con E5.
- **Todas las combinaciones, no las mejores.** La selección por activo que vale es la pre-registrada (PF ≥ 1,0 en el
  diseño, RN-28 y RN-30), la misma que aplicó a E5. Elegir 3 a mano haría incalculable el falso positivo.
- **El costo queda escrito donde se decide.** RN-44 dice ahora que cada estrategia declarada suma un intento y cuánto
  cuesta; el ADR-013 decía «una puerta, no una lista» por eso mismo. Sergio lo aceptó con el número a la vista.
- **Sin migración.** La RPC `refirmar_preregistro` ya exige el flag en el JSON firmado y la lista vive en los criterios
  firmados; nada cambia en la base.

## Lo que se cayó

- Probar «los 3 mejores activos» de E2: selección después de mirar (RN-31).
- Correr E2 en el fuera de muestra sin declararla en el pre-registro: la puerta de RN-44 existe para que la regla esté
  escrita antes; sin firma, el resultado no tendría valor.
- Un flag nuevo en la RPC para distinguir «re-juicio» de «abre a otra estrategia»: una migración más, con su pgTAP y su
  carrera con el deploy, para un dato que ya queda en el motivo firmado.

## Consecuencias

- La corrida completa vuelve a correr al entrar el merge a `dev` (firma nueva + tag `prereg-2026-12-24-<hash8>`): E1,
  E3 y E4 siguen paradas en el diseño; E5 repite su resultado; E2 llega al fuera de muestra si tiene ≥ 3 activos con
  PF ≥ 1,0 en el diseño agrupado.
- El sistema lleva **dos** estrategias juzgadas fuera de muestra. Una tercera exige revisar antes los criterios (RN-44).
- **Hallazgo al pasar, pendiente:** nada en el código marca `preregistros.oos_corrido = true` cuando corre el bloque
  prueba (la columna existe desde la migración 0003 y la RPC la lee), así que «se niega a correr dos veces» de RN-25 no
  se aplica solo hoy. Es un defecto de implementación, para una tarea aparte con su migración.
