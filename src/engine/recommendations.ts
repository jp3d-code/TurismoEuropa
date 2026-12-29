import { places } from "../data/catalog";
import { addDate, city, place, withTrip, type Plan } from "../models/plan";
import { limit } from "./outing";
import { simulate, type Simulation } from "./schedule";

const cents = (n: number) => Math.round(n * 100) / 100;
export const budgetLimit = (p: Plan) =>
  p.mode === "study" ? limit(p.s) : p.t.budget || Infinity;

export function destinations(p: Plan) {
  return [
    ...new Set(
      p.mode === "study"
        ? [...p.t.visits.map((id) => place(id).city), p.s.base]
        : p.t.route,
    ),
  ];
}

// Cada opción se compara por separado con el mismo plan. El precio de la
// entrada por sí solo no incluye al grupo, los traslados ni el fondo.
export function visitIdeas(
  p: Plan,
  sim: Simulation,
  id: string,
  saved: string[] = [],
) {
  const budget = budgetLimit(p);
  if (
    sim.total > budget ||
    !destinations(p).includes(id) ||
    p.t.visits.length >= 200
  )
    return [];
  const route = p.t.route.includes(id) ? p.t.route : [...p.t.route, id];
  if (route.length > 42) return [];
  return places
    .filter((v) => v.city === id && !p.t.visits.includes(v.id))
    .flatMap((v) => {
      const candidate = withTrip(p, { route, visits: [...p.t.visits, v.id] });
      const next = simulate(candidate);
      const visit = next.items.find((a) => a.pid === v.id);
      if (
        !visit ||
        next.issues.length ||
        next.total > budget ||
        (p.mode === "study" && !next.o.compatible)
      )
        return [];
      return [
        {
          v,
          candidate,
          visit,
          extra: cents(next.total - sim.total),
          left: cents(budget - next.total),
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(saved.includes(b.v.id)) - Number(saved.includes(a.v.id)) ||
        a.extra - b.extra ||
        Number(a.v.price == null) - Number(b.v.price == null) ||
        a.visit.duration - b.visit.duration,
    );
}

export function stayIdea(p: Plan, sim: Simulation, id: string) {
  const rooms = sim.costs.Alojamiento;
  if (
    !rooms ||
    !Number.isFinite(budgetLimit(p)) ||
    p.t.covered.includes("Alojamiento") ||
    (p.mode === "study"
      ? sim.o.unknown
      : sim.r.reasons.some((reason) => reason.includes("parcial")))
  )
    return null;
  const nights = sim.items.filter(
    (a) => a.kind === "descanso" && a.cityId === id && a.price > 0,
  );
  if (!nights.length) return null;
  const here = nights.reduce((sum, night) => sum + night.price, 0);
  const reserve = p.t.covered.includes("Fondo de emergencia") ? 0 : p.t.reserve;
  const other = cents(sim.total - sim.costs["Fondo de emergencia"] - rooms);
  // Repartir el saldo en proporción al costo previsto evita gastarlo entero
  // en cada destino. El tope por noche se redondea hacia abajo.
  // El fondo de la simulación se redondea al céntimo. Comprueba si el
  // siguiente céntimo también cabe al aplicar ese mismo redondeo.
  const budget = budgetLimit(p);
  const floor = Math.floor((budget * 100) / (1 + reserve / 100)) / 100;
  const next = cents(floor + 0.01);
  const maxSubtotal =
    cents(next + cents((next * reserve) / 100)) <= budget ? next : floor;
  const available = Math.max(0, cents(maxSubtotal - other));
  const ceiling =
    Math.floor((available * 100 * here) / rooms / nights.length + 1e-7) / 100;
  const average = cents(here / nights.length);
  const consecutive = nights.every((a, i) => a.day === nights[0].day + i);
  const checkin = consecutive ? addDate(p.date, nights[0].day - 1) : "";
  return { ceiling, average, count: nights.length, checkin };
}

// Solo se comparte el destino, el tamaño del grupo y, si se conocen,
// las fechas de una estancia continua. El presupuesto se queda en la app.
export function hotelSearch(
  id: string,
  travelers: number,
  checkin: string,
  nights: number,
) {
  const c = city(id);
  const query = new URLSearchParams({
    ss: c.name + ", " + c.country,
    group_adults: String(travelers),
  });
  if (checkin && new Date(checkin + "T23:59:59") >= new Date()) {
    query.set("checkin", checkin);
    query.set("checkout", addDate(checkin, nights));
  }
  return "https://www.booking.com/searchresults.es.html?" + query;
}
