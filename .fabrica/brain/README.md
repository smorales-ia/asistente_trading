# Cerebro de la fábrica

Lo que la fábrica sabe y decidió, sin depender del proyecto donde está instalada. Viaja con ella en el manifiesto
(`.fabrica/manifiesto.json`): al copiar la fábrica a otro proyecto, su cerebro llega completo.

- **Reglas (FA-nn):** [reglas.md](reglas.md), por tema (un título `## <tema>` por tema). Cada una se cita `FA-nn`.
- **Decisiones (DF-nnn):** un archivo por decisión en [decisiones/](decisiones/), `DF-nnn-<slug>.md`, con primera línea
  `# DF-nnn · <título>`. Cada una se cita `DF-nnn`.
- **Lo del proyecto** (sus reglas y sus decisiones) lo cita solo el proyecto. Un archivo de la fábrica cita su FA o su
  DF, nunca la regla o la decisión del proyecto; lo comprueban `node scripts/fabrica/cerebro.mjs comprobar` y
  `pnpm brain:check`. Excepción declarada por ruta: el núcleo de la llave de tanda y los demás de `EXCEPCIONES_CITAS` en
  `scripts/fabrica/cerebro.mjs` (sus citas las reescribe la sesión de cierre).
- **De dónde sale cada una:** las tablas de abajo. Los números van sin el prefijo del proyecto. Una regla del proyecto
  que pasó a la fábrica («sí») deja en su archivo de tema una lápida de una línea («pasó a FA-yy el AAAA-MM-DD»); la que
  sigue en el proyecto («no») conserva su texto y su FA es la versión general. Cada decisión con DF gana, en el proyecto,
  una línea «→ DF-nnn» que apunta aquí. El número de una FA y de una DF es el de la regla o decisión de la que sale.
- **Cambios:** agregar, cambiar o retirar una FA o una DF pide el OK del responsable (FA-03); nunca se renumera.
- **Lo que nace en la fábrica** (sin regla ni decisión del proyecto de origen: DF-109 a DF-113, FA-189, FA-190) toma el
  siguiente número libre de las dos numeraciones, la de la fábrica y la del proyecto de origen, no tiene fila en las
  tablas y su archivo dice «nace en la fábrica».
- **Respuestas (FB-12):** [respuestas.json](respuestas.json) dice qué hizo la fábrica con cada lección que le mandó un proyecto: clave = firma `dominio/tema`, valor = `FA-<n>` (una FA de reglas.md), `ficha:<nombre>` o `es tuya`. Lo escribe solo el bibliotecario de la fábrica, en el mismo commit de su propuesta del PR «Aprendizajes de la fábrica»; viaja en el manifiesto y el barrido de cada proyecto cierra sus firmas enviadas con `node scripts/fabrica/respuestas-fabrica.mjs aplicar --escribir` (lo valida `validar`).

## Reglas

| Regla del proyecto | FA | Pasó |
|---|---|---|
| 01 | FA-01 | sí |
| 02 | FA-02 | sí |
| 03 | FA-03 | sí |
| 04 | FA-04 | sí |
| 05 | FA-05 | sí |
| 06 | FA-06 | sí |
| 07 | FA-07 | sí |
| 14 | FA-14 | sí |
| 16 | FA-16 | sí |
| 24 | FA-24 | sí |
| 25 | FA-25 | sí |
| 27 | FA-27 | sí |
| 28 | FA-28 | sí |
| 30 | FA-30 | no |
| 33 | FA-33 | sí |
| 46 | FA-46 | no |
| 48 | FA-48 | sí |
| 49 | FA-49 | sí |
| 50 | FA-50 | sí |
| 51 | FA-51 | sí |
| 52 | FA-52 | no |
| 53 | FA-53 | sí |
| 54 | FA-54 | sí |
| 55 | FA-55 | sí |
| 56 | FA-56 | sí |
| 57 | FA-57 | sí |
| 67 | FA-67 | sí |
| 68 | FA-68 | sí |
| 70 | FA-70 | sí |
| 92 | FA-92 | sí |
| 93 | FA-93 | sí |
| 95 | FA-95 | sí |
| 96 | FA-96 | sí |
| 97 | FA-97 | sí |
| 98 | FA-98 | sí |
| 111 | FA-111 | sí |
| 112 | FA-112 | sí |
| 113 | FA-113 | sí |
| 114 | FA-114 | sí |
| 115 | FA-115 | sí |
| 116 | FA-116 | sí |
| 117 | FA-117 | sí |
| 119 | FA-119 | sí |
| 120 | FA-120 | sí |
| 121 | FA-121 | sí |
| 122 | FA-122 | sí |
| 123 | FA-123 | sí |
| 124 | FA-124 | sí |
| 125 | FA-125 | sí |
| 126 | FA-126 | sí |
| 127 | FA-127 | sí |
| 128 | FA-128 | sí |
| 129 | FA-129 | sí |
| 130 | FA-130 | sí |
| 131 | FA-131 | sí |
| 132 | FA-132 | sí |
| 133 | FA-133 | sí |
| 134 | FA-134 | no |
| 135 | FA-135 | sí |
| 136 | FA-136 | no |
| 137 | FA-137 | sí |
| 138 | FA-138 | sí |
| 139 | FA-139 | no |
| 140 | FA-140 | sí |
| 141 | FA-141 | sí |
| 142 | FA-142 | sí |
| 143 | FA-143 | sí |
| 146 | FA-146 | sí |
| 147 | FA-147 | sí |
| 150 | FA-150 | sí |
| 158 | FA-158 | sí |
| 159 | FA-159 | sí |
| 163 | FA-163 | sí |
| 164 | FA-164 | sí |
| 165 | FA-165 | sí |
| 166 | FA-166 | sí |
| 168 | FA-168 | sí |
| 169 | FA-169 | sí |
| 172 | FA-172 | sí |
| 173 | FA-173 | sí |
| 174 | FA-174 | sí |
| 175 | FA-175 | sí |
| 178 | FA-178 | sí |
| 179 | FA-179 | sí |
| 186 | FA-186 | sí |
| 187 | FA-187 | sí |

## Decisiones

| Decisión del proyecto | DF |
|---|---|
| 001 | DF-001 |
| 003 | DF-003 |
| 004 | DF-004 |
| 005 | DF-005 |
| 006 | DF-006 |
| 007 | DF-007 |
| 008 | DF-008 |
| 011 | DF-011 |
| 012 | DF-012 |
| 014 | DF-014 |
| 015 | DF-015 |
| 016 | DF-016 |
| 018 | DF-018 |
| 019 | DF-019 |
| 020 | DF-020 |
| 021 | DF-021 |
| 022 | DF-022 |
| 023 | DF-023 |
| 024 | DF-024 |
| 026 | DF-026 |
| 027 | DF-027 |
| 028 | DF-028 |
| 031 | DF-031 |
| 032 | DF-032 |
| 033 | DF-033 |
| 035 | DF-035 |
| 036 | DF-036 |
| 037 | DF-037 |
| 038 | DF-038 |
| 039 | DF-039 |
| 040 | DF-040 |
| 041 | DF-041 |
| 042 | DF-042 |
| 043 | DF-043 |
| 044 | DF-044 |
| 046 | DF-046 |
| 047 | DF-047 |
| 049 | DF-049 |
| 051 | DF-051 |
| 052 | DF-052 |
| 054 | DF-054 |
| 057 | DF-057 |
| 059 | DF-059 |
| 060 | DF-060 |
| 062 | DF-062 |
| 063 | DF-063 |
| 066 | DF-066 |
| 067 | DF-067 |
| 068 | DF-068 |
| 069 | DF-069 |
| 070 | DF-070 |
| 071 | DF-071 |
| 075 | DF-075 |
| 092 | DF-092 |
| 107 | DF-107 |
| 108 | DF-108 |
| 144 | DF-144 |
