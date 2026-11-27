# Plan · Portar el panel de v0 al proyecto, sin chocar con la Tanda 1

- **Fecha:** 27-nov-2026 · **Para:** Sergio y la fábrica · **Estado:** listo; no frena nada.
- **Sale de:** el pedido de Sergio del 26-nov-2026: hacer las interfaces con los prompts de v0, traerlas e integrarlas
  para continuar, pidiéndole lo estrictamente necesario.
- **Prototipo:** [`docs/_sync_v0/radar-panel/`](../_sync_v0/radar-panel/README.md) (14 rutas: IF-02 completo e IF-01).

## Por qué no se copia hoy a `apps/dashboard`

La Tanda 1 (issue #7) está construyendo justo ahora `apps/dashboard` con la consola IF-01 (RF-15 a RF-17). Si alguien
escribe esa carpeta en paralelo, los dos trabajos chocan. Por eso el prototipo queda en `docs/_sync_v0/`, que es donde
la Spec §8.4 dice que vive un prototipo, y se porta en dos momentos que no se pisan.

## Los dos pasos

| Paso | Cuándo | Qué hace la fábrica | Qué necesita de Sergio |
|---|---|---|---|
| **1 · Vestir IF-01** | Apenas la Tanda 1 entre a `dev` | Una tanda corta, «Tanda: Radar B · diseño v0 de la consola IF-01»: toma el diseño de `docs/_sync_v0/radar-panel/` para las 5 pantallas de `/backtest` y para la base del panel (barra lateral, barra superior, tokens, `Cifra`, `Semaforo`, `EstadoBadge`, `BotonGuardar`). Mantiene los datos y las RPC que dejó la Tanda 1 y solo cambia lo visual (§8.4 paso 5) | Nada. Su merge, como siempre |
| **2 · IF-02** | En la Tanda 2, bloque 8 (después de la Puerta 1) | Porta las 7 pantallas de `/radar` y `/entrar` reemplazando los datos simulados por Supabase (Realtime en Señales y Posiciones) y las RPC de §6.4 | Nada: el diseño ya está |

## Lo que se decide aquí (pasa a la Spec en la Puerta 1, junto con las otras respuestas)

- **D-12 queda resuelto:** IF-02 se diseñó en v0 (este prototipo).
- **DE-07 se completa:** IF-01 la construyó la Tanda 1 desde la Spec, y su diseño se toma de este mismo prototipo en
  el paso 1, para que todo el panel se vea igual.
- La Spec no se toca hoy, para no cambiarle el texto a la Tanda 1 mientras trabaja.

## Texto del issue del paso 1 (para crearlo cuando la Tanda 1 entre a `dev`)

```
Tanda: Radar B · diseño v0 de la consola IF-01
Requisitos: RF-15, RF-16, RF-17
Orden sugerido: base del panel (tokens, barra lateral, barra superior, componentes comunes) → Corridas y detalle → Combinaciones → Pre-registro y Datos → integración.
Notas: solo cambia lo visual de lo que dejó la Tanda 1 (Spec §8.4 paso 5). Referencia visual: docs/_sync_v0/radar-panel/ (README con la auditoría y las diferencias). No cambies datos, RPC ni pruebas de comportamiento; las pantallas siguen siendo de solo lectura. Versiones exactas, sin @vercel/analytics ni el paquete «cn».
```
