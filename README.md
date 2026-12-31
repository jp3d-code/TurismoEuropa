# TurismoEuropa

[Abrir TurismoEuropa](https://jp3d-code.github.io/TurismoEuropa/). La guía ayuda a estudiantes y profesionales de Latinoamérica a planificar visitas entre clases, reuniones y competencias en Europa. Funciona sin cuenta, ubicación obligatoria, claves privadas ni APIs de pago. El catálogo local incluye **127 lugares de 40 ciudades en 21 países**, más una fotografía de portada y 127 fotografías de visitas.

![Portada y primeras recomendaciones de TurismoEuropa](docs/capturas/01-explorar.png)

## Ejecutar en local

Usa Node.js 22.14 o posterior. Se probó con Node.js 24.21 y npm 11 en Windows.

```sh
git clone https://github.com/jp3d-code/TurismoEuropa.git
cd TurismoEuropa
npm ci
npm run dev
```

Abre [localhost:3000](http://localhost:3000). Para elegir otro puerto ejecuta `npm run dev -- --hostname 127.0.0.1 --port 3276`. El archivo `.env.example` solo documenta que no hay variables necesarias. El catálogo, imágenes, fuentes y mapa de países se distribuyen con el proyecto. El callejero de OpenStreetMap, las fuentes oficiales y las indicaciones externas de Google Maps requieren Internet.

## Primeros recorridos

Abre **Ejemplos y tutorial** con el signo de interrogación de la cabecera o desplázate al final de Explorar. Los parámetros son editables y todos los costos y tiempos de recorrido son **estimaciones de demostración**.

1. **Todavía no conozco Europa**. Elige un interés, abre dos fichas y pulsa Guardar en cada una. Desde Guardados, crea un plan con ambas. La primera y última ciudad establecen los extremos al optimizar. Puedes cambiar el orden con los controles del resumen.
2. **Tengo una tarde libre en Madrid**. Sal de Atocha a las 15:00. El límite de las 18:00 con 15 minutos reservados permite regresar hasta las 17:45. El paseo a El Retiro ocupa 20 minutos de ida, 75 de visita y 20 de vuelta. El regreso estimado es a las 16:55, con 50 minutos adicionales antes del margen. Campo del Moro permite volver a las 17:19. Ambas visitas a pie tienen entrada libre. Abre Editar límites para cambiar la ciudad, señalar otro punto en el mapa o reservar tiempo para una clase o reunión. Si eliges Fin de semana revisa también el importe disponible.
3. **Tengo días extra después de mi viaje**. Desde Lima, 15 días para dos viajeros y 4.000 € en total, sin vuelos intercontinentales. Madrid → Barcelona → París → Ámsterdam → Venecia → Roma. La ruta equilibrada da 2.757,80 € antes de añadir visitas de pago. Abre **Ver 3 rutas** y selecciona una alternativa para ver el itinerario.

El selector de modalidad mantiene los favoritos. Explorar y Mapa comparten la búsqueda y los filtros. Al pulsar Añadir a mi plan, la comparación permite conservar o modificar la ruta. La agenda presenta el detalle por día, permite editar actividades y avisa de los solapamientos. En una salida corta, los trayectos calculados, las clases y las reuniones se editan desde sus preferencias. Se pueden añadir actividades y quitar visitas. En Presupuesto puedes cambiar la moneda, los tipos de cambio y las partidas adicionales.

![Salidas desde Atocha con límite horario y de gasto](docs/capturas/05-madrid.png)

## Rutas y entregables del viaje

En **Explorar**, con la modalidad **Viaje de varios días**, elige la ciudad de inicio y la ciudad europea desde donde sale el vuelo a Latinoamérica. En la portada indica las fechas, los días con compromisos en cada ciudad y el número de viajeros (uno por defecto). Si intercambias las ciudades, los días reservados se intercambian con ellas. También puedes elegir la misma ciudad para un circuito. Si aún desconoces las fechas, deja ambas en blanco para buscar por duración.

En **Agregar ciudad** busca por nombre o país. Selecciona una visita o incluye la parada sin atracciones si vas a ver a familiares, por ejemplo. En Roma encontrarás los Museos Vaticanos y la Capilla Sixtina, los Jardines del Vaticano y la Basílica de San Pedro. Las fichas con venta oficial enlazan a la taquilla.

Pulsa **Ver 3 rutas** y usa **Paradas intermedias** para incluir otra ciudad sin cambiar el inicio ni el regreso. Para elegir una visita concreta usa **Lugares imprescindibles**. Al cerrar el selector, volver o recargar la página, el mismo navegador conserva la búsqueda, incluidos los días reservados, las paradas y las visitas elegidas. Si dejas una ciudad sin seleccionar, revisa la que propone cada ruta.

El presupuesto en viajes de varios días es opcional. Puedes indicar el límite del grupo en el comparador, en **Mi itinerario** o en **Presupuesto**. Borra el importe para dejarlo sin límite. Si ya tenías un plan guardado, se respeta su importe. En salidas cortas, un límite de cero sigue indicando una salida gratuita.

Si el presupuesto deja menos de tres opciones, el mapa puede mostrar también recorridos que lo superan. Primero aparecen los que puedes elegir con tu límite. Las vistas previas indican cuánto falta para cada alternativa y respetan las fechas, los compromisos y los lugares imprescindibles. Pulsa **Todas** o el número de una ruta para cambiar la vista. Ver el mapa conserva el presupuesto. Para elegir una opción que lo supera, ajusta el importe o pulsa **Quitar límite**.

Indica los días completos de turismo y traslados, o introduce la fecha de llegada y la del vuelo. El calendario incluye ambas fechas. Resta los compromisos de trabajo, estudios o competencia al principio y al final y reserva el último día para volar. Por ejemplo, del 6 al 15 de abril hay diez días. Si reservas dos días en cada extremo, quedan cinco días de turismo y traslados. En los días de compromisos puedes habilitar visitas locales entre la hora elegida y las 20:00, o seleccionar **Sin salidas**.

Las propuestas deben llevarte a la ciudad de regreso antes del primer compromiso final y, como máximo, la víspera del vuelo. Los tiempos y tarifas son estimaciones. Confirma los horarios, el traslado al aeropuerto y los tiempos de embarque con los operadores. Los vuelos intercontinentales no están incluidos.

Marca tus intereses y añade los lugares imprescindibles. El selector muestra primero tus favoritos. Las rutas deben incluir todos los puntos obligatorios en su agenda. Se prioriza la variedad de intereses cubiertos, después el número de visitas afines y, entre alternativas similares, el costo y el tiempo de traslado. Si dos recorridos entre ciudades tienen el mismo orden de paradas, debe variar el transporte de al menos un tramo. Para llegar a la ciudad del vuelo se da prioridad al avión y luego al tren, sujetos a tus preferencias, las conexiones del modelo, el tiempo y el presupuesto.

En **Mapa → Mi recorrido**, compara hasta tres opciones por color. Al resaltar una ves sus paradas sin modificar tu viaje. Pulsa **Elegir ruta** para actualizar el itinerario, el presupuesto y los entregables. Mientras conserves el plan elegido podrás volver a esta comparación incluso después de recargar. **Lugares** abre el mapa del catálogo. Los trazados son orientativos. Si hay menos de tres propuestas viables, revisa los límites. **Limpiar recorrido** quita las paradas y actividades tras confirmar, y conserva favoritos, fechas, presupuesto y gastos guardados. El simulador permite deshacer el cambio.

En **Comparar traslados**, dentro de **Mapa** o **Mi itinerario**, elige un tramo para ver el medio seleccionado y una segunda opción cuando sea viable. Compara el precio del grupo y la duración con esperas y accesos. **Elegir traslado** actualiza los tiempos y costos del plan. Los datos del modelo son orientativos. Comprueba las conexiones, horarios y tarifas con el operador.

Los enlaces de los operadores permiten consultar el trayecto indicado o buscarlo en la web de la compañía. Las conexiones y las tarifas proceden de estimaciones locales. Comprueba con el operador las escalas y los servicios disponibles para tus fechas.

En **Guardados → Boletos** puedes buscar una taquilla oficial por lugar o ciudad. El navegador guarda las 40 consultas más recientes de lugares distintos hechas desde la web. Puedes quitar una o borrar el historial completo. La guía no recibe información sobre compras y este historial queda fuera de los enlaces compartidos.

Al elegir una ruta, abre **Ajustar entradas por visita** en **Mi itinerario** o edita las cantidades en **Presupuesto**. De forma predeterminada se cuenta una entrada por viajero. Puedes cambiar cada cantidad sin modificar los importes de alojamiento y transporte del grupo. En **Mi itinerario** y **Presupuesto** encontrarás cuatro opciones.

- **Cronograma PDF** con un panorama por ciudad, el detalle de los días de turismo y enlaces a las taquillas disponibles. Los compromisos consecutivos se agrupan y las visitas de las tardes libres se conservan.
- **Diagrama de Gantt** con el periodo en cada ciudad, compromisos y horarios de traslado. Despliega una ciudad para ver las visitas y los días libres. Selecciona un día para consultar el detalle por horas.
- **Presupuesto PDF** con los totales por categoría, el acumulado previsto y el detalle diario de comidas, alojamiento, actividades, entradas y transporte.
- **Curva S** para comparar la previsión acumulada con los gastos que registres. Si el viaje tiene fecha de inicio, la comparación sigue el reloj del dispositivo. También puedes elegir el día y la hora manualmente. Al final, **Detalle de gastos por día** muestra el plan diario y compara la previsión con tus pagos hasta la hora seleccionada. Abre una fila para consultar las partidas y los pagos.

Los gastos reales se guardan solo en este navegador y quedan fuera del enlace compartido. Cada registro corresponde a una modalidad, fecha de inicio y recorrido. Las salidas cortas y los viajes por una sola ciudad se distinguen además por sus visitas.

## Salidas, presupuesto y navegación

- Escribe una ciudad y elige **Una tarde**, **Un día** o **Fin de semana**. Confirma el punto de partida y ajusta presupuesto y fecha. En **Editar límites** puedes cambiar las horas, el margen de regreso y los compromisos.
- En **Mi itinerario**, abre **Ideas para tu presupuesto** y selecciona un destino. Cada visita se evalúa por separado con el plan actual. El tope de hospedaje es para todo el grupo y reparte el saldo entre las noches previstas. La búsqueda externa en Booking.com incluye destino, número de viajeros y, si corresponde, fechas. Las tarifas y la disponibilidad se comprueban allí.
- Las fichas muestran precios en la moneda del destino. Las conversiones desde euros usan una tabla fija de referencia del [BCE](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.es.html) del 24 de diciembre de 2026. El itinerario conserva la moneda elegida para el presupuesto. Las estimaciones no son cotizaciones en tiempo real.
- **Atrás** y **Adelante** del navegador recorren pantallas y fichas. **Volver** regresa a la vista anterior desde el simulador. **Deshacer** y **Rehacer** actúan sobre las modificaciones del plan.

## Arquitectura

| Ubicación            | Responsabilidad                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `app/`               | Next.js App Router, composición, errores, carga y estilos adaptables. Inter y Manrope locales, Tailwind CSS y variables de tema. |
| `src/components/`    | React, Lucide, Motion y diálogos accesibles de Radix UI. Leaflet se carga en cliente. Recharts representa costos y perfiles.     |
| `src/models/plan.ts` | Modelo TypeScript, esquemas Zod, ejemplos, formatos, fechas y serialización pública.                                             |
| `src/state/store.ts` | Estado Zustand, persistencia en localStorage, historial, favoritos, versiones, deshacer y rehacer.                               |
| `src/data/`          | Ciudades, lugares y evidencias oficiales con fecha y calendario cuando existe.                                                   |
| `src/engine/`        | Grafo, rutas, presupuesto, agenda y restricciones de las salidas. Funciones independientes del navegador.                        |
| `src/services/`      | Búsqueda combinada, recomendaciones y exportación local con jsPDF y CSV.                                                         |
| `tests/`             | Pruebas de dominio, catálogo y aceptación en Chrome mediante Playwright.                                                         |

El [motor de planificación](docs/MOTOR.md) utiliza Dijkstra en un multigrafo dirigido y ensaya órdenes con vecino más cercano y 2-opt. Compara costo, tiempo, fatiga, riesgo y satisfacción normalizados. Los pesos de los cuatro perfiles y su ajuste están documentados. Se filtran los candidatos inviables y los repetidos. Las heurísticas no garantizan un mínimo global. Las líneas son esquemáticas. Una conexión puede representar un corredor con paradas.

Consulta la [guía de salidas, pruebas y límites](docs/VALIDACION.md), el [inventario de datos y fuentes](docs/CATALOGO.md) y los [créditos de las imágenes](docs/FOTOS.md). El código no tiene una licencia pública asignada. Los recursos de terceros conservan sus propias condiciones.

## Verificar y compilar

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Las pruebas de navegador usan Chrome instalado y arrancan o reutilizan el servidor en 127.0.0.1:3276. Si prefieres Chromium, ejecuta `npx playwright install chromium` y define `PW_CHANNEL=chromium` en tu terminal. Las capturas de referencia se regeneran en `docs/capturas/`. Para comprobar localmente la compilación optimizada usa `npm start` tras el build. Evita ocupar el mismo puerto que otro servidor local.

## Datos y privacidad

El navegador conserva hasta 20 versiones y 40 lugares recientes. El historial de deshacer se acota a 40 cambios por sesión. Para borrar el guardado completo, limpia los datos de este sitio en tu navegador. La guía no solicita universidad, expediente, domicilio ni documentos. Puedes marcar una estación o un punto público. La geolocalización solo se solicita al elegirla. La descarga del PDF puede incluir los títulos de actividades que escribas.

El enlace de configuración usa un fragmento codificado, legible por quien lo reciba, sin fechas, coordenadas precisas, bloques de clase, ciudad de origen, actividades personalizadas, gasto mensual consumido, historial ni favoritos. Sí incluye la base pública por ciudad, presupuesto, ventana libre y preferencias. La importación valida tipos, límites e identificadores y requiere cargar la configuración. Usa la versión de GitHub Pages si quieres que el enlace funcione en otro dispositivo.

## Publicación en GitHub Pages

La versión pública se sirve desde la raíz de la rama `gh-pages`. En PowerShell, compila para la ruta `/TurismoEuropa/` con estos comandos.

```powershell
$env:GITHUB_PAGES = "true"
npm run build
Remove-Item Env:GITHUB_PAGES
New-Item -ItemType File -Path out/.nojekyll -Force
```

Prueba la carpeta `out` bajo el prefijo `/TurismoEuropa/`. Para publicar, actualiza solo los archivos generados de la rama `gh-pages`, incluida la marca `.nojekyll`. Verifica que la página, los créditos y las fotografías carguen desde esa ruta. El guardado de localhost es independiente del guardado en la web pública.

## Segunda versión

- Completar y volver a validar tarifas, festivos, condiciones de residencia, accesibilidad y reservas por franja, con historial de cambios.
- Consumir datos de operadores y GTFS para rutas urbanas, tiempos reales de conexión, husos horarios y precios por fecha.
- Añadir sincronización opcional con Supabase y permisos por itinerario, manteniendo la experiencia local sin cuenta.
- Ofrecer simulación de retrasos y comparación de planes por huella de carbono. Cualquier explicación asistida por IA deberá usar los resultados del motor y enlazar la evidencia.
