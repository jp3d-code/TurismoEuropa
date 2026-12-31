import test from "node:test";
import assert from "node:assert/strict";
import {
  cities,
  interests,
  places,
  openingOn,
  type Place,
} from "../src/data/catalog";
import { verified } from "../src/data/verified";
import { ticketOffices } from "../src/data/ticket-offices";
import { example, withTrip } from "../src/models/plan";
import { addStop } from "../src/models/stops";
import { discover } from "../src/services/discover";
import { blank } from "../src/state/store";

// Referencias externas de control del 24/12/2026 y 29/12/2026. Véase docs/CATALOGO.md.
// Se comparan puntos de visita con lugares que pueden abarcar muchas hectáreas.
// Cada fila contiene ID, ciudad, nombre español, referencia, latitud y longitud.
// prettier-ignore
const control: [string, string, string, string, number, number][] = [
  ["eiffel", "paris", "Torre Eiffel", "Q243", 48.85822, 2.2945],
  ["coliseo", "roma", "Coliseo", "Q10285", 41.8903, 12.4922],
  ["retiro", "madrid", "Parque de El Retiro", "Q1131807", 40.415, -3.68389],
  ["amsterdam-canales", "amsterdam", "Canales de Ámsterdam", "Q2623129", 52.37127, 4.88696],
  ["sagrada-familia", "barcelona", "Sagrada Familia", "Q48435", 41.40369, 2.17433],
  ["venecia-canal", "venecia", "Gran Canal", "Q309243", 45.44222, 12.32639],
  ["prado", "madrid", "Museo del Prado", "Q160112", 40.4139, -3.6922],
  ["plaza-mayor", "madrid", "Plaza Mayor", "Q1123493", 40.41536, -3.70739],
  ["campo-del-moro", "madrid", "Jardines del Campo del Moro", "Q1070622", 40.4182, -3.7191],
  ["sabatini", "madrid", "Jardines de Sabatini", "Q2419365", 40.42021, -3.71394],
  ["boqueria", "barcelona", "Mercado de la Boquería", "Q1334899", 41.38194, 2.17194],
  ["barceloneta", "barcelona", "Playa de la Barceloneta", "Q377070", 41.37989, 2.18936],
  ["camp-nou", "barcelona", "Museo del FC Barcelona", "Q616238", 41.38039, 2.12064],
  ["plaza-espana", "sevilla", "Plaza de España", "Q956018", 37.37694, -5.98694],
  ["alcazar", "sevilla", "Real Alcázar de Sevilla", "Q498261", 37.38443, -5.99119],
  ["triana", "sevilla", "Mercado de Triana", "Q5637661", 37.38575, -6.00357],
  ["artes-ciencias", "valencia", "Ciudad de las Artes y las Ciencias", "Q239935", 39.45417, -0.35],
  ["museo-ciencias", "valencia", "Museo de las Ciencias", "Q939288", 39.4558, -0.3515],
  ["mercado-central", "valencia", "Mercado Central", "Q2197068", 39.47356, -0.37892],
  ["torre-belem", "lisboa", "Torre de Belém", "Q215003", 38.69167, -9.21611],
  ["oceanario", "lisboa", "Oceanario de Lisboa", "Q652806", 38.7635, -9.0937],
  ["santa-luzia", "lisboa", "Mirador de Santa Lucía", "PTIEJP_Lisboa_J57", 38.71173, -9.1303],
  ["puente-luis", "oporto", "Puente de Luis I", "Q1322447", 41.13986, -8.60934],
  ["lello", "oporto", "Librería Lello", "Q3408689", 41.14694, -8.61472],
  ["bolhao", "oporto", "Mercado de Bolhão", "Q10328805", 41.14917, -8.60694],
  ["louvre", "paris", "Museo del Louvre", "Q19675", 48.8611, 2.3358],
  ["sorbona", "paris", "Plaza de la Sorbona", "Q3390461", 48.85, 2.34],
  ["fourviere", "lyon", "Basílica de Fourvière", "Q1516", 45.7625, 4.8225],
  ["confluences", "lyon", "Museo de las Confluencias", "Q8352", 45.73291, 4.8183],
  ["tete-or", "lyon", "Parque de la Cabeza de Oro", "Q3991", 45.78, 4.854],
  ["promenade", "niza", "Paseo de los Ingleses", "Q1849491", 43.69111, 7.2475],
  ["matisse", "niza", "Museo Matisse", "Q1563354", 43.71944, 7.27611],
  ["cours-saleya", "niza", "Mercado del Cours Saleya", "Q3001353", 43.69561, 7.27505],
  ["big-ben", "londres", "Big Ben", "Q41225", 51.5007, -0.1245],
  ["british-museum", "londres", "Museo Británico", "Q6373", 51.5194, -0.1269],
  ["science-museum", "londres", "Museo de Ciencias de Londres", "Q674773", 51.4975, -0.17472],
  ["wembley", "londres", "Estadio de Wembley", "Q128468", 51.5556, -0.2794],
  ["castillo-edimburgo", "edimburgo", "Castillo de Edimburgo", "Q212065", 55.94861, -3.20083],
  ["calton", "edimburgo", "Colina de Calton", "Q1199959", 55.95528, -3.18222],
  ["old-college", "edimburgo", "Patio del Old College", "Q4283940", 55.9474, -3.1873],
  ["piazza-navona", "roma", "Plaza Navona", "Q463400", 41.899, 12.4731],
  ["villa-borghese", "roma", "Jardines de Villa Borghese", "Q678313", 41.91417, 12.49222],
  ["museos-vaticanos", "roma", "Museos Vaticanos y Capilla Sixtina", "Q182955", 41.90639, 12.45444],
  ["jardines-vaticanos", "roma", "Jardines del Vaticano", "Q42003", 41.90306, 12.45056],
  ["san-pedro", "roma", "Basílica de San Pedro", "Q12512", 41.90222, 12.45342],
  ["duomo-milan", "milan", "Catedral de Milán", "Q18068", 45.46417, 9.19139],
  ["san-siro", "milan", "Estadio de San Siro", "Q133566", 45.47806, 9.12389],
  ["da-vinci", "milan", "Museo de Ciencia y Tecnología Leonardo da Vinci", "Q947082", 45.46302, 9.17124],
  ["san-marcos", "venecia", "Plaza de San Marcos", "Q217527", 45.43389, 12.33806],
  ["palacio-ducal", "venecia", "Palacio Ducal", "Q189883", 45.4337, 12.3405],
  ["duomo-florencia", "florencia", "Catedral de Florencia", "Q191739", 43.77306, 11.25694],
  ["uffizi", "florencia", "Galería de los Uffizi", "Q51252", 43.7683, 11.2553],
  ["piazzale-michelangelo", "florencia", "Plaza de Miguel Ángel", "Q1348158", 43.76278, 11.26506],
  ["plebiscito", "napoles", "Plaza del Plebiscito", "Q1047594", 40.83588, 14.24865],
  ["mann", "napoles", "Museo Arqueológico Nacional de Nápoles", "Q637248", 40.8536, 14.2506],
  ["pignasecca", "napoles", "Mercado de la Pignasecca", "N3969137393", 40.84638, 14.2476],
  ["puerta-brandeburgo", "berlin", "Puerta de Brandeburgo", "Q82425", 52.5163, 13.3777],
  ["east-side", "berlin", "Galería East Side", "Q313746", 52.50306, 13.44472],
  ["technikmuseum", "berlin", "Museo Alemán de Tecnología", "Q706530", 52.49861, 13.3775],
  ["marienplatz", "munich", "Plaza de María", "Q252648", 48.1373, 11.5755],
  ["deutsches-museum", "munich", "Museo Alemán", "Q131617", 48.13, 11.5833],
  ["allianz", "munich", "Allianz Arena", "Q127429", 48.21878, 11.62475],
  ["romerberg", "frankfurt", "Plaza Römerberg", "Q195141", 50.11028, 8.68222],
  ["stadel", "frankfurt", "Museo Städel", "Q163804", 50.10322, 8.67388],
  ["palmengarten", "frankfurt", "Jardín de Palmeras", "Q663149", 50.12361, 8.65556],
  ["rijksmuseum", "amsterdam", "Museo Nacional de Ámsterdam", "Q190804", 52.36, 4.8853],
  ["vondelpark", "amsterdam", "Parque Vondel", "Q1419691", 52.358, 4.868],
  ["casas-cubo", "rotterdam", "Casas cúbicas", "Q1790954", 51.92028, 4.49056],
  ["maritiem", "rotterdam", "Museo Marítimo de Rotterdam", "Q2755458", 51.9175, 4.4821],
  ["markthal", "rotterdam", "Mercado Markthal", "Q3327230", 51.92011, 4.48695],
  ["grand-place", "bruselas", "Gran Plaza", "Q215429", 50.84667, 4.3525],
  ["atomium", "bruselas", "Atomium", "Q180901", 50.89472, 4.34111],
  ["sablon", "bruselas", "Plaza del Gran Sablón", "Q949445", 50.84, 4.35611],
  ["markt", "brujas", "Plaza del Mercado", "Q1108938", 51.20833, 3.22444],
  ["groeninge", "brujas", "Museo Groeninge", "Q1948674", 51.20528, 3.22667],
  ["minnewater", "brujas", "Lago del Amor", "Q2422228", 51.1996, 3.22406],
  ["grossmunster", "zurich", "Gran Catedral de Zúrich", "Q684948", 47.37014, 8.54399],
  ["eth", "zurich", "Terraza del Politécnico de Zúrich", "Q11942", 47.37639, 8.54806],
  ["kunsthaus", "zurich", "Museo de Arte de Zúrich", "Q685038", 47.3703, 8.5481],
  ["jet-eau", "ginebra", "Chorro de agua de Ginebra", "Q684661", 46.20722, 6.15611],
  ["historia-ciencia", "ginebra", "Museo de Historia de la Ciencia", "Q29479584", 46.22085, 6.15208],
  ["croix-rouge", "ginebra", "Museo de la Cruz Roja y de la Media Luna Roja", "Q683406", 46.22722, 6.13694],
  ["schonbrunn", "viena", "Palacio de Schönbrunn", "Q131330", 48.18452, 16.31187],
  ["naschmarkt", "viena", "Mercado Naschmarkt", "Q417645", 48.19889, 16.36361],
  ["uni-viena", "viena", "Universidad de Viena", "Q165980", 48.21306, 16.35972],
  ["mirabell", "salzburgo", "Jardines de Mirabell", "Q688546", 47.80556, 13.04194],
  ["mozart", "salzburgo", "Casa natal de Mozart", "Q3327039", 47.8, 13.04333],
  ["kapitelplatz", "salzburgo", "Plaza del Cabildo", "Q110312363", 47.79719, 13.04689],
  ["puente-carlos", "praga", "Puente de Carlos", "Q204871", 50.08639, 14.41194],
  ["castillo-praga", "praga", "Castillo de Praga", "Q193369", 50.09, 14.4],
  ["letna", "praga", "Parque de Letná", "Q3500624", 50.09374, 14.41253],
  ["parlamento", "budapest", "Parlamento de Hungría", "Q11819", 47.50694, 19.04556],
  ["szechenyi", "budapest", "Baños Széchenyi", "Q194783", 47.51861, 19.08194],
  ["mercado-budapest", "budapest", "Gran Mercado Central", "Q195344", 47.48667, 19.05889],
  ["plaza-castillo", "varsovia", "Plaza del Castillo", "Q1092468", 52.2475, 21.01361],
  ["copernico", "varsovia", "Centro de Ciencias Copérnico", "Q1138064", 52.24194, 21.02833],
  ["buw", "varsovia", "Jardín de la Biblioteca Universitaria", "Q1576755", 52.24203, 21.02483],
  ["rynek", "cracovia", "Plaza Mayor de Cracovia", "Q770631", 50.06167, 19.93722],
  ["collegium", "cracovia", "Colegio Mayor de la Universidad Jaguelónica", "Q919596", 50.06167, 19.93389],
  ["planty", "cracovia", "Parque Planty", "Q1945780", 50.06556, 19.94],
  ["nyhavn", "copenhague", "Puerto de Nyhavn", "Q943946", 55.67972, 12.59056],
  ["tivoli", "copenhague", "Jardines de Tivoli", "Q110289", 55.67361, 12.56833],
  ["diamante-negro", "copenhague", "Diamante Negro", "Q1142174", 55.67333, 12.58278],
  ["stortorget", "estocolmo", "Plaza Mayor de Estocolmo", "Q3048023", 59.325, 18.07079],
  ["vasa", "estocolmo", "Museo Vasa", "Q901371", 59.32794, 18.09139],
  ["djurgarden", "estocolmo", "Jardín de Rosendal", "Q7368563", 59.32722, 18.11363],
  ["opera-oslo", "oslo", "Ópera de Oslo", "Q43280", 59.90694, 10.75361],
  ["deichman", "oslo", "Biblioteca Deichman Bjørvika", "Q81027761", 59.90866, 10.7527],
  ["fram", "oslo", "Museo Fram", "Q941250", 59.90333, 10.69944],
  ["catedral-helsinki", "helsinki", "Catedral de Helsinki", "Q738015", 60.17028, 24.95222],
  ["oodi", "helsinki", "Biblioteca Central Oodi", "Q18659999", 60.1738, 24.9381],
  ["ateneum", "helsinki", "Museo de Arte Ateneum", "Q754507", 60.17, 24.94417],
  ["acropolis", "atenas", "Acrópolis de Atenas", "Q131013", 37.97167, 23.72611],
  ["monastiraki", "atenas", "Plaza de Monastiraki", "Q1235440", 37.97639, 23.72361],
  ["jardin-nacional", "atenas", "Jardín Nacional de Atenas", "Q646284", 37.97417, 23.73833],
  ["murallas", "dubrovnik", "Murallas de Dubrovnik", "Q931733", 42.64, 18.108],
  ["stradun", "dubrovnik", "Calle Stradun", "Q1818100", 42.64139, 18.10806],
  ["banje", "dubrovnik", "Playa de Banje", "Q11908072", 42.64161, 18.11629],
  ["san-marcos-zagreb", "zagreb", "Iglesia de San Marcos de Zagreb", "Q1637186", 45.81639, 15.97389],
  ["dolac", "zagreb", "Mercado de Dolac", "Q3509156", 45.81306, 15.97722],
  ["relaciones", "zagreb", "Museo de las Relaciones Rotas", "Q1954595", 45.81517, 15.97358],
  ["trinity", "dublin", "Trinity College de Dublín", "Q258464", 53.3444, -6.2577],
  ["kilmainham", "dublin", "Antigua cárcel de Kilmainham", "Q1049842", 53.34167, -6.30944],
  ["stephens-green", "dublin", "Parque de San Esteban", "Q1432605", 53.33806, -6.25917],
  ["hallgrimskirkja", "reikiavik", "Iglesia de Hallgrímur", "Q271466", 64.1417, -21.9266],
  ["harpa", "reikiavik", "Auditorio Harpa", "Q1783706", 64.15028, -21.9325],
  ["maritimo-reikiavik", "reikiavik", "Museo Marítimo de Reikiavik", "Q7929434", 64.1531, -21.9493],
];

type Point = Pick<Place, "lat" | "lng">;
function metres(a: Point, b: Point) {
  const dy = (a.lat - b.lat) * 111_190;
  const dx =
    (a.lng - b.lng) * 111_190 * Math.cos(((a.lat + b.lat) * Math.PI) / 360);
  return Math.hypot(dx, dy);
}
const normalize = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();

test("Europa cubre las 40 ciudades, sus estaciones y los nueve intereses", () => {
  assert.equal(cities.length, 40);
  assert.equal(new Set(cities.map((c) => c.id)).size, cities.length);
  assert.equal(
    new Set(cities.map((c) => normalize(c.name))).size,
    cities.length,
  );
  assert.equal(
    new Set(cities.map((c) => c.country)).size,
    new Set(cities.map((c) => normalize(c.country))).size,
  );
  assert.equal(interests.length, 9);
  assert.deepEqual(new Set(places.map((p) => p.category)), new Set(interests));
  for (const c of cities) {
    const group = places.filter((p) => p.city === c.id);
    assert.ok(group.length >= 3, c.name);
    assert.ok(c.country && c.name && c.station && c.intro.length > 60, c.name);
    assert.ok(c.days >= 1 && c.daily > 0, c.name);
    assert.ok(c.lat > 34 && c.lat < 68 && c.lng > -25 && c.lng < 26, c.name);
    assert.ok(
      metres(c, { lat: c.stationLat, lng: c.stationLng }) < 6000,
      c.station,
    );
    assert.ok(new Set(group.map((p) => p.estimate)).size > 1, c.name);
    assert.deepEqual(
      new Set(c.interests),
      new Set(group.map((p) => p.category)),
    );
    assert.ok(c.interests.length >= 2, c.name);
  }
});

test("identidad, posición y ciudad de cada marcador frente a referencias independientes", () => {
  assert.equal(places.length, control.length);
  assert.equal(new Set(control.map((v) => v[3])).size, control.length);
  for (const [id, city, name, ref, lat, lng] of control) {
    const p = places.find((v) => v.id === id);
    assert.ok(p, ref);
    assert.equal(p.city, city, id);
    assert.equal(p.name, name, id);
    const c = cities.find((v) => v.id === city);
    assert.ok(c, city);
    assert.ok(metres(p, c) < 16_000, name);
    for (const other of cities) {
      if (other.id !== c.id) assert.ok(metres(p, c) < metres(p, other), name);
    }
    // Dos paseos lineales, dos parques o galerías extensos y el barrio de la playa.
    const tolerance: Record<string, number> = {
      "venecia-canal": 950,
      promenade: 950,
      "villa-borghese": 600,
      "east-side": 450,
      barceloneta: 350,
    };
    const delta = metres(p, { lat, lng });
    assert.ok(
      delta < (tolerance[id] ?? 300),
      name + " (" + ref + ") se desvía " + Math.round(delta) + " m",
    );
  }
});

test("no se duplican sitios, coordenadas, nombres locales o descripciones", () => {
  const unique = (values: string[]) =>
    assert.equal(new Set(values).size, places.length);
  unique(places.map((v) => v.id));
  unique(places.map((v) => v.city + ":" + normalize(v.name)));
  unique(places.map((v) => v.city + ":" + normalize(v.local)));
  unique(places.map((v) => normalize(v.description)));
  for (const [i, p] of places.entries()) {
    assert.match(p.id, /^[a-z0-9-]+$/);
    assert.ok(
      p.description.length >= 65 &&
        p.directions.length >= 20 &&
        p.access &&
        p.local,
      p.name,
    );
    assert.ok(p.minutes > 0 && Number.isInteger(p.minutes), p.name);
    for (const b of places.slice(i + 1))
      assert.ok(metres(p, b) > 25, p.name + " coincide con " + b.name);
  }
});

test("precio, descuento, reserva y horario oficial requieren una fuente fechada", () => {
  for (const key of Object.keys(verified))
    assert.ok(
      places.some((p) => p.id === key),
      key,
    );
  for (const p of places) {
    assert.ok(p.estimate === null || p.estimate >= 0, p.id);
    if (
      p.price !== undefined ||
      p.hours ||
      p.opening ||
      p.discount ||
      p.booking ||
      p.freeHours ||
      p.source
    ) {
      assert.ok(p.source && p.checked, p.id);
      const url = new URL(p.source);
      assert.equal(url.protocol, "https:");
      assert.ok(!url.username && !url.password);
      assert.ok(
        /^\d{4}-\d{2}-\d{2}$/.test(p.checked) &&
          Date.parse(p.checked) <= Date.now(),
        p.id,
      );
    }
    if (p.price !== undefined) {
      assert.ok(p.price >= 0);
      assert.equal(p.price, p.estimate, p.id);
    }
    if (p.opening) {
      const [start, end] = p.opening;
      assert.ok(p.hours && start >= 0 && end <= 1440 && start < end, p.id);
    }
  }
  const get = (id: string) => places.find((p) => p.id === id)!;
  assert.equal(get("prado").price, 15);
  assert.ok(get("prado").freeHours);
  assert.equal(get("sagrada-familia").price, 26);
  assert.match(get("sagrada-familia").discount!, /24 €/);
  assert.equal(get("retiro").price, 0);
  assert.equal(get("plaza-mayor").price, undefined);
});

test("la búsqueda incluye el Vaticano en Roma sin duplicar la parada", () => {
  const p = withTrip(example(2), { route: ["madrid", "paris"], visits: [] });
  const ids = ["museos-vaticanos", "jardines-vaticanos", "san-pedro"];
  const search = (q: string) =>
    discover(p, { ...blank, q }).map(({ v }) => v.id);
  const rome = search("Roma");
  assert.ok(ids.every((id) => rome.includes(id)));
  assert.deepEqual(search("Vaticano"), ids);
  assert.deepEqual(search("capilla sixtina"), ["museos-vaticanos"]);
  assert.deepEqual(search("jardines vaticanos"), ["jardines-vaticanos"]);
  const trip = ids.reduce((t, id) => addStop(t, "roma", id), p.t);
  assert.deepEqual(trip.route, ["madrid", "roma", "paris"]);
  assert.deepEqual(trip.visits, ids);
  assert.equal(verified["san-pedro"]?.price, 0);
  assert.equal(
    places.find((v) => v.id === "jardines-vaticanos")?.estimate,
    null,
  );
});

test("la taquilla oficial se enlaza por separado de las condiciones de acceso", () => {
  const portals = {
    prado: "entradas.museodelprado.es",
    "sagrada-familia": "tickets.sagradafamilia.org",
    "camp-nou": "www.fcbarcelona.es",
    eiffel: "ticket.toureiffel.paris",
    louvre: "ticket.louvre.fr",
    coliseo: "ticketing.colosseo.it",
    "museos-vaticanos": "tickets.museivaticani.va",
    "jardines-vaticanos": "tickets.museivaticani.va",
    "san-pedro": "www.basilicasanpietro.va",
    acropolis: "tickets.hh.gr",
    collegium: "bilety.uj.edu.pl",
    mann: "tickets.museoarcheologiconapoli.it",
  };
  for (const [id, host] of Object.entries(portals)) {
    const v = places.find((v) => v.id === id);
    assert.ok(v?.tickets && v.source && v.checked, id);
    assert.notEqual(v.tickets.url, v.source);
    assert.equal(new URL(v.tickets.url).origin, "https://" + host);
  }
  assert.match(
    ticketOffices["museos-vaticanos"]?.url ?? "",
    /\/MV-Biglietti\/1$/,
  );
  assert.match(
    ticketOffices["jardines-vaticanos"]?.url ?? "",
    /\/VaticanCityTour\/1$/,
  );
  const athens = places.find((p) => p.id === "acropolis");
  assert.ok(athens);
  assert.equal(athens.price, 30);
  assert.equal(
    athens.tickets?.url,
    "https://tickets.hh.gr/en/venues/acropolis-of-athens-tickets",
  );
});

test("cada visita de pago tiene una taquilla oficial o instrucciones de acceso", () => {
  const inPerson = new Set([
    "palmengarten",
    "relaciones",
    "maritimo-reikiavik",
  ]);
  for (const id of Object.keys(ticketOffices)) {
    assert.ok(
      places.some((place) => place.id === id),
      id,
    );
  }
  for (const place of places) {
    const { id, tickets } = place;
    if (inPerson.has(id)) {
      assert.equal(tickets, undefined, id);
      assert.ok(place.source && place.booking, id);
    } else if (place.estimate !== 0) {
      assert.equal(tickets?.kind, "purchase", id);
    }
    if (!tickets) continue;
    assert.ok(place.source && place.checked, id);
    assert.notEqual(tickets.url, place.source, id);
    assert.equal(new URL(tickets.url).protocol, "https:", id);
    assert.match(tickets.checked, /^\d{4}-\d{2}-\d{2}$/, id);
    assert.ok(Date.parse(tickets.checked) <= Date.now(), id);
    if (place.estimate === 0) {
      assert.notEqual(tickets.kind, "purchase", id);
      assert.ok(tickets.label, id);
    }
  }
});

test("las reservas gratuitas y las visitas opcionales no se confunden con la entrada general", () => {
  for (const id of ["british-museum", "science-museum"]) {
    assert.equal(ticketOffices[id]?.kind, "free");
    assert.match(ticketOffices[id]?.label ?? "", /gratuita/);
  }
  for (const id of ["eiffel", "san-pedro"]) {
    assert.equal(ticketOffices[id]?.kind, "optional");
    assert.equal(verified[id]?.price, 0);
  }
  assert.equal(ticketOffices.retiro, undefined);
});

test("horarios de temporada, festivos y cierres condicionan la visita", () => {
  const hours = (id: string, day?: string) =>
    openingOn(
      places.find((v) => v.id === id)!,
      day,
    );
  assert.deepEqual(hours("prado"), [600, 1140]);
  assert.deepEqual(hours("prado", "2026-12-24"), [600, 840]);
  assert.equal(hours("prado", "2026-12-25"), null);
  assert.deepEqual(hours("retiro", "2027-07-03"), [360, 1440]);
  assert.deepEqual(hours("retiro", "2027-11-03"), [360, 1320]);
  assert.equal(hours("louvre", "2027-01-05"), null);
  assert.deepEqual(hours("louvre", "2027-01-06"), [540, 1230]);
  assert.equal(hours("museos-vaticanos", "2027-01-06"), null);
  assert.deepEqual(hours("museos-vaticanos", "2027-01-07"), [480, 1170]);
  assert.deepEqual(hours("museos-vaticanos", "2027-01-09"), [480, 840]);
  assert.equal(hours("museos-vaticanos", "2027-01-10"), null);
  assert.deepEqual(hours("museos-vaticanos", "2027-03-21"), [540, 810]);
  assert.equal(hours("museos-vaticanos", "2027-03-28"), null);
  assert.equal(hours("jardines-vaticanos", "2027-05-01"), null);
  assert.equal(hours("jardines-vaticanos", "2027-05-03"), undefined);
  assert.equal(hours("museos-vaticanos", "2028-01-03"), undefined);
  assert.equal(hours("groeninge", "2027-02-20"), null);
  assert.equal(hours("copernico", "2027-01-11"), null);
  assert.equal(hours("murallas", "2026-12-25"), null);
  assert.equal(hours("plaza-mayor", "2026-12-25"), undefined);
  assert.equal(hours("prado", "2027-02-29"), undefined);
});
