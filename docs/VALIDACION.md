# Pruebas, supuestos y capturas

Se comprobó la aplicación local el 24 de diciembre de 2026. Los ejemplos de presupuesto y movimiento son **estimaciones de demostración**. Las tarifas de entrada y aperturas oficiales tienen su propia fecha y URL en cada ficha documentada.

## Cómo leer una salida de estudiante

La ciudad base tiene una estación de referencia y un centro. Se puede elegir un punto en el mapa a menos de 50 km de una ciudad del catálogo. Se usa la ciudad más próxima. La aplicación no necesita conocer dónde vive el estudiante. El importe mensual disponible descuenta lo ya gastado, indicado manualmente.

La salida empieza en la hora elegida y regresa al mismo punto. Para cada visita se calculan desplazamientos, esperas, duración de visita, comidas declaradas y regreso. La ventana termina a la hora máxima menos el margen elegido. Se descarta cualquier intervalo que invada una clase, incluido el margen. Si hay una apertura más tarde se espera. Se rechaza una visita que termine después del cierre conocido. La compatibilidad se refiere al cálculo con los datos disponibles. Una reserva, un horario, un transporte pendiente o una tarifa estimada se distinguen de las opciones con acceso y horarios comprobados. El usuario puede guardar un borrador. La aplicación no vende ni reserva entradas.

En la simulación local se multiplica la distancia geodésica por 1,23. A pie se usan 13 minutos por kilómetro y se redondea hacia arriba. El transporte urbano se modela con 9 minutos fijos, 3,5 minutos por kilómetro y 1,80 € por trayecto y persona. Para menos de 700 m se considera caminar. Las comidas duran 45 minutos y suponen 6, 10 o 16 € según la preferencia. En fines de semana la pernocta usa la categoría de alojamiento. Si hay alojamiento propio en la base no se vuelve a cobrar. Se retiran los gastos marcados como cubiertos. Los desplazamientos de ciudad a ciudad usan el [modelo de conexiones](MOTOR.md).

Todas estas cifras son parámetros de prueba. Una distancia en línea recta ajustada no identifica un camino transitable ni transbordos reales. Los calendarios tienen cobertura parcial y usan hora local sin compensación automática de zona horaria. Las vacaciones reservan tiempo libre para ideas aún no seleccionadas. Su entrada se presupuesta al añadir la visita. Los descuentos no se aplican automáticamente. El costo total puede cambiar al incorporar actividades o confirmar una tarifa. Las clases se conservan al recalcular y se omiten de la exportación pública.

## Resultados de la ejecución

| Comando             | Resultado                                                |
| ------------------- | -------------------------------------------------------- |
| `npm test`          | 36 de 36 pruebas superadas                               |
| `npm run test:e2e`  | 7 de 7 recorridos en Chrome superados                    |
| `npm run typecheck` | Sin errores de TypeScript                                |
| `npm run lint`      | Sin errores ni avisos de ESLint                          |
| `npm run build`     | Compilación optimizada y generación de páginas correctas |

## Cobertura de pruebas

- Los controles del [catálogo](CATALOGO.md) verifican identidad, ciudad, distancias de referencia, duplicados, evidencias, variedad y calendario. El manifiesto contiene la portada y una imagen por lugar.
- Las pruebas de dominio comprueban Dijkstra, modos permitidos, pesos, extremos, paradas opcionales, costo de grupo, presupuesto, márgenes, franjas de apertura, descansos, clases, ediciones y exportaciones.
- Playwright recorre la interfaz en Chrome con tamaños de móvil, tablet y escritorio. Comprueba búsqueda y mapa, selección de punto, uso sin registro, guardado, recarga, versiones, enlace, cambio de modalidad, tutorial, tema oscuro, agenda, filtros, fin del viaje, modificaciones del orden, comparación, gráficos y descargas.
- Se revisó el PDF con renderizado de páginas. La salida de Madrid cabe en una página. El ejemplo de vacaciones ocupa ocho páginas. Los CSV usan UTF-8 con BOM, separador de punto y coma y coma decimal.
- Las pruebas usan ventanas de navegador redimensionadas. No cubren dispositivos físicos, Safari, Firefox, lectores de pantalla reales ni operaciones de compra.

## Recorrido visual

| Exploración                                      | Salida entre clases                                        | Planificación                                           |
| ------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------- |
| [Primera pantalla](capturas/01-explorar.png)     | [Opciones en Madrid](capturas/05-madrid.png)               | [Simulador de seis ciudades](capturas/08-simulador.png) |
| [Mapa de Europa](capturas/02-mapa.png)           | [Ficha y trayectos](capturas/06-retiro.png)                | [Cuatro alternativas](capturas/09-comparador.png)       |
| [Inicio móvil](capturas/03-movil.png)            | [Itinerario de ida y vuelta](capturas/07-entre-clases.png) | [Presupuesto](capturas/10-presupuesto.png)              |
| [Favorito en móvil](capturas/04-ficha-movil.png) | [Guardados en tablet](capturas/11-guardados-tablet.png)    | [Lógica de cálculo](MOTOR.md)                           |

Las fotografías de las capturas conservan los [créditos y licencias del catálogo](FOTOS.md). El mapa general usa [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) a través de world-atlas. El callejero procede de © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright). Si el servicio de teselas no responde, la aplicación mantiene los límites geográficos locales y los marcadores. El detalle de calles necesita red.
