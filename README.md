# TurismoEuropa

Guía web en español para responder «¿Qué puedo conocer en Europa con el tiempo y el dinero que tengo?». Funciona sin cuenta, ubicación obligatoria, claves privadas ni APIs de pago. El catálogo local incluye **124 lugares de 40 ciudades en 21 países**, más una fotografía de portada y 124 fotografías de visitas.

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
2. **Tengo una tarde libre en Madrid**. Sal de Atocha a las 15:00. El límite de las 18:00 con 15 minutos reservados permite regresar hasta las 17:45. El paseo a El Retiro ocupa 20 minutos de ida, 75 de visita y 20 de vuelta. El regreso estimado es a las 16:55, con 50 minutos adicionales antes del margen. Campo del Moro permite volver a las 17:19. Ambas visitas a pie tienen entrada libre. Abre Editar límites para cambiar la ciudad, señalar otro punto en el mapa o bloquear una clase. Si eliges Fin de semana revisa también el importe disponible.
3. **Vacaciones por Europa**. Desde Lima, 15 días para dos viajeros y 4.000 € en total, sin vuelos intercontinentales. Madrid → Barcelona → París → Ámsterdam → Venecia → Roma. La ruta equilibrada da 2.757,80 € antes de añadir visitas de pago. Abre Comparar y selecciona una alternativa para cargarla en el simulador.

El selector de modalidad mantiene los favoritos. Explorar y Mapa comparten la búsqueda y los filtros. Al pulsar Añadir a mi plan, la comparación permite conservar o modificar la ruta. La agenda presenta el detalle por día, permite editar actividades y avisa de los solapamientos. En una salida corta, los trayectos calculados y las clases se editan desde sus preferencias. Se pueden añadir actividades y quitar visitas. En Presupuesto puedes cambiar la moneda, los tipos de cambio y las partidas adicionales.

![Salidas desde Atocha con límite horario y de gasto](docs/capturas/05-madrid.png)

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

El enlace de configuración usa un fragmento codificado, legible por quien lo reciba, sin fechas, coordenadas precisas, bloques de clase, ciudad de origen, actividades personalizadas, gasto mensual consumido, historial ni favoritos. Sí incluye la base pública por ciudad, presupuesto, ventana libre y preferencias. La importación valida tipos, límites e identificadores y requiere cargar la configuración. Para compartir fuera del equipo se necesitará una URL de una instalación accesible al destinatario.

## Despliegue futuro en Vercel

El proyecto se entrega sin despliegue. Cuando la organización decida publicarlo, sigue la [guía oficial de Next.js en Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs).

1. Autoriza a Vercel el acceso al repositorio privado `jp3d-code/TurismoEuropa` en el equipo elegido. Revisa visibilidad y acceso de las vistas previas antes de importar.
2. Importa la raíz con el ajuste de Next.js, Node.js 24, instalación `npm ci`, compilación `npm run build` y salida predeterminada. No requiere variables de entorno. La rama principal es `main`.
3. Antes de habilitar la publicación, prueba una vista previa protegida. Revisa fichas, recarga local, enlaces compartidos, atribución, calendario y exportaciones. El guardado de localhost no se transfiere automáticamente entre dominios.
4. Dimensiona la cartografía para el tráfico previsto. Respeta la [política del servicio de teselas de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) y selecciona un proveedor o infraestructura propia si hace falta. No precargues el callejero en masa.

## Segunda versión

- Completar y volver a validar tarifas, festivos, condiciones de residencia, accesibilidad y reservas por franja, con historial de cambios.
- Consumir datos de operadores y GTFS para rutas urbanas, tiempos reales de conexión, husos horarios y precios por fecha.
- Añadir sincronización opcional con Supabase y permisos por itinerario, manteniendo la experiencia local sin cuenta.
- Ofrecer simulación de retrasos y comparación de planes por huella de carbono. Cualquier explicación asistida por IA deberá usar los resultados del motor y enlazar la evidencia.
