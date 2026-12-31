import type { Place } from "./catalog";

type Evidence = Pick<
  Place,
  "price" | "hours" | "opening" | "booking" | "discount" | "freeHours"
> & {
  source: string;
  checked: string;
};

const madrid = "https://www.madridcitytourism.com/puntos-de-interes/";
const checked = "2026-12-24";
const ticketReview = "2026-12-29";
const officeReview = "2026-12-31";
// Domingos de apertura anunciados, incluidas las excepciones de marzo y diciembre.
// https://www.museivaticani.va/content/dam/museivaticani/pdf/utilities/calendario_musei.pdf
const vaticanSundays = new Set([
  "2026-12-27",
  "2027-01-31",
  "2027-02-28",
  "2027-03-21",
  "2027-04-25",
  "2027-05-30",
  "2027-06-27",
  "2027-07-25",
  "2027-08-29",
  "2027-09-26",
  "2027-10-31",
  "2027-11-28",
  "2027-12-19",
]);

// Las horas de cálculo se limitan al tramo común en días ordinarios.
// Omitir opening cuando el calendario requiera determinar la fecha o comprar un turno.
export const verified: Record<string, Evidence | undefined> = {
  retiro: {
    source: madrid + "parque-del-retiro",
    checked,
    price: 0,
    hours:
      "De octubre a marzo de 06:00 a 22:00 y de abril a septiembre de 06:00 a 00:00. Puede cerrar por alertas meteorológicas.",
    opening: [360, 1320],
    booking: "Entrada libre al parque.",
  },
  "campo-del-moro": {
    source: madrid + "campo-del-moro",
    checked,
    price: 0,
    hours:
      "Por la cuesta de San Vicente, de 10:00 a 18:00 de octubre a marzo y de 10:00 a 20:00 el resto del año. Puede cerrar por actos oficiales o mal tiempo.",
    opening: [600, 1080],
    booking: "Acceso libre a los jardines.",
  },
  sabatini: {
    source: madrid + "jardines-de-sabatini",
    checked,
    price: 0,
    hours: "Abre todos los días. Horas exactas por confirmar.",
    booking: "Acceso libre.",
  },
  "plaza-mayor": { source: madrid + "plaza-mayor-madrid", checked },
  prado: {
    source: madrid + "museo-del-prado",
    checked: ticketReview,
    price: 15,
    hours:
      "Lunes a sábado de 10:00 a 20:00, domingos y festivos hasta las 19:00. El 6 de enero y el 24 y 31 de diciembre cierra a las 14:00. Cierra el 1 de enero, 1 de mayo y 25 de diciembre.",
    discount:
      "Tarifa reducida de 7,50 € para titulares de carné joven. Consulta el documento admitido en taquilla.",
    freeHours:
      "Colección gratuita las dos últimas horas del horario ordinario, desde las 18:00 de lunes a sábado o las 17:00 en domingos y festivos.",
  },
  eiffel: {
    source:
      "https://www.toureiffel.paris/es/preguntas/una-vez-en-el-sitio/se-puede-acceder-la-explanada-de-la-torre-eiffel-sin-pagar",
    checked: ticketReview,
    price: 0,
    booking: "La explanada y los jardines se visitan sin entrada.",
  },
  coliseo: {
    source: "https://colosseo.it/biglietti/colosseo-foro-romano-palatino/",
    checked: ticketReview,
    price: 18,
    booking: "Reserva obligatoria con hora de entrada al Coliseo.",
    discount:
      "2 € para ciudadanos de la Unión Europea desde los 18 años hasta cumplir 25. Comprueba la acreditación en la web oficial.",
  },
  "sagrada-familia": {
    source: "https://sagradafamilia.org/es/entrada-sagrada-familia",
    checked: ticketReview,
    price: 26,
    booking: "Respeta la franja de entrada indicada en el billete.",
    discount:
      "24 € para estudiantes o menores de 30 años con acreditación al entrar. Ahorro potencial de 2 €.",
  },
  "amsterdam-canales": {
    source:
      "https://www.iamsterdam.com/en/see-and-do/attractions-and-sights/amsterdams-architectural-style",
    checked,
  },
  "venecia-canal": {
    source:
      "https://www.veneziaunica.it/it/cosa-fare-a-venezia/monumenti-e-teatri/ponte-di-rialto",
    checked,
  },
  boqueria: {
    source: "https://www.boqueria.barcelona/contacto",
    checked,
    hours: "De lunes a sábado de 08:00 a 20:30.",
  },
  "camp-nou": {
    source:
      "https://www.fcbarcelona.es/es/entradas/camp-nou-experience/3044593/entrada-basica",
    checked: ticketReview,
    booking:
      "La entrada de museo de 11 a 64 años parte de 28 €. Comprueba el importe para tu fecha antes de comprar.",
  },
  "museo-ciencias": {
    source: "https://cac.es/tarifas/",
    checked,
    hours:
      "Consulta la fecha en el calendario oficial. Horario y tarifa por confirmar.",
  },
  oceanario: {
    source: "https://oceanario.pt/planear-visita/",
    checked,
    price: 37,
    hours: "De 09:00 a 20:00. Último acceso a las 19:00.",
    booking:
      "Según la hora de entrada de 13 a 64 años. El cálculo prevé 37 € a las 09:00 o 09:30. De 10:00 a 11:30 cuesta 33 €, de 12:00 a 15:30 cuesta 29 € y desde las 16:00 cuesta 27 €. Confirma tu turno.",
  },
  louvre: {
    source: "https://www.louvre.fr/es/visita/horario-y-tarifas",
    checked: ticketReview,
    price: 32,
    hours:
      "De 09:00 a 18:00, miércoles y viernes hasta las 21:00. Cierra los martes, el 1 de enero, el 1 de mayo y el 25 de diciembre. El 24 y el 31 de diciembre de 2026 cierra a las 17:00. Última admisión una hora antes del cierre.",
    booking:
      "Reserva recomendada incluso con gratuidad. Obligatoria del 19/12/2026 al 04/01/2027, salvo carnés exentos.",
    discount:
      "Gratis para menores de 18 años o menores de 26 residentes en el Espacio Económico Europeo. La tarifa de 22 € para nacionales o residentes del EEE exige acreditación. Para residentes se indica permiso de residencia o visado de más de tres meses.",
    freeHours:
      "Primer viernes del mes desde las 18:00, salvo julio y agosto, y el 14 de julio.",
  },
  "museos-vaticanos": {
    source:
      "https://www.museivaticani.va/content/museivaticani/es/organizza-visita/tariffe-e-biglietti.html",
    checked: ticketReview,
    hours:
      "De lunes a sábado de 08:00 a 20:00. Última entrada a las 18:00. Consulta los cierres y cambios de horario en el calendario oficial.",
    booking:
      "La estimación usa la tarifa de taquilla desde el 1 de enero de 2027 (22 €). Hasta el 31 de diciembre de 2026 son 20 €. La reserva en línea puede tener un recargo. Para visitar también los jardines, elige un billete combinado.",
    discount:
      "Tarifa de estudiante de 10 € en taquilla. Verifica los requisitos de edad y acreditación antes de reservar.",
    freeHours:
      "Domingos de apertura de 09:00 a 14:00, con último acceso a las 12:30. Suele ser el último domingo de mes. En marzo y diciembre de 2027 será el penúltimo.",
  },
  "jardines-vaticanos": {
    source:
      "https://www.museivaticani.va/content/museivaticani/es/patrimonio-naturale-archeologico/giardini.html",
    checked: ticketReview,
    booking:
      "Elige fecha y número de visitantes en la taquilla oficial. Confirma el idioma, el recorrido y si la visita incluye también los museos antes de comprar.",
    hours: "Según el turno de tu visita guiada.",
  },
  "san-pedro": {
    source:
      "https://www.basilicasanpietro.va/es/faq/cuanto-cuesta-la-entrada-a-la-basilica-de-san-pedro",
    checked: ticketReview,
    price: 0,
    booking:
      "Para entrar gratis, haz la fila en la plaza. Si reservas una franja horaria de pago, se incluye la audioguía digital.",
    hours:
      "De 07:00 a 20:00. Último acceso a las 19:15, sujeto al aforo y a las filas de seguridad. Comprueba las celebraciones del día.",
    opening: [420, 1200],
  },
  matisse: {
    source: "https://www.musee-matisse-nice.org/fr/informations-pratiques/",
    checked,
    price: 10,
    hours:
      "Abre a las 10:00 y cierra a las 17:00 de noviembre a marzo y a las 18:00 de abril a octubre. Cerrado los martes, el 1 de enero, Domingo de Pascua, 1 de mayo y 25 de diciembre. Consulta cambios en festivos.",
    discount:
      "Gratuito para menores de 18 años y estudiantes. Confirma si aceptan tu acreditación.",
  },
  "big-ben": {
    source:
      "https://www.visitlondon.com/things-to-do/sightseeing/london-attraction/bridge",
    checked,
    price: 0,
    hours:
      "El cruce a pie por el puente de Westminster abre todos los días. Horas concretas por confirmar.",
  },
  "british-museum": {
    source:
      "https://www.visitlondon.com/things-to-do/place/285709-british-museum",
    checked,
    price: 0,
    hours:
      "Horario ordinario de 10:00 a 17:00. Comprueba festivos y ampliaciones.",
    booking:
      "Reserva gratuita por franja horaria para garantizar el acceso. Cupos limitados al llegar.",
  },
  "science-museum": {
    source: "https://www.sciencemuseum.org.uk/visit",
    checked,
    price: 0,
    hours:
      "De 10:00 a 18:00. Última entrada a las 17:15. Cierra del 24 al 26 de diciembre.",
    booking: "Reserva previa de entrada gratuita.",
  },
  "castillo-edimburgo": {
    source: "https://www.edinburghcastle.scot/plan-your-visit/opening-times/",
    checked,
    booking:
      "Compra anticipada en línea recomendada. Los cupos pueden agotarse.",
  },
  "puerta-brandeburgo": {
    source: "https://www.visitberlin.de/en/berlins-top-10-attractions",
    checked,
    price: 0,
    hours: "Accesible las 24 horas.",
    opening: [0, 1440],
    booking: "Acceso libre a la plaza.",
  },
  "east-side": {
    source: "https://www.visitberlin.de/en/east-side-gallery",
    checked,
    price: 0,
    hours: "Recorrido exterior disponible las 24 horas.",
    opening: [0, 1440],
    booking: "Acceso libre a los murales.",
  },
  technikmuseum: {
    source: "https://technikmuseum.berlin/besuch/tickets",
    checked,
    price: 15,
    booking: "Precio para compra en línea. En taquilla se añaden 2 €.",
    discount:
      "Estudiantes con derecho a reducción, 9 € en línea u 11 € en taquilla. Verifica tu documento.",
    freeHours: "Primer viernes del mes desde las 13:00 con billete gratuito.",
  },
  "deutsches-museum": {
    source:
      "https://www.deutsches-museum.de/museumsinsel/besuch/preise-und-tickets",
    checked,
    price: 18,
    discount:
      "11 € para estudiantes a tiempo completo con identificación válida. Ahorro potencial de 7 €.",
  },
  rijksmuseum: {
    source:
      "https://www.rijksmuseum.nl/en/visit/practical-info/opening-hours-and-prices",
    checked,
    price: 25,
    hours: "Todos los días de 09:00 a 17:00, festivos incluidos.",
    opening: [540, 1020],
    booking:
      "Reserva hora de inicio, salvo pases exentos. En 2027 la entrada de adulto sube a 26,50 €.",
    discount: "Gratis hasta los 18 años inclusive.",
  },
  vondelpark: {
    source:
      "https://www.iamsterdam.com/en/see-and-do/attractions-and-sights/free-things-to-do-in-amsterdam",
    checked,
    price: 0,
    hours: "Abierto todo el año. Horas concretas por confirmar.",
  },
  mirabell: {
    source:
      "https://www.salzburg.info/en/travel-info/infos/mirabell-palace-and-gardens_az_11350",
    checked,
    price: 0,
    hours:
      "Cada día desde las 06:00 aproximadamente hasta el anochecer. Hay cierres parciales en invierno.",
  },
  "historia-ciencia": {
    source:
      "https://www.geneve.com/fr/attractions/detail/musee-dhistoire-des-sciences",
    checked,
    price: 0,
    hours: "De miércoles a lunes de 10:00 a 17:00.",
    booking: "Entrada libre.",
  },
  alcazar: {
    source: "https://alcazarsevilla.org/prepara-la-visita/",
    checked,
    price: 15.5,
    hours:
      "A partir de las 09:30. Acceso hasta las 17:00 de octubre a marzo y las 19:00 de abril a septiembre. Cerrado el 1 y 6 de enero, Viernes Santo y 25 de diciembre.",
    discount:
      "8 € para estudiantes entre 14 y 30 años inclusive con acreditación en el control de entrada. Ahorro potencial de 7,50 €.",
  },
  bolhao: {
    source: "https://mercadobolhao.pt/contactos/",
    checked,
    hours:
      "Puestos de lunes a viernes de 08:00 a 19:00 y sábados de 08:00 a 18:00. Cierra domingos y festivos.",
  },
  confluences: {
    source:
      "https://museedesconfluences.fr/fr/le-musee/actualites/les-vacances-de-noel-au-musee",
    checked,
    price: 12,
    discount:
      "La publicación de Navidad de 2026 indica gratuidad para menores de 18 años y estudiantes de 18 a 25. Confirma la validez para tu fecha y documento.",
  },
  "da-vinci": {
    source: "https://www.museoscienza.org/en/visiting",
    checked,
    booking:
      "Selecciona la fecha y la hora en la web del museo. El fin de semana el acceso sin reserva está sujeto a disponibilidad.",
    price: 13,
  },
  uffizi: {
    source: "https://www.uffizi.it/en/pages/tickets-fares",
    checked: officeReview,
    price: 25,
    booking:
      "La tarifa de 2026 es de 25 € el mismo día y 29 € en venta anticipada. Desde enero de 2027 son 26 € y 30 €, respectivamente. Consulta las tarifas de tarde.",
  },
  palmengarten: {
    source: "https://www.palmengarten.de/de/ihr-besuch/palmengarten/",
    checked: officeReview,
    booking:
      "Compra la entrada ordinaria en las taquillas del jardín. Para pedidos anticipados por correo, consulta las preguntas frecuentes del recinto.",
    price: 10,
    discount:
      "La tarifa de adulto baja a 9 € el 8 de febrero de 2027, al terminar la tarifa de exposición especial.",
  },
  mann: {
    source: "https://www.museoarcheologiconapoli.it/orari-e-biglietti/",
    checked: officeReview,
    booking:
      "Selecciona la entrada individual. Desde el 1 de enero de 2027 la tarifa general pasa de 20 € a 22 €.",
    price: 20,
    hours:
      "Miércoles a lunes de 09:00 a 19:30. Cierra los martes. Taquilla hasta las 18:30.",
  },
  maritiem: {
    source: "https://maritiemmuseum.nl/en/plan-your-visit/opening-hours",
    checked: officeReview,
    price: 17.5,
    booking:
      "Elige fecha y hora al comprar. La entrada solo vale para ese turno.",
  },
  atomium: {
    source: "https://atomium.be/atomium-price",
    checked,
    price: 17,
    booking:
      "Entrada individual en taquilla o en línea. Revisa avisos de venta exclusiva en taquilla.",
    discount:
      "Tarifa individual de estudiante de 9 €. Verifica la acreditación admitida. Ahorro potencial de 8 €.",
  },
  groeninge: {
    source: "https://www.museabrugge.be/en/visit/locations/groeningemuseum",
    checked,
    price: 15,
    hours:
      "Hasta el 10/01/2027, de martes a domingo de 09:30 a 17:00. El 24 y 31 de diciembre cierra a las 16:00. Cerrado el 25 de diciembre y 1 de enero. En remodelación del 11/01/2027 hasta 2031.",
    discount:
      "13 € para menores de 26, 7 € para menores de 18 y gratis para menores de 13 años.",
  },
  kunsthaus: {
    source: "https://kunsthaus.ch/en/besuch-planen/",
    checked,
    hours:
      "Martes a domingo de 10:00 a 18:00, jueves hasta las 20:00. Comprueba horarios especiales.",
    freeHours:
      "Miércoles gratis en la colección hasta diciembre de 2026. Desde 2027 se limita a residentes del cantón de Zúrich con identificación si se solicita.",
  },
  schonbrunn: {
    source: "https://www.schoenbrunn.at/en/all-tickets/state-apartments",
    checked,
    price: 30,
    discount:
      "Recorrido State Apartments. Estudiantes de 19 a 25 años con tarjeta internacional ISIC, 23 € frente a 30 €. Los grupos tienen requisitos propios.",
  },
  "puente-carlos": {
    source: "https://prague.eu/en/objevujte/charles-bridge-karluv-most/",
    checked,
  },
  letna: {
    source: "https://prague.eu/en/objevujte/letna-parks-letenske-sady/",
    checked,
  },
  szechenyi: {
    source: "https://www.szechenyibath.hu/opening-hours",
    checked,
    hours:
      "Recinto de lunes a viernes desde las 07:00, fin de semana desde las 08:00. Cierra a las 20:00 excepto el viernes a las 22:00. Las piscinas cierran 20 minutos antes. Confirma las fechas festivas.",
  },
  copernico: {
    source: "https://www.kopernik.org.pl/en/visit/opening-hours",
    checked: officeReview,
    booking:
      "Para comprar en línea, inicia sesión o crea una cuenta en la taquilla del Centro de Ciencias Copérnico.",
    hours:
      "Exposiciones desde las 09:00. De lunes a jueves hasta las 18:00, viernes hasta las 20:00 y fines de semana hasta las 19:00. Consulta cierres técnicos y festivos.",
  },
  rynek: {
    source: "https://krakow.pl/instcbi/1218/inst/10961/783/Rynek-Glowny.html",
    checked,
  },
  planty: {
    source:
      "https://www.krakow.pl/instcbi/306312/inst/144486/2751/Planty-krakowskie.html",
    checked,
  },
  nyhavn: {
    source:
      "https://www.visitcopenhagen.com/copenhagen/planning/nyhavn-harbour-gdk426287",
    checked,
    hours: "Puerto abierto todo el año. Horas concretas por confirmar.",
  },
  vasa: {
    source: "https://www.vasamuseet.se/en/visit/hours-and-admission",
    checked,
    hours:
      "Septiembre a mayo de 10:00 a 17:00, miércoles hasta las 20:00. Junio a agosto de 08:30 a 18:00. Cerrado el 24 y 25 de diciembre. El 31 de diciembre de 10:00 a 15:00.",
    discount:
      "Hasta 18 años inclusive, gratis. Entrada adulta de 240 SEK entre mayo y septiembre y 195 SEK los demás meses. El importe en euros es orientativo.",
  },
  fram: {
    source: "https://frammuseum.no/en/plan-your-visit/",
    checked,
    hours:
      "Todos los días de 10:00 a 17:00 de octubre a abril y de 09:30 a 18:00 de mayo a septiembre.",
    booking: "Sin reserva previa para la visita ordinaria.",
    discount:
      "El museo acepta identificación estudiantil de cualquier país. 70 NOK para estudiantes frente a 180 NOK para adultos. El valor en euros es orientativo.",
  },
  oodi: {
    source:
      "https://www.myhelsinki.fi/visit/7-practical-tips-to-travel-helsinki-on-a-budget/",
    checked,
    price: 0,
  },
  acropolis: {
    source: "https://www.hh.gr/en/destinations/acropolis-of-athens/",
    checked: officeReview,
    price: 30,
    booking:
      "Elige fecha y franja horaria en Hellenic Heritage para visitar la Acrópolis de Atenas. El museo tiene entrada independiente.",
    discount:
      "Entrada reducida de 15 € para quienes cumplan los requisitos. Comprueba la documentación exigida.",
    freeHours:
      "Acceso gratuito el 6 de marzo, el 18 de abril, el 18 de mayo, el último fin de semana de septiembre, el 28 de octubre y el primer y tercer domingo de noviembre a marzo.",
  },
  murallas: {
    source: "https://citywallsdubrovnik.hr/faq/",
    checked,
    hours:
      "Abierto todos los días salvo el 25 de diciembre. Horas concretas por confirmar.",
  },
  relaciones: {
    source: "https://www.brokenships.com/visit/museum-details/zagreb",
    checked: officeReview,
    booking:
      "Consulta la admisión individual con el museo. Los grupos de 15 personas o más deben reservar por correo con al menos 7 días de antelación.",
    price: 9,
    hours:
      "Desde las 09:00 hasta las 22:00 de junio a septiembre y las 21:00 el resto del año. El 31 de diciembre de 10:00 a 18:00. Cierra el 24 y 25 de diciembre, Año Nuevo, Pascua y Todos los Santos.",
    discount:
      "Estudiantes a tiempo completo con identificación, 7 €. Ahorro potencial de 2 €.",
  },
  kilmainham: {
    source: "https://www.kilmainhamgaolmuseum.ie/plan-a-visit/",
    checked,
    price: 8,
    hours:
      "Museo de 10:30 a 17:15. El 23 de diciembre cierra a las 16:30. Del 24 al 27 de diciembre permanece cerrado.",
    booking:
      "Compra la visita en la página del museo o en Heritage Ireland. Las entradas de terceros carecen de validez.",
    discount:
      "Precio para estudiantes de 4 €. Verifica tu acreditación antes de comprar.",
  },
  "maritimo-reikiavik": {
    source: "https://borgarsogusafn.is/en/reykjavik-maritime-museum",
    checked: officeReview,
    booking:
      "La taquilla está en la recepción del museo. Consulta allí el precio en coronas islandesas.",
    hours: "De lunes a domingo de 10:00 a 17:00.",
  },
  lello: {
    source: "https://livrarialello.pt/en/faqs/",
    checked: officeReview,
    booking:
      "Elige fecha y hora para entrar a la librería. Revisa qué incluye cada modalidad de entrada antes de pagar.",
  },
  wembley: {
    source:
      "https://help.wembleystadium.com/support/solutions/articles/7000054901-tour-ticketing-information",
    checked: officeReview,
    booking:
      "Elige Stadium Tour. La hora de la reserva indica cuándo debes llegar al estadio.",
  },
  "san-siro": {
    source: "https://sansirostadium.com/info/?lang=en",
    checked: officeReview,
    booking:
      "Selecciona el recorrido del museo y el estadio. Para asistir a un partido, consulta al club que juega de local.",
  },
  "palacio-ducal": {
    source: "https://palazzoducale.visitmuve.it/en/visitor-information/",
    checked: officeReview,
    booking:
      "En la taquilla de MUVE, elige Palazzo Ducale en la plaza de San Marcos. Comprueba las fechas y los museos incluidos.",
  },
  allianz: {
    source: "https://allianz-arena.com/en/tours-museum/",
    checked: officeReview,
    booking:
      "Elige Arena Tour y FC Bayern Museum si quieres visitar el estadio y el museo. Comprueba el idioma del recorrido.",
  },
  stadel: {
    source: "https://www.staedelmuseum.de/de/tickets",
    checked: officeReview,
    booking:
      "Elige la fecha y revisa las exposiciones que incluye la entrada del museo.",
  },
  "croix-rouge": {
    source: "https://www.redcrossmuseum.ch/en/prices-opening-hours-access/",
    checked: officeReview,
    booking:
      "Consulta el precio en francos suizos para la visita que elijas. La cifra en euros del presupuesto es orientativa.",
  },
  mozart: {
    source: "https://mozarteum.at/en/mozart-museums/mozarts-birthplace",
    checked: officeReview,
    booking:
      "Selecciona Mozart’s Birthplace para la casa natal. La entrada combinada incluye también su residencia.",
  },
  "castillo-praga": {
    source: "https://www.hrad.cz/en/prague-castle-for-visitors",
    checked: officeReview,
    booking:
      "Compra el acceso a los interiores en los centros de información del castillo. Su web enlaza también la venta autorizada del circuito principal.",
  },
  collegium: {
    source: "https://maius.uj.edu.pl/en/bilet-online",
    checked: officeReview,
    booking:
      "Elige la visita al Collegium Maius y confirma el idioma y la hora antes de comprar.",
  },
  tivoli: {
    source: "https://www.tivoli.dk/en/plan-your-visit",
    checked: officeReview,
    booking:
      "Selecciona la entrada al parque para tu fecha. El pase de atracciones se vende aparte.",
  },
  ateneum: {
    source: "https://ateneum.fi/en/how-do-i-buy-tickets-online/",
    checked: officeReview,
    booking:
      "Pulsa Tickets en la página del museo y elige la exposición y la fecha de tu visita.",
  },
};

// Horas locales en minutos. null = cerrado. undefined = sin información suficiente.
// Sin fecha, la ventana común orienta el itinerario, pero no garantiza la apertura.
export function openingOn(
  place: Place,
  date?: string,
): [number, number] | null | undefined {
  const { id, opening } = place;
  if (!date) {
    switch (id) {
      case "prado":
        return [600, 1140];
      case "louvre":
        return [540, 1050];
      case "matisse":
        return [600, 1020];
      case "science-museum":
        return [600, 1080];
      case "british-museum":
        return [600, 1020];
      case "boqueria":
        return [480, 1230];
      case "bolhao":
        return [480, 1080];
      case "alcazar":
        return [570, 1020];
      case "oceanario":
        return [540, 1200];
      case "mann":
        return [540, 1170];
      case "groeninge":
        return [570, 1020];
      case "kunsthaus":
        return [600, 1080];
      case "szechenyi":
        return [480, 1180];
      case "copernico":
        return [540, 1080];
      case "vasa":
      case "maritimo-reikiavik":
      case "fram":
        return [600, 1020];
      case "relaciones":
        return [540, 1260];
      case "kilmainham":
        return [630, 1035];
      default:
        return opening;
    }
  }
  const day = new Date(date + "T12:00:00Z");
  if (
    !Number.isFinite(day.getTime()) ||
    day.toISOString().slice(0, 10) !== date
  )
    return undefined;
  const dow = day.getUTCDay(),
    mmdd = date.slice(5),
    month = day.getUTCMonth() + 1;
  const summer = month >= 4 && month <= 9;
  switch (id) {
    case "retiro":
      return [360, summer ? 1440 : 1320];
    case "campo-del-moro":
      return [600, summer ? 1200 : 1080];
    case "prado":
      if (["01-01", "05-01", "12-25"].includes(mmdd)) return null;
      if (["01-06", "12-24", "12-31"].includes(mmdd)) return [600, 840];
      // Sin calendario local de festivos, planificar solo hasta las 19:00.
      return [600, 1140];
    case "louvre":
      if (dow === 2 || ["01-01", "05-01", "12-25"].includes(mmdd)) return null;
      if (date === "2026-12-24" || date === "2026-12-31") return [540, 990];
      // Las salas se desalojan 30 minutos antes del cierre.
      return [540, dow === 3 || dow === 5 ? 1230 : 1050];
    case "museos-vaticanos":
    case "jardines-vaticanos": {
      // Calendario oficial de los Museos Vaticanos. Las visitas guiadas requieren turno.
      // https://www.museivaticani.va/content/museivaticani/es/info/orari-musei-vaticani.html
      if (date < "2026-12-01" || date > "2027-12-31") return undefined;
      if (
        (dow === 0 && !vaticanSundays.has(date)) ||
        [
          "01-01",
          "01-06",
          "02-11",
          "03-19",
          "03-29",
          "05-01",
          "06-29",
          "08-14",
          "08-16",
          "11-01",
          "12-08",
          "12-25",
          "12-26",
        ].includes(mmdd)
      )
        return null;
      if (id === "jardines-vaticanos") return undefined;
      // Se desalojan las salas media hora antes del cierre. Se limita la visita
      // conjunta en las fechas con cierre anticipado de la Capilla Sixtina.
      if (date === "2026-12-31") return [480, 870];
      if (date === "2027-01-08") return [495, 960];
      if (date === "2027-01-09") return [480, 840];
      return dow === 0 ? [540, 810] : [480, 1170];
    }
    case "matisse":
      if (dow === 2 || ["01-01", "05-01", "12-25"].includes(mmdd)) return null;
      if (dow === 0 && mmdd >= "03-22" && mmdd <= "04-25") return undefined;
      if (["12-24", "12-31"].includes(mmdd)) return undefined;
      return [600, month >= 4 && month <= 10 ? 1080 : 1020];
    case "historia-ciencia":
      if (dow === 2) return null;
      if (["01-01", "12-25"].includes(mmdd)) return undefined;
      return [600, 1020];
    case "science-museum":
      return ["12-24", "12-25", "12-26"].includes(mmdd) ? null : [600, 1080];
    case "boqueria":
      return dow === 0 ? null : [480, 1230];
    case "bolhao":
      return dow === 0 ? null : [480, dow === 6 ? 1080 : 1140];
    case "alcazar":
      if (["01-01", "01-06", "12-25"].includes(mmdd)) return null;
      if (dow === 5 && mmdd >= "03-20" && mmdd <= "04-23") return undefined;
      return [570, summer ? 1140 : 1020];
    case "mann":
      return dow === 2 ? null : [540, 1170];
    case "groeninge":
      if (date >= "2031-01-01") return undefined;
      if (
        date >= "2027-01-11" ||
        dow === 1 ||
        ["12-25", "01-01"].includes(mmdd)
      )
        return null;
      return [570, mmdd === "12-24" || mmdd === "12-31" ? 960 : 1020];
    case "kunsthaus":
      if (["12-24", "12-25", "12-31", "01-01"].includes(mmdd)) return undefined;
      return dow === 1 ? null : [600, dow === 4 ? 1200 : 1080];
    case "szechenyi":
      if (mmdd >= "12-18" || mmdd <= "01-03") return undefined;
      return [dow === 6 || dow === 0 ? 480 : 420, dow === 5 ? 1300 : 1180];
    case "copernico": {
      if (date === "2026-12-31") return [540, 900];
      if (date >= "2026-12-24" && date <= "2026-12-26") return null;
      if (date >= "2026-12-28" && date <= "2026-12-30") return [540, 1140];
      if (day.getUTCFullYear() === 2027) {
        const closed = [
          "01-01",
          "01-11",
          "02-15",
          "03-01",
          "03-08",
          "03-26",
          "03-27",
          "03-28",
          "03-29",
          "04-05",
          "05-10",
          "06-07",
          "07-05",
          "08-02",
          "09-06",
          "09-13",
          "09-20",
          "10-04",
          "11-01",
          "11-08",
          "12-13",
          "12-24",
          "12-25",
          "12-26",
        ];
        if (closed.includes(mmdd)) return null;
        if (
          (mmdd >= "01-04" && mmdd <= "01-06") ||
          mmdd === "11-11" ||
          (mmdd >= "12-27" && mmdd <= "12-30")
        )
          return [540, 1140];
        if (
          (mmdd >= "05-01" && mmdd <= "05-03") ||
          (mmdd >= "05-27" && mmdd <= "05-30")
        )
          return [540, 1200];
        if (mmdd === "05-21") return [480, 1080];
        if (mmdd === "12-31") return [540, 900];
      }
      return [540, dow === 5 ? 1200 : dow === 6 || dow === 0 ? 1140 : 1080];
    }
    case "vasa":
      if (["12-24", "12-25"].includes(mmdd)) return null;
      if (mmdd === "12-31") return [600, 900];
      if (month >= 6 && month <= 8) return [510, 1080];
      return [600, dow === 3 ? 1200 : 1020];
    case "fram":
      return month >= 5 && month <= 9 ? [570, 1080] : [600, 1020];
    case "murallas":
      return mmdd === "12-25" ? null : undefined;
    case "relaciones":
      if (["12-24", "12-25", "01-01", "11-01"].includes(mmdd)) return null;
      if (dow === 0 && mmdd >= "03-22" && mmdd <= "04-25") return undefined;
      if (mmdd === "12-31") return [600, 1080];
      return [540, month >= 6 && month <= 9 ? 1320 : 1260];
    case "kilmainham":
      if (mmdd >= "12-24" && mmdd <= "12-27") return null;
      return [630, mmdd === "12-23" ? 990 : 1035];
    default:
      return openingOn(place);
  }
}
