# Eventos macro · formato del CSV trimestral

Spec §7.6 · §6.3 `eventos_macro` · §4.2 Flujo A · §4.6 RF-31 P1 · RN-34. El workflow `RD-semana` lee esta lista cada
domingo y la carga en `eventos_macro`; con ella `detectar` aplica el veto macro de RN-34.

## Quién lo carga y cuándo

- Las fechas reales las carga Sergio **cada trimestre**: un archivo nuevo por trimestre, con los eventos de esos tres meses.
- Nombre del archivo: `eventos-macro-AAAA-QN.csv` (por ejemplo, `eventos-macro-2027-Q1.csv` para enero a marzo de 2027),
  en esta carpeta `n8n/datos/`.
- `RD-semana` lo baja de la dirección que guarda la variable `EVENTOS_MACRO_CSV_URL` de n8n (su valor no va en el repo:
  vive en las variables de la instancia, ver `infra/n8n/README.md`). Al cambiar de trimestre, esa variable apunta al
  archivo nuevo.
- Esta carpeta trae solo este README: el repo no guarda fechas reales.

## Formato

- Texto UTF-8, separado por comas, con una cabecera exacta en la primera línea:
  `fecha_utc,pais,evento,impacto,fuente`
- `fecha_utc`: la hora del evento en ISO 8601 **en UTC, terminada en `Z`** (por ejemplo, `2027-01-28T19:00:00Z`).
  No uses la hora de Chile ni la de Nueva York: conviértela a UTC.
- `pais`: código corto del país o la zona (`US`, `EU`).
- `evento`: el nombre del evento, empezando por su sigla (`FOMC …`, `CPI …`, `NFP …`, `BCE …`).
- `impacto`: `alto` **solo** para FOMC, CPI y NFP, que son los únicos que vetan una señal (RN-34). El BCE va con
  `medio`: se anota y no veta (Spec §7.6). Cualquier otro evento que quieras dejar anotado, también con `medio` o `bajo`.
- `fuente`: de dónde sacaste la fecha (por ejemplo, `Fed`, `BLS`, `BCE`).
- Un campo con coma va entre comillas dobles (`"…"`); una comilla dentro de él se escribe `""`.
- Una línea mal formada no frena la carga: `RD-semana` la descarta y la cuenta.

## Ejemplo

Fechas inventadas de 2099, solo para mostrar el formato (una prueba lo lee con el mismo lector de `RD-semana`):

```csv
fecha_utc,pais,evento,impacto,fuente
2099-01-02T13:30:00Z,US,NFP empleo no agrícola (ejemplo),alto,BLS
2099-01-03T13:15:00Z,EU,BCE decisión de tasas (ejemplo),medio,BCE
2099-01-05T13:30:00Z,US,CPI inflación (ejemplo),alto,BLS
2099-01-07T19:00:00Z,US,FOMC decisión de tasas (ejemplo),alto,Fed
```
