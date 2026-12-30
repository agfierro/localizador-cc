# Localizador de CC, V20.1

## Ponerla en marcha

1. Sube todo el contenido de esta carpeta, con sus subcarpetas, a un servidor **con https y acceso restringido**. No la pongas en un repositorio ni en una web pública: lleva planos del aeropuerto.
2. Ábrela en el móvil una vez con conexión. Cuando ponga «Todo guardado en el móvil», ya funciona sin cobertura.

Sin https se puede usar, pero no se instala ni funciona sin cobertura. En un PC también se puede abrir `index.html` con doble clic desde una carpeta.

Si se publica en la misma dirección que la V19, los móviles que ya la tienen se actualizan solos y conservan los puntos que añadió cada uno. Si se publica en otra dirección, hay que instalarla de nuevo, y los puntos añadidos a mano en la V19 no pasan.

## Cambiar datos

Todo está en `datos.js`. Cada punto es una línea con el nombre y las coordenadas en porcentaje del plano:

    ['CCC54', 69.02, 83.19],

- **Punto nuevo:** añádelo desde la app y usa «Compartir mis puntos». Te da la línea lista para pegar en su plano.
- **Plano nuevo:** pon la imagen en `planos/`, una miniatura de 288 x 192 en `miniaturas/` con el nombre del id (`id.webp`) y copia en `datos.js` el bloque de otro plano como modelo.
- **Versión:** cambia `version` al principio de `datos.js`.

Los móviles detectan los cambios solos y avisan con «Hay una versión nueva». Si `datos.js` queda con un error, no lo cogen y siguen con lo que tenían. Solo hay que tocar `service-worker.js` si añades archivos de código nuevos: van en la lista `ARCHIVOS`.

## Puntos corregidos respecto a la V19

| Qué | Cuáles |
|---|---|
| Teléfonos SOS que faltaban | TF1, TF2 |
| Teléfonos SOS con el nombre mal | T-5 era TF3, T-6 era TF6 |
| APs que señalaban al de al lado | 149, 201, 225, 277, 280, 282, 287, 289, 292, 368 |
| APs que caían entre varios | 143, 144, 147, 148, 160 a 162, 174 a 178, 285, 286, 363, 364, 477, 478, 485 a 488 |
| APs que faltaban | 86 a 99, 142, 145, 146, 163, 482 |
| Radioayudas | LLZ31 (salía junto al NDB de Santa Rosalía), LLZ13 |
| CCC centrados en su símbolo | CCC22, CCC23, CCC65, CCC66, CCC86 a CCC90 y ajustes menores en el resto |
| Nombres de plano rotos | Actividades Aeronáuticas, Aviación General, Pabellón de Autoridades |

Los 600 APs están centrados en su círculo del plano.

## Pendiente de comprobar en sitio

- **AP-152** sale en T3-C9 y en T2-PIN. **AP-654** y **AP-655** salen en T3-C16_EXT-TIERRA y en T2-P00_EXT. La app enseña los dos y avisa.
- **CCC82, CCC83 y CCC84** (Cubierta Dique D) no tienen el sitio exacto: el plano original solo llevaba el número pegado encima. En la app salen como un recuadro de unos 40 m. Cuando se sepa, cambia x e y en `datos.js` y quita `zona`.
- **T3-C09_EXT-TIERRA** tiene 29 APs dibujados sin número. En la app salen con una interrogación: se tocan y se les pone.
- El plano de teléfonos SOS es de agosto de 2012, versión 0.1, sin firmas de revisión.
- No hay ningún CCC dentro de las terminales: no venían en los planos de la V19.

## Componentes

Leaflet 1.9.4 (mapa) y la tipografía B612, los dos incluidos en la carpeta. La foto de Cubierta Dique D es la ortofoto oficial del PNOA de junio de 2025 (Instituto Geográfico Nacional), con licencia CC-BY 4.0: hay que dejar a la vista el texto que la cita. Las licencias están en `lib/LICENCIAS.txt`. La app no pide nada a ninguna web externa.
