import type { Edge, Mode } from "../engine/graph";

type Source = { name: string; url: string; verifiedRoute: boolean };
type Leg = Pick<Edge, "from" | "to" | "mode">;

// Solo se generan enlaces para los pares y sentidos revisados en el portal
// oficial. La página acredita el corredor, no un servicio directo, una
// tarifa, un horario o disponibilidad en las fechas elegidas.
const sources = new Map<string, Source>();
const key = (mode: Mode, from: string, to: string) =>
  [mode, from, to].join("/");

function register(
  mode: Mode,
  name: string,
  pairs: string[],
  url: (from: string, to: string) => string,
  verifiedRoute = true,
) {
  for (const pair of pairs) {
    const [a, b] = pair.split("-");
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      sources.set(key(mode, from, to), {
        name,
        url: url(from, to),
        verifiedRoute,
      });
    }
  }
}

const title = (id: string) => id[0].toUpperCase() + id.slice(1);
register(
  "avión",
  "Iberia",
  [
    "madrid-barcelona",
    "madrid-paris",
    "madrid-roma",
    "madrid-amsterdam",
    "madrid-lisboa",
    "madrid-atenas",
    "madrid-milan",
    "madrid-berlin",
    "madrid-londres",
    "madrid-bruselas",
    "madrid-venecia",
    "madrid-oporto",
    "madrid-praga",
    "madrid-viena",
    "madrid-munich",
  ],
  (a, b) =>
    "https://www.iberia.com/es/vuelos-baratos/" +
    title(a) +
    "-" +
    title(b) +
    "/",
);

register(
  "avión",
  "Vueling",
  [
    "paris-roma",
    "paris-valencia",
    "paris-venecia",
    "barcelona-paris",
    "barcelona-roma",
    "barcelona-amsterdam",
    "barcelona-lisboa",
    "barcelona-londres",
    "barcelona-atenas",
    "barcelona-milan",
    "barcelona-venecia",
    "barcelona-berlin",
    "barcelona-bruselas",
    "barcelona-oporto",
    "barcelona-sevilla",
    "barcelona-viena",
    "barcelona-praga",
    "barcelona-florencia",
    "barcelona-lyon",
  ],
  (a, b) => "https://www.vueling.com/es/vuelos-baratos-de-" + a + "-a-" + b,
);

register(
  "avión",
  "TAP Air Portugal",
  [
    "lisboa-paris",
    "lisboa-roma",
    "lisboa-amsterdam",
    "lisboa-valencia",
    "lisboa-atenas",
  ],
  (a, b) => "https://www.flytap.com/es_es/vuelos-desde-" + a + "-a-" + b,
);

const aegean: Record<string, string> = {
  paris: "parís",
  milan: "milán",
  berlin: "berlín",
};
register(
  "avión",
  "AEGEAN",
  [
    "atenas-paris",
    "atenas-roma",
    "atenas-valencia",
    "atenas-milan",
    "atenas-viena",
    "atenas-berlin",
  ],
  (a, b) =>
    "https://flights.aegeanair.com/es/vuelos-desde-" +
    encodeURIComponent(aegean[a] ?? a) +
    "-a-" +
    encodeURIComponent(aegean[b] ?? b),
);

const klm: Record<string, [string, string]> = {
  amsterdam: ["nl", "amsterdam"],
  roma: ["it", "rome"],
  paris: ["fr", "paris"],
  venecia: ["it", "venice"],
  atenas: ["gr", "athens"],
  valencia: ["es", "valenca-vlc"],
};
register(
  "avión",
  "KLM",
  [
    "amsterdam-roma",
    "amsterdam-paris",
    "amsterdam-venecia",
    "amsterdam-atenas",
    "amsterdam-valencia",
  ],
  (a, b) => {
    const [country, departure] = klm[a];
    return (
      "https://www.klm." +
      country +
      "/en-" +
      country +
      "/flights-from-" +
      departure +
      "-to-" +
      klm[b][1]
    );
  },
);

register(
  "tren",
  "Renfe",
  [
    "madrid-barcelona",
    "madrid-valencia",
    "valencia-barcelona",
    "madrid-sevilla",
    "barcelona-sevilla",
    "sevilla-valencia",
  ],
  (a, b) => "https://www.renfe.com/es/es/inspirate/rutas/" + a + "-" + b,
);
register(
  "tren",
  "SNCF Connect",
  [
    "barcelona-paris",
    "barcelona-lyon",
    "paris-lyon",
    "paris-niza",
    "paris-bruselas",
    "paris-amsterdam",
    "paris-londres",
    "paris-ginebra",
    "paris-zurich",
    "lyon-niza",
    "bruselas-amsterdam",
    "londres-amsterdam",
    "londres-bruselas",
    "paris-milan",
    "paris-berlin",
    "paris-munich",
    "lyon-ginebra",
  ],
  (a, b) => "https://www.sncf-connect.com/es-es/tren/horarios/" + a + "/" + b,
);

const italo: Record<string, string> = {
  roma: "rome",
  napoles: "naples",
  venecia: "venice",
  florencia: "florence",
  milan: "milan",
};
register(
  "tren",
  "Italo",
  [
    "roma-venecia",
    "roma-milan",
    "roma-florencia",
    "roma-napoles",
    "florencia-venecia",
    "florencia-milan",
    "venecia-milan",
    "florencia-napoles",
    "venecia-napoles",
    "milan-napoles",
  ],
  (a, b) =>
    "https://www.italotreno.com/en/destinations-timetable/" +
    italo[a] +
    "-" +
    italo[b] +
    "-tickets",
);

const db: Record<string, string> = { munich: "muenchen", viena: "wien" };
register(
  "tren",
  "Deutsche Bahn",
  ["berlin-munich", "berlin-frankfurt", "munich-frankfurt", "munich-viena"],
  (a, b) =>
    "https://www.bahn.de/reisen/view/verbindung/" +
    (db[a] ?? a) +
    "/" +
    (db[b] ?? b) +
    ".shtml",
);

const oebb =
  "https://www.oebb.at/en/reiseplanung-services/oebb-zugverbindungen/";
register(
  "tren",
  "ÖBB",
  ["viena-praga", "viena-budapest", "viena-salzburgo"],
  (a, b) => {
    const other = a === "viena" ? b : a;
    return (
      oebb +
      (other === "salzburgo"
        ? "zugverbindungen-oesterreich/weststrecke/wien-salzburg"
        : "zugverbindungen-europa/" + (other === "praga" ? "prag" : "budapest"))
    );
  },
);

register(
  "autobús",
  "Alsa",
  ["madrid-barcelona", "valencia-barcelona"],
  (a, b) => "https://www.alsa.es/es/ruta/" + a + "-" + b,
);
register(
  "autobús",
  "FlixBus",
  [
    "madrid-lisboa",
    "madrid-oporto",
    "sevilla-lisboa",
    "lisboa-oporto",
    "barcelona-paris",
    "barcelona-lyon",
    "paris-lyon",
    "lyon-niza",
    "paris-bruselas",
    "bruselas-amsterdam",
    "paris-amsterdam",
    "roma-florencia",
    "florencia-venecia",
    "roma-venecia",
    "roma-milan",
    "milan-venecia",
    "roma-napoles",
    "praga-viena",
    "viena-budapest",
    "praga-budapest",
    "berlin-praga",
    "berlin-munich",
    "bruselas-brujas",
    "lyon-ginebra",
    "bruselas-londres",
    "paris-londres",
    "niza-milan",
    "niza-barcelona",
    "paris-niza",
    "paris-ginebra",
    "paris-zurich",
    "munich-viena",
    "zurich-milan",
    "milan-florencia",
  ],
  (a, b) => "https://www.flixbus.es/rutas/" + a + "-" + b,
);

register(
  "ferry",
  "Tallink Silja",
  ["estocolmo-helsinki"],
  () => "https://www.tallink.com/travelling/one-way/stockholm-helsinki-ferry",
);
register(
  "ferry",
  "Go Nordic Cruiseline",
  ["oslo-copenhague"],
  () => "https://www.gonordiccruiseline.com/",
);

// Buscadores oficiales sin página del recorrido en el sentido indicado.
register(
  "autobús",
  "Avanza",
  ["madrid-valencia"],
  () => "https://www.avanzabus.com/",
  false,
);
register(
  "tren",
  "Comboios de Portugal",
  ["lisboa-oporto"],
  () => "https://cp.pt/pt",
  false,
);
register(
  "tren",
  "SNCB",
  ["bruselas-brujas"],
  () => "https://www.belgiantrain.be/en",
  false,
);
register(
  "tren",
  "NS",
  ["amsterdam-rotterdam"],
  () => "https://www.ns.nl/en",
  false,
);
register(
  "tren",
  "SBB",
  ["zurich-ginebra"],
  () => "https://www.sbb.ch/en",
  false,
);
register(
  "tren",
  "LNER",
  ["londres-edimburgo"],
  () => "https://www.lner.co.uk/",
  false,
);
register(
  "tren",
  "Deutsche Bahn",
  [
    "praga-berlin",
    "praga-munich",
    "berlin-viena",
    "berlin-amsterdam",
    "frankfurt-amsterdam",
    "berlin-varsovia",
    "frankfurt-paris",
    "frankfurt-zurich",
    "munich-zurich",
    "munich-salzburgo",
  ],
  () => "https://int.bahn.de/es",
  false,
);
register(
  "tren",
  "ÖBB",
  ["viena-zurich", "salzburgo-budapest", "viena-venecia", "viena-zagreb"],
  () => "https://www.oebb.at/en/",
  false,
);
register(
  "tren",
  "České dráhy",
  ["praga-budapest"],
  () => "https://www.cd.cz/en/",
  false,
);

export function operatorFor({ from, to, mode }: Leg): Source | undefined {
  return sources.get(key(mode, from, to));
}
