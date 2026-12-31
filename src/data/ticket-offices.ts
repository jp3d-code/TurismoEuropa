export type TicketOffice = {
  url: string;
  /** La reserva gratuita y los extras opcionales no cambian el precio de la visita base. */
  kind: "purchase" | "free" | "optional";
  label?: string;
  checked: string;
};

function office(
  url: string,
  kind: TicketOffice["kind"] = "purchase",
  label?: string,
): TicketOffice {
  return { url, kind, label, checked: "2026-12-31" };
}

// Solo venta o reserva enlazada por la sede. La fuente informativa de cada
// lugar y las condiciones de las visitas presenciales viven en verified.ts.
export const ticketOffices: Partial<Record<string, TicketOffice>> = {
  eiffel: office(
    "https://ticket.toureiffel.paris/es",
    "optional",
    "Entradas oficiales para subir",
  ),
  coliseo: office(
    "https://ticketing.colosseo.it/es/eventi/24h-colosseo-foro-romano-palatino/",
  ),
  "sagrada-familia": office(
    "https://tickets.sagradafamilia.org/es/1-individual/4375-sagrada-familia",
  ),
  prado: office("https://entradas.museodelprado.es/"),
  "camp-nou": office(
    "https://www.fcbarcelona.es/es/entradas/camp-nou-experience/visitas-museo-barca",
  ),
  alcazar: office("https://alcazardesevilla.infoticketing.com/es"),
  "museo-ciencias": office(
    "https://tickets.cac.es/internetCAC/?language=es-419",
  ),
  oceanario: office("https://tickets.oceanario.pt/"),
  lello: office("https://tickets.livrarialello.pt/"),
  louvre: office("https://ticket.louvre.fr/es"),
  confluences: office(
    "https://billetterie.museedesconfluences.fr/detail-activite/billet-expositions",
  ),
  matisse: office(
    "https://billetterie-museesnice.tickeasy.com/fr-FR/musee?site=2316454206350400007",
  ),
  "british-museum": office(
    "https://www.britishmuseum.org/visit",
    "free",
    "Reservar entrada gratuita",
  ),
  "science-museum": office(
    "https://tickets.sciencemuseum.org.uk/",
    "free",
    "Reservar entrada gratuita",
  ),
  wembley: office(
    "https://bookings.wembleytours.com/stadiumtours/booking/wembley-guided-stadium-tours.htm",
  ),
  "castillo-edimburgo": office(
    "https://www.edinburghcastle.scot/plan-your-visit/tickets/",
  ),
  "museos-vaticanos": office(
    "https://tickets.museivaticani.va/home/calendar/visit/MV-Biglietti/1",
  ),
  "jardines-vaticanos": office(
    "https://tickets.museivaticani.va/home/calendar/visit/VaticanCityTour/1",
    "purchase",
    "Reservar visita a los jardines",
  ),
  "san-pedro": office(
    "https://www.basilicasanpietro.va/es/products",
    "optional",
    "Reserva opcional de pago",
  ),
  "san-siro": office("https://tickets.sansirostadium.com/en/"),
  "da-vinci": office("https://www.museoscienza.org/it/acquista-online"),
  "palacio-ducal": office("https://muve.vivaticket.it/"),
  uffizi: office("https://tickets.uffizi.it/"),
  mann: office(
    "https://tickets.museoarcheologiconapoli.it/catalog/4D055402-7632-B083-0D75-019DAAA891F2",
  ),
  technikmuseum: office("https://tickets.technikmuseum.berlin/"),
  "deutsches-museum": office(
    "https://tickets.deutsches-museum.de/Event/Kachel/deutsches-museum-muenchen/26247",
  ),
  allianz: office("https://tickets-allianz-arena-museum.fcbayern.com/"),
  stadel: office("https://www.staedelmuseum.de/static/tickets/"),
  rijksmuseum: office("https://www.rijksmuseum.nl/en/tickets"),
  maritiem: office("https://tickets.maritiemmuseum.nl/en/tickets"),
  atomium: office("https://atomium.be/tickets"),
  groeninge: office(
    "https://www.museabrugge.be/en/tickets-inline?offers=MTM3MSwgMTEyMSwgMjM5NzQ%3D",
  ),
  kunsthaus: office("https://tickets.kunsthaus.ch/en/home"),
  "croix-rouge": office("https://shop.redcrossmuseum.ch/en-GB/home"),
  schonbrunn: office(
    "https://www.imperialtickets.com/en/schoenbrunn-palace/state-apartments-ticket/62?_locale=en",
  ),
  mozart: office("https://shop.mozarteum.at/en"),
  "castillo-praga": office(
    "https://www.hrad.cz/en/prague-castle-for-visitors/tickets",
    "purchase",
    "Ver taquillas y venta autorizada",
  ),
  szechenyi: office("https://tickets.szechenyibath.hu/"),
  copernico: office("https://bilety.kopernik.org.pl/en/login"),
  collegium: office("https://bilety.uj.edu.pl/"),
  tivoli: office("https://www.tivoli.dk/en/shop/entrance-and-ride-pass"),
  vasa: office("https://www.vasamuseet.se/en/visit/buy-ticket"),
  fram: office(
    "https://booking.duell.no/komiteen-til-bevarelse-polarskipet-fram-frammuseet/inngangsbilletter/event/inngangsbillett",
  ),
  ateneum: office(
    "https://ateneum.fi/en/opening-hours-and-tickets/#tickets",
    "purchase",
    "Ver entradas del Ateneum",
  ),
  acropolis: office(
    "https://tickets.hh.gr/en/venues/acropolis-of-athens-tickets",
  ),
  murallas: office("https://shop.citywallsdubrovnik.hr/en/webshop"),
  kilmainham: office(
    "https://kilmainhamgaol.admit-one.eu/index.php?ev=TOUR&language=ENG&p=calendar&s=OPW_KILM",
  ),
};
