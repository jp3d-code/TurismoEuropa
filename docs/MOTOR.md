# Simulación de viajes multidestino

El cálculo de `src/engine/trip.ts` trabaja en minutos y euros para todo el grupo. Las fichas del catálogo aportan datos cuando se conocen. Las conexiones, las distancias de red, los índices y las partidas diarias son **estimaciones de demostración**. Hace falta contrastar las franjas de apertura, el calendario, las reservas y los horarios de cada operador antes del viaje. No se incluyen vuelos intercontinentales.

## Cómo se obtiene una ruta

1. `graph.ts` construye un multigrafo dirigido con una ciudad por nodo. Para cada modo habilitado genera enlaces sintéticos con distancia de gran círculo multiplicada por un factor de recorrido, rapidez media, tiempo fijo, precio base y precio por kilómetro. El modelo limita algunas conexiones por mar y por distancia. Los trazos son esquemáticos y un enlace puede representar un corredor con paradas. Los ferris de Londres a Dublín y Berlín a Copenhague incluyen la aproximación terrestre. La red simplifica la geografía, las escalas, las terminales y las frecuencias. Una conexión calculada no garantiza que exista un servicio comercial.
2. El tiempo puerta a puerta de un enlace suma acceso, espera, trayecto y salida. En cada transbordo se contabilizan las terminales de ambos enlaces. El coste individual incluye una provisión para llegar a ellas. Dijkstra resuelve los caminos de menor peso por origen con pesos no negativos y complejidad O(V² + E). La caché conserva un máximo de 240 árboles según el origen, los modos y los pesos.
3. Para editar se mantiene el orden recibido. La optimización también ensaya vecino más cercano, 2-opt desde ese orden y 2-opt desde el original. Cada inversión conserva los extremos. Se ensayan la ruta completa, la retirada de cada destino opcional interior y el conjunto obligatorio, sin explorar todas las combinaciones. La selección de una opción omitida deja fuera sus visitas y lo indica en un aviso.
4. Se reserva un día por parada y se asignan primero los días necesarios para las visitas. El traslado al destino ocupa el comienzo de su primer día. La jornada comienza a las 08:00, reserva 150 minutos para comidas y termina a más tardar a medianoche. El cálculo incorpora el descanso elegido, las aperturas numéricas disponibles y el ritmo diario de 6, 8 o 10 horas. Los días sobrantes se reparten en proporción a la estancia recomendada. El primer y el último día cuentan en el total. El alojamiento se carga por las noches previas al último día. Un traslado que no cabe en una jornada activa se vuelve a buscar priorizando el tiempo. Si sigue excediendo el límite se descarta, incluso en ferris nocturnos, ya que el modelo no equipara el trayecto al descanso. La ficha pendiente de horario o reserva requiere revisión.
5. Si se supera el presupuesto se intenta también el camino de mínimo precio compatible con la duración de cada traslado. Se excluyen resultados sin conexión, con una tarifa necesaria indeterminada, con visitas que no caben, con insuficientes días o por encima del presupuesto. Las alternativas deduplican la secuencia de destinos y modos. Pueden resultar menos de cuatro. La viabilidad corresponde a los supuestos de la simulación. El calendario y las ediciones manuales se comprueban por separado en `schedule.ts`.

## Criterio de decisión

Se minimiza **Z = αC + βT + γF + δR − λS** entre los candidatos viables. Cada variable está entre 0 y 1. El orden que gana puede ser un mínimo local. No hay garantía de optimalidad global ni de encontrar todas las rutas factibles.

| Perfil | α | β | γ | δ | λ |
| --- | ---: | ---: | ---: | ---: | ---: |
| Económica | 0,79 | 0,06 | 0,04 | 0,03 | 0,08 |
| Equilibrada | 0,29 | 0,23 | 0,15 | 0,10 | 0,23 |
| Rápida | 0,03 | 0,78 | 0,03 | 0,02 | 0,14 |
| Cómoda | 0,08 | 0,10 | 0,51 | 0,13 | 0,18 |

Los controles de economía, rapidez y comodidad multiplican α, β y γ por su valor dividido entre 50. Si el transporte lo cubre un tercero, α se anula al buscar conexiones. La media de los controles de destinos y turismo dividida entre 50 multiplica λ. Después se divide cada peso por la suma para que el total sea 1.

- **C** es el gasto dividido entre el presupuesto del grupo, con un denominador mínimo de un euro.
- **T** es el tiempo de transporte sobre las horas despiertas sin comidas.
- **F** suma horas en terminales, horas a bordo ponderadas por 1,4 menos la comodidad del modo, y media hora por transbordo. Se divide entre cinco horas por día y se añade 0,055 por cada hora de descanso inferior a ocho. La comodidad por modo es 0,94 en tren, 0,80 en ferry, 0,64 en avión y 0,47 en autobús. La comodidad mostrada pondera por tiempo y descuenta tres puntos por transbordo.
- **R** suma por enlace la espera en unidades de 120 minutos, el trayecto completo en unidades de 24 horas y un factor de 0,35 en autobús o 0,10 en los demás modos. Se divide entre dos veces los días y se añaden 0,05 por transbordo y 0,35 por la fracción de días recomendados sin cubrir. Es un índice comparativo, sin significado probabilístico.
- **S** es una media ponderada de la fracción de destinos conservados y del aprovechamiento turístico. Este último promedia la proporción de días recomendados cubiertos y la proporción de horas de turismo disponibles frente al máximo del ritmo elegido. Si ambos pesos valen cero, la satisfacción no afecta a Z.

En la búsqueda de enlaces se necesita una función aditiva. Se usa el precio por persona dividido entre 80 €, la duración dividida entre 360 minutos, el esfuerzo dividido entre cuatro horas y la exposición relativa sin normalizar por días. No se premia el paso por una estación como visita turística. Al final se vuelve a evaluar Z con el itinerario completo, incluyendo los gastos locales y la satisfacción.

## Presupuesto y precisión

El importe diario base del catálogo se multiplica por 0,46 para un hostal, 0,88 para un hotel o 0,44 más 0,48 dividido por los viajeros para un apartamento. La alimentación usa 0,22, 0,34 o 0,56 según la preferencia. El transporte urbano usa 0,08. Los factores son parámetros de demostración. La ciudad de alojamiento propio no genera una noche de pago. Las tarifas generales de los lugares prevalecen sobre las estimaciones. La gratuidad condicionada y los descuentos sin acreditación nunca se aplican automáticamente. Una entrada sin precio ni estimación se indica como pendiente y el importe se marca como parcial.

Los importes por persona se multiplican por viajeros. Compras y extras ya se introducen para el grupo. Se eliminan los conceptos cubiertos por terceros antes de calcular el fondo de emergencia sobre el subtotal. El redondeo es por partida a céntimos de euro. Los ahorros comparan un cambio a la vez e incluyen el ajuste del fondo. El cambio de divisa se efectúa al presentar y exportar los importes.

## Calendario y exportación

`schedule.ts` mantiene los trayectos de ida y vuelta y las clases como bloques fijos en el modo de intercambio. Al editar en modo turístico, una nueva actividad puede ocupar parte del tiempo libre. Si coincide con otra reserva, la agenda marca los dos bloques. La detección compara intervalos en minutos absolutos y admite actividades que terminan exactamente cuando empiezan las siguientes. Las noches corresponden a la ciudad real de estancia. La última fecha acaba tras la cena. El fondo de emergencia se recalcula sobre los gastos actualizados.

El PDF usa la agenda resultante, omite las clases y conserva los títulos de actividades personalizados. Los precios desconocidos se distinguen de la entrada gratuita. El CSV solo contiene categorías e importes, con separador de punto y coma y decimales con coma. Ambas exportaciones se generan en el dispositivo. Comprueba los títulos que has escrito antes de compartir el PDF.

Ejecuta `node --import tsx --test tests/trip.test.ts tests/schedule.test.ts` para comprobar estas reglas. El ejemplo de 15 días y dos personas que inicia en Madrid y termina en Roma conserva la ruta indicada y genera cuatro combinaciones diferentes de transporte con los parámetros iniciales.
