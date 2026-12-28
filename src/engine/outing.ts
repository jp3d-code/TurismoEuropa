import { openingOn, type Place } from "../data/catalog";
import { ticketCount } from "./tickets";
import {
  city,
  place,
  clock,
  addDate,
  type Plan,
  type Study,
} from "../models/plan";
import {
  connection,
  kmBetween,
  type Category,
  type Edge,
  categories,
} from "./trip";

export const limit = (s: Study) =>
  Math.max(0, s.cap - (s.period === "Mensual" ? s.spent : 0));
export function departure(s: Study) {
  const base = city(s.base);
  if (s.point === "Mapa" && s.coords)
    return { ...s.coords, name: "Punto del mapa" };
  return s.point === "Centro"
    ? { lat: base.lat, lng: base.lng, name: "Centro de " + base.name }
    : { lat: base.stationLat, lng: base.stationLng, name: base.station };
}
export interface Stop {
  title: string;
  start: number;
  duration: number;
  price: number;
  kind: string;
  pid?: string;
  cityId?: string;
}
export function outing(p: Plan, items: Place[] = p.t.visits.map(place)) {
  const { s, t } = p;
  const origin = departure(s);
  const costs = Object.fromEntries(categories.map((k) => [k, 0])) as Record<
    Category,
    number
  >;
  const stops: Stop[] = [],
    pending: string[] = [],
    errors: string[] = [];
  const charge = (kind: Category, n: number, quantity = t.travelers) =>
    t.covered.includes(kind) ? 0 : n * quantity;
  let needsTransit = false;
  let now = s.start,
    km = 0,
    transit = 0,
    cityId = s.base,
    pt = origin as { lat: number; lng: number },
    unknown = false;
  const legs: Edge[][] = [];
  function add(
    kind: string,
    title: string,
    duration: number,
    price = 0,
    pid?: string,
  ) {
    if (duration > 0)
      stops.push({
        kind,
        title,
        start: now,
        duration,
        price,
        pid,
        ...(kind === "descanso" && { cityId }),
      });
    now += duration;
  }
  function local(to: typeof pt, label: string) {
    const d = kmBetween(pt, to) * 1.23;
    pt = to;
    if (d < 0.03) return;
    const foot = s.local === "A pie" || d < 0.7;
    if (!foot) needsTransit = true;
    const dur = foot ? Math.ceil(d * 13) : Math.ceil(9 + d * 3.5);
    const cost = charge("Transporte urbano", foot ? 0 : 1.8);
    add(
      "trayecto",
      (foot ? "A pie" : "Transporte público") + " · " + label,
      dur,
      cost,
    );
    km += d;
    transit += dur;
    costs["Transporte urbano"] += cost;
  }
  function travel(to: string) {
    if (to === cityId) return;
    const a = city(cityId),
      b = city(to);
    local({ lat: a.stationLat, lng: a.stationLng }, a.station);
    const edges = connection(cityId, to, t.modes, t.profile, t);
    if (!edges.length) {
      unknown = true;
      errors.push("Sin transporte habilitado entre " + a.name + " y " + b.name);
      return;
    }
    legs.push(edges);
    for (const e of edges) {
      const cost = charge("Transporte", e.price);
      add(
        "trayecto",
        city(e.from).name + " → " + city(e.to).name + " · " + e.mode,
        e.total,
        cost,
      );
      costs.Transporte += cost;
      transit += e.total;
      km += e.km;
    }
    pt = { lat: b.stationLat, lng: b.stationLng };
    cityId = to;
  }
  function rest() {
    const nights = Math.floor(now / 1440);
    const till = (Math.floor(now / 1440) + 1) * 1440 + 480;
    const factor = {
      Hostal: 0.46,
      Hotel: 0.88,
      Apartamento: 0.44 + 0.48 / t.travelers,
    }[t.lodging];
    const cost = charge(
      "Alojamiento",
      cityId === s.base && s.included
        ? 0
        : Math.round(city(cityId).daily * factor),
    );
    if (nights < s.nights) {
      const gap = till - now - t.sleep * 60;
      if (gap > 0) add("libre", "Tiempo libre en " + city(cityId).name, gap);
      costs.Alojamiento += cost;
      add(
        "descanso",
        "Alojamiento · " + city(cityId).name,
        Math.max(t.sleep * 60, till - now),
        cost,
      );
    }
  }
  for (const [index, v] of items.entries()) {
    travel(v.city);
    local(v, v.name);
    if (s.nights && now % 1440 >= 1290) rest();
    const hours = openingOn(v, addDate(p.date, Math.floor(now / 1440)));
    if (hours === null) errors.push(v.name + " está cerrado ese día.");
    else if (hours) {
      const [open, close] = hours;
      if (now % 1440 < open)
        add("espera", "Esperar apertura", open - (now % 1440));
      if ((now % 1440) + v.minutes > close)
        errors.push(v.name + " cierra antes de terminar la visita.");
    } else pending.push("Horario de " + v.name);
    if (v.price == null && !t.covered.includes("Entradas"))
      pending.push("Tarifa de " + v.name);
    if (
      !v.booking ||
      !/^no\b|^sin reserva|^(entrada|acceso) libre/i.test(v.booking)
    )
      pending.push("Reserva de " + v.name);
    const price = v.price ?? v.estimate;
    if (price == null && !t.covered.includes("Entradas")) unknown = true;
    const cost = charge("Entradas", price ?? 0, ticketCount(t, v.id));
    add("visita", v.name, v.minutes, cost, v.id);
    costs.Entradas += cost;
    if (!index)
      for (let j = 0; j < s.meals; j++) {
        if (j && s.nights && j % 2 === 0) rest();
        else if (j % 2 === 1 && s.nights && now % 1440 < 1140)
          add(
            "libre",
            "Tiempo libre en " + city(cityId).name,
            1140 - (now % 1440),
          );
        const food = charge(
          "Alimentación",
          t.food === "Ahorro" ? 6 : t.food === "Mixta" ? 10 : 16,
        );
        costs.Alimentación += food;
        add("comida", "Comida " + (j + 1), 45, food);
      }
  }
  if (items.length) {
    if (s.nights && now < 1440) rest();
    if (s.nights === 2 && now < 2880) {
      add("libre", "Tiempo libre", 480);
      rest();
    }
    travel(s.base);
    local(origin, "Regreso a " + origin.name);
    costs.Compras = t.covered.includes("Compras") ? 0 : t.shopping;
    costs.Extras = t.covered.includes("Extras") ? 0 : t.extras;
    costs["Fondo de emergencia"] = charge(
      "Fondo de emergencia",
      Math.round(Object.values(costs).reduce((a, b) => a + b, 0) * t.reserve) /
        100 /
        t.travelers,
    );
  }
  const total =
    Math.round(Object.values(costs).reduce((a, b) => a + b, 0) * 100) / 100;
  const deadline = s.end + s.nights * 1440 - s.margin;
  const late = Math.max(0, now - deadline),
    over = Math.max(0, total - limit(s));
  if (late) errors.push("Faltan " + late + " min para volver con margen.");
  if (over > 0.001)
    errors.push("Faltan " + over.toFixed(2) + " € para esta salida.");
  if (
    s.classes.some(
      (c) =>
        s.start < c.end + (c.day - 1) * 1440 &&
        now + s.margin > c.start + (c.day - 1) * 1440,
    )
  )
    errors.push("La salida o el margen coincide con una clase o reunión.");
  if (unknown) pending.push("Total incompleto");
  if (legs.length || needsTransit)
    pending.push("Horarios y tarifas de transporte");
  if (s.meals || s.nights) pending.push("Comidas o alojamiento");
  if (items.length && s.margin) add("margen", "Margen de regreso", s.margin);
  const back = now - (items.length ? s.margin : 0);
  const compatible = !!items.length && !errors.length && !unknown;
  return {
    costs,
    legs,
    km,
    transit,
    stops,
    pending: [...new Set(pending)],
    errors: [...new Set(errors)],
    total,
    unknown,
    back,
    late,
    over,
    deadline,
    compatible,
    confirmed: compatible && !pending.length,
    explanation: items.length
      ? "Desde " +
        origin.name +
        ", " +
        transit +
        " min en traslados y " +
        items.reduce((a, b) => a + b.minutes, 0) +
        " min de visita. Regreso a las " +
        clock(back) +
        "."
      : "",
  };
}
export type Outing = ReturnType<typeof outing>;
