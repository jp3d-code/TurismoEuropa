import { cities, places, openingOn, type Place } from "../data/catalog";
import { calendarError, type TravelCalendar } from "./calendar";
import { ticketCount } from "./tickets";
import {
  modes,
  kmBetween,
  paths,
  weight,
  comfortByMode,
  effort,
  exposure,
  resolveTransfer,
  type Transfer,
  type Edge,
  type Mode,
  type Factors,
} from "./graph";

export { modes, kmBetween, type Edge, type Mode };
export type Profile = "Económica" | "Equilibrada" | "Rápida" | "Cómoda";
export const profiles: Profile[] = [
  "Económica",
  "Equilibrada",
  "Rápida",
  "Cómoda",
];
export type Category =
  | "Transporte"
  | "Alojamiento"
  | "Alimentación"
  | "Entradas"
  | "Transporte urbano"
  | "Compras"
  | "Fondo de emergencia"
  | "Extras";
export const categories: Category[] = [
  "Transporte",
  "Alojamiento",
  "Alimentación",
  "Entradas",
  "Transporte urbano",
  "Compras",
  "Fondo de emergencia",
  "Extras",
];

export type Trip = {
  calendar?: TravelCalendar;
  tickets?: Record<string, number>;
  transfers?: Transfer[];
  route: string[];
  optional: string[];
  visits: string[];
  days: number;
  travelers: number;
  budget: number;
  modes: Mode[];
  profile: Profile;
  home: string;
  lodging: "Hostal" | "Hotel" | "Apartamento";
  food: "Ahorro" | "Mixta" | "Restaurante";
  sleep: number;
  pace: "Tranquilo" | "Normal" | "Intenso";
  shopping: number;
  extras: number;
  reserve: number;
  covered: Category[];
  weights: {
    economy: number;
    speed: number;
    comfort: number;
    destinations: number;
    tourism: number;
  };
};

export const defaults: Trip = {
  route: [],
  optional: [],
  visits: [],
  days: 7,
  travelers: 1,
  // Para viajes de varios días, cero indica que aún no se eligió un tope.
  budget: 0,
  modes: [...modes],
  profile: "Equilibrada",
  home: "",
  lodging: "Hostal",
  food: "Mixta",
  sleep: 8,
  pace: "Normal",
  shopping: 0,
  extras: 0,
  reserve: 8,
  covered: [],
  weights: {
    economy: 50,
    speed: 50,
    comfort: 50,
    destinations: 50,
    tourism: 50,
  },
};

export type Result = {
  profile: Profile;
  route: string[];
  /** legs[i] conecta route[i] y route[i+1], con posibles transbordos. */
  legs: Edge[][];
  costs: Record<Category, number>;
  total: number;
  perPerson: number;
  daily: number;
  km: number;
  travelHours: number;
  tourismHours: number;
  comfort: number;
  fatigue: number;
  risk: number;
  satisfaction: number;
  score: number;
  recommendedDays: number;
  daysByCity: number[];
  /** Viabilidad en la simulación. No valida reservas ni horarios reales. */
  feasible: boolean;
  reasons: string[];
  warnings: string[];
  savings: string[];
};

// El día turístico empieza a las 08:00. Aunque se duerma menos de ocho
// horas, las visitas, comidas y traslados deben terminar antes de medianoche.
export const travelWindow = (t: Trip) =>
  Math.min(810, 1290 - Math.round(t.sleep * 60));
export const visitCapacity = (t: Trip) =>
  Math.min(
    travelWindow(t),
    { Tranquilo: 360, Normal: 480, Intenso: 600 }[t.pace],
  );

const cityIndex = new Map(cities.map((c) => [c.id, c]));
const placeIndex = new Map(places.map((p) => [p.id, p]));
const city = (id: string) => cityIndex.get(id)!;
const sum = <T>(items: T[], metric: (item: T, i: number) => number) =>
  items.reduce((a, b, i) => a + metric(b, i), 0);
const round = (n: number) => Math.round(n * 100) / 100;
const unit = (n: number) => Math.max(0, Math.min(1, n));
const pct = (n: number) => Math.round(100 * unit(n));
const minutes = (leg: Edge[]) => sum(leg, (e) => e.total);
const price = (leg: Edge[]) => sum(leg, (e) => e.price);
const eur = (n: number) =>
  n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });

const tuning: Record<Profile, number[]> = {
  Económica: [0.79, 0.06, 0.04, 0.03, 0.08],
  Equilibrada: [0.29, 0.23, 0.15, 0.1, 0.23],
  Rápida: [0.03, 0.78, 0.03, 0.02, 0.14],
  Cómoda: [0.08, 0.1, 0.51, 0.13, 0.18],
};

function factors(t: Trip): Factors {
  const [a, b, c, d, l] = tuning[t.profile];
  const w = t.weights;
  const v = [
    t.covered.includes("Transporte") ? 0 : a * unit(w.economy / 100) * 2,
    b * unit(w.speed / 100) * 2,
    c * unit(w.comfort / 100) * 2,
    d,
    l * unit((w.tourism + w.destinations) / 200) * 2,
  ];
  const total = sum(v, (x) => x);
  return {
    cost: v[0] / total,
    time: v[1] / total,
    strain: v[2] / total,
    risk: v[3] / total,
    satisfaction: v[4] / total,
  };
}

export function connection(
  from: string,
  to: string,
  allowed: Mode[],
  profile: Profile = "Equilibrada",
  settings: Trip = defaults,
): Edge[] {
  const f = factors({ ...settings, profile });
  return (
    paths(from, allowed, f)
      .get(to)
      ?.map((e) => ({ ...e })) ?? []
  );
}

type Metric = (from: string, to: string) => number;

// Vecino más cercano. Los extremos, también en circuitos A…A, quedan fijos.
function greedy(route: string[], distance: Metric) {
  const next = route.slice(1, -1);
  const ordered = [route[0]];
  while (next.length) {
    const from = ordered.at(-1)!;
    let best = 0;
    for (let i = 1; i < next.length; i++) {
      if (distance(from, next[i]) < distance(from, next[best])) best = i;
    }
    ordered.push(...next.splice(best, 1));
  }
  ordered.push(route.at(-1)!);
  return ordered;
}

// Los enlaces sintéticos son simétricos. Solo cambian los dos cortes de cada inversión.
function twoOpt(route: string[], distance: Metric) {
  const result = [...route];
  for (let pass = 0; pass < result.length; pass++) {
    let changed = false;
    for (let i = 1; i < result.length - 2; i++) {
      for (let j = i + 1; j < result.length - 1; j++) {
        const [a, b, c, d] = [
          result[i - 1],
          result[i],
          result[j],
          result[j + 1],
        ];
        if (
          distance(a, c) + distance(b, d) + 1e-8 <
          distance(a, b) + distance(c, d)
        ) {
          result.splice(i, j - i + 1, ...result.slice(i, j + 1).reverse());
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return result;
}

function orders(t: Trip, route: string[], f: Factors) {
  if (route.length < 4) return [route];
  const trees = new Map<string, Map<string, Edge[]>>();
  const distance: Metric = (a, b) => {
    if (!trees.has(a)) trees.set(a, paths(a, t.modes, f));
    const links = trees.get(a)!.get(b);
    if (!links) return Infinity;
    return sum(links, (e) => weight(e, f));
  };
  const nearest = greedy(route, distance);
  const candidates = [
    route,
    nearest,
    twoOpt(nearest, distance),
    twoOpt(route, distance),
  ];
  return candidates.filter(
    (c, i) => candidates.findIndex((d) => d.join() === c.join()) === i,
  );
}

const cheapest: Factors = {
  cost: 1,
  time: 0,
  strain: 0,
  risk: 0,
  satisfaction: 0,
};
const fastest: Factors = {
  cost: 0,
  time: 1,
  strain: 0,
  risk: 0,
  satisfaction: 0,
};

function legFor(
  t: Trip,
  from: string,
  to: string,
  f: Factors,
  available: number,
) {
  const selected = t.transfers?.find(
    (choice) => choice.from === from && choice.to === to,
  );
  const fixed = selected && resolveTransfer(selected, t.modes);
  if (fixed && minutes(fixed) <= available) return fixed;
  // En el regreso, favorecer un enlace directo antes del día del vuelo.
  // La segunda pasada por presupuesto conserva la alternativa económica.
  if (t.calendar?.returnCity === to && f !== cheapest) {
    for (const mode of ["avión", "tren"] as const) {
      const direct = resolveTransfer(
        { from, to, hops: [{ to, mode }] },
        t.modes,
      );
      if (direct && minutes(direct) <= available) return direct;
    }
  }
  const wanted = paths(from, t.modes, f).get(to);
  if (!wanted) return [];
  if (minutes(wanted) <= available) return wanted;
  // Una ruta barata pero demasiado larga no descarta un trayecto más rápido.
  return paths(from, t.modes, fastest).get(to) ?? wanted;
}

type Stay = {
  id: string;
  arrival: number;
  visits: Place[];
  minimum: number;
  closed: Place[];
  target: number;
  days: number;
};

function distribute(
  t: Trip,
  route: string[],
  legs: Edge[][],
  open: number,
  cap: number,
) {
  const visits = [...new Set(t.visits)]
    .map((id) => placeIndex.get(id))
    .filter((p): p is Place => !!p);
  const stays = route.map((id, i) => {
    const arrival = i === 0 ? 0 : minutes(legs[i - 1]);
    const selected =
      route.indexOf(id) === i ? visits.filter((p) => p.city === id) : [];
    let minimum = 1;
    let remaining = cap;
    let cursor = 510 + arrival; // Día a las 08:00, desayuno de media hora.
    let lunch = false;
    const closed: Place[] = [];
    for (const p of selected) {
      const hours = openingOn(p);
      if (hours === null) {
        closed.push(p);
        continue;
      }
      // Probar el día actual y, si la llegada no deja hueco, un día completo.
      for (let day = 0; day < 2; day++) {
        if (!lunch && cursor >= 750) {
          cursor += 60;
          lunch = true;
        }
        const start = Math.max(cursor, hours?.[0] ?? 0);
        const end = start + p.minutes;
        const deadline = Math.min(
          hours?.[1] ?? 1440,
          510 + open + (lunch ? 60 : 0),
        );
        if (end <= deadline && p.minutes <= remaining) {
          cursor = end;
          remaining -= p.minutes;
          break;
        }
        if (day === 1) {
          if (p.minutes <= cap) closed.push(p);
          break;
        }
        minimum++;
        cursor = 510;
        lunch = false;
        remaining = cap;
      }
    }
    const cal = t.calendar;
    if (cal) {
      const start = i === 0 ? cal.startDays : 0;
      const finish = i === route.length - 1 ? cal.endDays : 0;
      // Work takes place locally. The transfer into the last city must
      // finish before its first commitment and before the flight day.
      if (start || finish) {
        const fullDays = !cal.freeFrom && selected.length ? minimum : 0;
        minimum = Math.max(
          minimum,
          start + finish + Math.max(Number(i > 0), fullDays),
        );
      }
      if (i === route.length - 1) minimum++;
    }
    const target = route.indexOf(id) === i ? city(id).days : 1;
    return {
      id,
      arrival,
      visits: selected,
      minimum,
      closed,
      target: Math.max(minimum, target),
      days: 0,
    };
  });
  if (!stays.length) return stays;
  // Asignar primero un día por parada, luego asegurar las visitas y repartir
  // el resto según el tiempo recomendado. Nunca generar fechas fuera del viaje.
  let left = t.days;
  for (const s of stays) {
    if (left > 0) {
      s.days++;
      left--;
    }
  }
  for (const s of stays) {
    const more = Math.min(left, s.minimum - s.days);
    s.days += more;
    left -= more;
  }
  // Los días sobrantes se aprovechan en las paradas turísticas. No alargar
  // una estancia por trabajo si hay otras ciudades a las que dedicar tiempo.
  const tourism = stays.filter(
    (_, i) =>
      !(i === 0 && t.calendar?.startDays) &&
      !(i === stays.length - 1 && t.calendar?.endDays),
  );
  while (left > 0) {
    const best = (tourism.length ? tourism : stays).reduce((a, b) =>
      a.target / a.days >= b.target / b.days ? a : b,
    );
    best.days++;
    left--;
  }
  return stays;
}

const foodFactor: Record<Trip["food"], number> = {
  Ahorro: 0.22,
  Mixta: 0.34,
  Restaurante: 0.56,
};

function expenses(
  t: Trip,
  stays: Stay[],
  travelCost: number,
  entrance: number,
) {
  const roomFactor = {
    Hostal: 0.46,
    Hotel: 0.88,
    Apartamento: 0.44 + 0.48 / t.travelers,
  };
  const lodging = sum(stays, (s, i) => {
    const nights = s.days - Number(i === stays.length - 1);
    return s.id === t.home
      ? 0
      : Math.max(0, nights) * city(s.id).daily * roomFactor[t.lodging];
  });
  const dailyBase = sum(
    stays,
    (s, i) =>
      city(s.id).daily *
      Math.max(0, s.days - Number(!!t.calendar && i === stays.length - 1)),
  );
  const pay = (category: Category, value: number) =>
    t.covered.includes(category) ? 0 : round(value);
  const costs: Record<Category, number> = {
    Transporte: pay("Transporte", travelCost * t.travelers),
    Alojamiento: pay("Alojamiento", lodging * t.travelers),
    Alimentación: pay(
      "Alimentación",
      dailyBase * foodFactor[t.food] * t.travelers,
    ),
    Entradas: pay("Entradas", entrance),
    "Transporte urbano": pay(
      "Transporte urbano",
      dailyBase * 0.08 * t.travelers,
    ),
    Compras: pay("Compras", t.shopping),
    "Fondo de emergencia": 0,
    Extras: pay("Extras", t.extras),
  };
  const subtotal = sum(categories, (k) => costs[k]);
  costs["Fondo de emergencia"] = pay(
    "Fondo de emergencia",
    (subtotal * t.reserve) / 100,
  );
  return { costs, total: round(subtotal + costs["Fondo de emergencia"]) };
}

// Estima ahorros por cambios independientes y vuelve a calcular la reserva.
function savingsFor(
  t: Trip,
  stays: Stay[],
  cost: number,
  entries: number,
  total: number,
) {
  const savings: string[] = [];
  const option = (title: string, patch: Partial<Trip>, fare = cost) => {
    const change = round(
      total - expenses({ ...t, ...patch }, stays, fare, entries).total,
    );
    if (change > 0) savings.push(title + " ahorra " + eur(change) + ".");
  };
  option("Elegir comidas de ahorro", { food: "Ahorro" });
  option("Dormir en hostales", { lodging: "Hostal" });
  option("Prescindir de compras", { shopping: 0 });
  option("Retirar los extras", { extras: 0 });
  const flexible = stays.find((s) => s.days > s.minimum);
  if (flexible) {
    const shortened = stays.map((s) =>
      s === flexible ? { ...s, days: s.days - 1 } : s,
    );
    const change = round(total - expenses(t, shortened, cost, entries).total);
    if (change > 0)
      savings.push(
        "Reducir un día en " +
          city(flexible.id).name +
          " ahorra " +
          eur(change) +
          ".",
      );
  }
  const cheaper = stays
    .slice(1)
    .map((s, i) => legFor(t, stays[i].id, s.id, cheapest, travelWindow(t)));
  if (
    cheaper.every(
      (leg, i) => leg.length && minutes(leg) <= stays[i + 1].arrival,
    )
  ) {
    option("Cambiar a enlaces de menor precio", {}, sum(cheaper, price));
  }
  return savings;
}

function evaluate(
  t: Trip,
  route: string[],
  f: Factors,
  links: Factors = f,
): Result {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const open = travelWindow(t);
  const cap = visitCapacity(t);
  const legs = route.slice(1).map((to, i) => {
    const from = route[i];
    const path = legFor(t, from, to, links, open);
    if (!path.length && from !== to) {
      reasons.push(
        "Sin conexión entre " +
          city(from).name +
          " y " +
          city(to).name +
          " con los transportes habilitados. El total es parcial.",
      );
    } else if (minutes(path) > open) {
      reasons.push(
        "El traslado a " +
          city(to).name +
          " supera en " +
          Math.ceil(minutes(path) - open) +
          " min el tiempo disponible tras comidas y descanso.",
      );
    }
    return path.map((e) => ({ ...e }));
  });
  if (!route.length) reasons.push("Añade una ciudad para empezar.");
  const stays = distribute(t, route, legs, open, cap);
  if (t.calendar) {
    const cal = t.calendar;
    const error = calendarError(t.days, cal);
    if (error) reasons.push(error);
    if (cal.startCity && route[0] !== cal.startCity)
      reasons.push(
        "El recorrido debe salir de " + city(cal.startCity).name + ".",
      );
    if (cal.returnCity && route.at(-1) !== cal.returnCity)
      reasons.push(
        "El recorrido debe terminar en " +
          city(cal.returnCity).name +
          " para el vuelo de regreso.",
      );
  }
  const minimum = sum(stays, (s) => s.minimum);
  if (minimum > t.days)
    reasons.push(
      "Faltan " +
        (minimum - t.days) +
        (t.calendar
          ? " día(s) para respetar los compromisos y llegar antes del vuelo."
          : " día(s) para incluir los traslados y las visitas."),
    );
  for (const s of stays) {
    for (const p of s.closed)
      reasons.push(
        "La visita a " + p.name + " no cabe en su horario de apertura.",
      );
  }
  const selected = stays.flatMap((s) => s.visits);
  for (const p of selected) {
    if (p.minutes > cap)
      reasons.push(
        p.name +
          " supera el tiempo diario de visita. Prueba un ritmo más intenso.",
      );
    if (!t.covered.includes("Entradas") && p.price == null) {
      if (p.estimate == null)
        reasons.push("Falta la tarifa de " + p.name + ". El total es parcial.");
      else
        warnings.push(
          "Entrada estimada de " + p.name + ". Confirma la tarifa general.",
        );
    }
  }
  if (selected.length)
    warnings.push("Comprueba aperturas y reservas antes de viajar.");
  const removed = [...new Set(t.route)].filter((id) => !route.includes(id));
  if (removed.length)
    warnings.push(
      "Se omiten destinos opcionales y sus visitas: " +
        removed.map((id) => city(id).name).join(", ") +
        ".",
    );
  const entries = sum(
    selected.filter((p) => p.price != null || p.estimate != null),
    (p) => (p.price ?? p.estimate!) * ticketCount(t, p.id),
  );
  const fare = sum(legs, price);
  const { total, costs } = expenses(t, stays, fare, entries);
  if (t.budget > 0 && total > t.budget)
    reasons.push(
      "Faltan " + eur(total - t.budget) + " en el presupuesto del grupo.",
    );
  const edges = legs.flat();
  const travel = sum(legs, minutes);
  const unrestricted = sum(stays, (s) =>
    s.days === 0
      ? 0
      : cap * (s.days - 1) + Math.min(cap, Math.max(0, open - s.arrival)),
  );
  const tourism = t.calendar
    ? Math.max(
        0,
        unrestricted -
          cap -
          (t.calendar.startDays + t.calendar.endDays) *
            (cap -
              (t.calendar.freeFrom
                ? Math.min(cap, Math.max(0, 1200 - t.calendar.freeFrom))
                : 0)),
      )
    : unrestricted;
  const transfers = edges.length - legs.filter((l) => l.length).length;
  const comfort = edges.length
    ? pct(
        (sum(edges, (e) => e.total * comfortByMode[e.mode]) / travel -
          transfers * 3) /
          100,
      )
    : 100;
  const fatigue = pct(
    (sum(edges, effort) + transfers * 0.5) / (t.days * 5) +
      Math.max(0, 8 - t.sleep) * 0.055,
  );
  const tight =
    sum(stays, (s) => Math.max(0, s.target - s.days)) /
    Math.max(
      1,
      sum(stays, (s) => s.target),
    );
  const risk = pct(
    sum(edges, exposure) / (t.days * 2) + tight * 0.35 + transfers * 0.05,
  );
  const coverage = new Set(route).size / Math.max(1, new Set(t.route).size);
  const leisure = (1 - tight) * 0.5 + (tourism / (cap * t.days)) * 0.5;
  const w = t.weights;
  const satisfaction = pct(
    (coverage * w.destinations + leisure * w.tourism) /
      Math.max(1, w.tourism + w.destinations),
  );
  const score =
    f.cost *
      (t.budget
        ? unit(total / t.budget)
        : total / (total + 100 * t.days * t.travelers)) +
    f.time * unit(travel / (open * t.days)) +
    (f.strain * fatigue) / 100 +
    (f.risk * risk) / 100 -
    (f.satisfaction * satisfaction) / 100;
  return {
    profile: t.profile,
    route: [...route],
    legs,
    costs,
    total,
    perPerson: round(total / t.travelers),
    daily: round(total / t.days),
    km: sum(edges, (e) => e.km),
    travelHours: round(travel / 60),
    tourismHours: round(tourism / 60),
    comfort,
    fatigue,
    risk,
    satisfaction,
    score,
    recommendedDays: sum(stays, (s) => s.target),
    daysByCity: stays.map((s) => s.days),
    feasible: reasons.length === 0,
    reasons,
    warnings,
    savings:
      t.budget && total > t.budget
        ? savingsFor(t, stays, fare, entries, total)
        : [],
  };
}

// Siempre se preservan los extremos. Probar descartes individuales y, como
// último candidato, conservar únicamente el núcleo obligatorio.
function subsets(t: Trip) {
  const required = t.route.filter(
    (id, i) => i === 0 || i === t.route.length - 1 || !t.optional.includes(id),
  );
  const options = [...new Set(t.route.filter((id) => !required.includes(id)))];
  return [
    t.route,
    ...options.map((id) => t.route.filter((x) => x !== id)),
    ...(options.length > 1 ? [required] : []),
  ];
}

function rank(a: Result, b: Result) {
  if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
  if (!a.feasible)
    return a.reasons.length - b.reasons.length || a.total - b.total;
  return a.score - b.score;
}

function signature(r: Result) {
  return (
    r.route.join(",") +
    "|" +
    r.legs
      .flat()
      .map((e) => e.to + "-" + e.mode)
      .join("/")
  );
}

function candidates(t: Trip, optimize: boolean) {
  const f = factors(t);
  const results = new Map<string, Result>();
  for (const subset of optimize ? subsets(t) : [t.route]) {
    for (const route of optimize ? orders(t, subset, f) : [subset]) {
      const value = evaluate(t, route, f);
      if (t.budget && value.total > t.budget) {
        const cheaper = evaluate(t, route, f, cheapest);
        results.set(signature(cheaper), cheaper);
      }
      results.set(signature(value), value);
    }
  }
  return [...results.values()].sort(rank);
}

export function calculate(t: Trip, optimize = false): Result {
  return candidates(t, optimize)[0];
}

export function alternatives(t: Trip): Result[] {
  if (t.route.length < 2) return [];
  const list: Result[] = [];
  const unique = new Set<string>();
  for (const profile of profiles) {
    const best = candidates({ ...t, profile }, true).find(
      (r) => r.feasible && !unique.has(signature(r)),
    );
    if (best) {
      unique.add(signature(best));
      list.push(best);
    }
  }
  return list;
}
