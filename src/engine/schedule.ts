import { places, openingOn, type Place } from "../data/catalog";
import {
  city,
  place,
  fmt,
  addDate,
  type Plan,
  type Edit,
} from "../models/plan";
import {
  calculate,
  visitCapacity,
  travelWindow,
  type Result,
  type Category,
} from "./trip";
import { outing, limit, type Outing } from "./outing";

export type Activity = Edit & {
  id: string;
  kind: string;
  locked?: boolean;
  pid?: string;
  pending?: boolean;
};

const DAY = 1440;
const cents = (value: number) => Math.round(value * 100) / 100;
export const absolute = (a: Pick<Edit, "day" | "start">) =>
  (a.day - 1) * DAY + a.start;
const end = (a: Edit) => absolute(a) + a.duration;

export function conflicts(items: Activity[]) {
  const set = new Set<string>();
  const ordered = [...items].sort((a, b) => absolute(a) - absolute(b));
  for (const [i, a] of ordered.entries()) {
    for (
      let j = i + 1;
      j < ordered.length && absolute(ordered[j]) < end(a);
      j++
    ) {
      set.add(a.id);
      set.add(ordered[j].id);
    }
  }
  return set;
}

function lockedOuting(p: Plan, o: Outing) {
  const stops: Activity[] = o.stops.map((s, i) => ({
    id: "s-" + i + "-" + (s.pid || s.kind),
    day: 1 + Math.floor(s.start / DAY),
    start: s.start % DAY,
    title: s.title,
    price: s.price,
    duration: s.duration,
    kind: s.kind,
    pid: s.pid,
    locked: true,
  }));
  for (const [i, c] of p.s.classes.entries()) {
    if (c.day <= p.t.days)
      stops.push({
        id: "clase-" + i,
        day: c.day,
        start: c.start,
        title: "Clase bloqueada",
        price: 0,
        duration: c.end - c.start,
        kind: "clase",
        locked: true,
      });
  }
  return stops;
}

// Partir por acumulados evita perder céntimos al repartir noches y comidas.
function allocate(total: number, weights: number[]) {
  const weight = weights.reduce((s, n) => s + n, 0);
  let used = 0,
    paid = 0;
  return weights.map((n) => {
    if (!n || !weight) return 0;
    used += n;
    const accumulated = Math.round((total * 100 * used) / weight);
    const amount = (accumulated - paid) / 100;
    paid = accumulated;
    return amount;
  });
}

function needsCheck(v: Place, date: string) {
  return (
    !openingOn(v, date) ||
    v.price == null ||
    !/^(no\b|sin reserva|entrada libre|acceso libre)/i.test(v.booking || "")
  );
}

function vacation(p: Plan, r: Result) {
  const { t } = p;
  const days = r.route.flatMap((id, i) =>
    Array.from({ length: r.daysByCity[i] }, (_, j) => ({
      c: city(id),
      i,
      j,
      arrival: !j && i ? r.legs[i - 1] : [],
    })),
  );
  const lodging = allocate(
    r.costs.Alojamiento,
    days.map(({ c }, i) => (i === t.days - 1 || c.id === t.home ? 0 : c.daily)),
  );
  const food = allocate(
    r.costs.Alimentación,
    days.flatMap(({ c }) => [c.daily, 2 * c.daily, 2 * c.daily]),
  );
  const result: Activity[] = [];
  const assigned = new Set<string>();
  const chosen = t.visits.map(place);
  const rest = Math.round(t.sleep * 60);
  const latest = 630 + travelWindow(t);
  const pace = visitCapacity(t);
  for (const [index, { c, i, j, arrival }] of days.entries()) {
    const date = addDate(p.date, index);
    let cursor = 480;
    const prefix = c.id + "-" + i + "-" + j + "-";
    function add(
      key: string,
      kind: string,
      title: string,
      duration: number,
      price = 0,
      pid?: string,
      pending = false,
    ) {
      if (duration <= 0) return;
      result.push({
        id: prefix + key,
        day: index + 1 + Math.floor(cursor / DAY),
        start: cursor % DAY,
        duration,
        title,
        price,
        kind,
        pid,
        pending,
      });
      cursor += duration;
    }
    const startCity = arrival.length ? city(r.route[i - 1]) : c;
    add("des", "comida", "Desayuno · " + startCity.name, 30, food[index * 3]);
    for (const [l, e] of arrival.entries()) {
      add(
        "viaje" + l,
        "trayecto",
        city(e.from).name + " → " + city(e.to).name + " · " + e.mode,
        e.total,
        t.covered.includes("Transporte") ? 0 : e.price * t.travelers,
      );
    }
    let lunch = false;
    function eat() {
      add("alm", "comida", "Almuerzo · " + c.name, 60, food[index * 3 + 1]);
      lunch = true;
    }
    let left = pace;
    for (const v of chosen) {
      if (v.city !== c.id || assigned.has(v.id)) continue;
      const hours = openingOn(v, date);
      if (hours === null) continue;
      if (cursor >= 750 && !lunch) eat();
      const start = Math.max(cursor, hours?.[0] ?? 0);
      const close = Math.min(hours?.[1] ?? DAY, latest - 60 - (lunch ? 0 : 60));
      // Una visita que no cabe se intenta al día siguiente. Si no quedan
      // días habrá una advertencia explícita en la simulación.
      if (start + v.minutes > close || left < v.minutes) continue;
      add(
        "espera" + v.id,
        "libre",
        "Tiempo libre hasta la apertura",
        start - cursor,
      );
      add(
        v.id,
        "visita",
        v.name,
        v.minutes,
        t.covered.includes("Entradas")
          ? 0
          : (v.price ?? v.estimate ?? 0) * t.travelers,
        v.id,
        needsCheck(v, date),
      );
      left -= v.minutes;
      assigned.add(v.id);
    }
    if (!lunch) {
      add("libre1", "libre", "Recorrer " + c.name, 780 - cursor);
      eat();
    }
    const ideas = places.filter(
      (v) =>
        v.city === c.id &&
        !t.visits.includes(v.id) &&
        openingOn(v, date) !== null,
    );
    const suggestion = ideas[j % ideas.length];
    const idea = suggestion
      ? " · " +
        suggestion.name +
        (suggestion.price === 0 ? " (visita gratuita)" : " (entrada aparte)")
      : "";
    add(
      "libre2",
      "libre",
      "Tiempo libre en " + c.name + idea,
      Math.min(latest - 60, 1200) - cursor,
    );
    add("cen", "comida", "Cena · " + c.name, 60, food[index * 3 + 2]);
    if (index < t.days - 1) {
      add("libre3", "libre", "Tiempo libre", Math.min(latest, 1380) - cursor);
      add(
        "noche",
        "descanso",
        (c.id === t.home ? "Descanso en casa" : "Alojamiento y descanso") +
          " · " +
          c.name,
        rest,
        lodging[index],
      );
    }
  }
  return result;
}

function category(kind: string): Category {
  switch (kind) {
    case "comida":
      return "Alimentación";
    case "descanso":
      return "Alojamiento";
    case "visita":
      return "Entradas";
    case "trayecto":
      return "Transporte";
    default:
      return "Extras";
  }
}

// Una actividad manual puede ocupar tiempo libre. Los bloques reservados,
// clases y visitas nunca se recortan para esconder un conflicto.
function reserveFreeTime(slots: Activity[], edits: Plan["edits"]) {
  const changed = Object.entries(edits)
    .filter(
      ([id, v]) =>
        !v.deleted &&
        (id.startsWith("new-") || slots.some((a) => a.id === id && !a.locked)),
    )
    .map(([, v]) => v)
    .sort((a, b) => absolute(a) - absolute(b));
  if (!changed.length) return slots;
  return slots.flatMap((a) => {
    if (a.kind !== "libre" || a.locked || edits[a.id]) return [a];
    let from = absolute(a);
    const fragments: Activity[] = [];
    function keep(to: number) {
      if (to <= from) return;
      const id = fragments.length ? a.id + "-parte" + fragments.length : a.id;
      fragments.push({ ...a, id, start: from % DAY, duration: to - from });
    }
    for (const edit of changed) {
      if (absolute(edit) >= end(a)) break;
      if (end(edit) <= from) continue;
      keep(absolute(edit));
      from = end(edit);
    }
    keep(end(a));
    return fragments;
  });
}

function adjustments(p: Plan, generated: Activity[], initial: Result["costs"]) {
  const costs = { ...initial };
  const { t, edits } = p;
  const items: Activity[] = [];
  let outside = false;
  function apply(a: Activity, delta: number) {
    const key = category(a.kind);
    if (!t.covered.includes(key))
      costs[key] = Math.max(0, cents(costs[key] + delta));
  }
  for (const a of generated) {
    const edit = a.locked ? undefined : edits[a.id];
    if (edit?.deleted) {
      apply(a, -a.price);
      continue;
    }
    const item = edit ? { ...a, ...edit } : a;
    if (item.day > t.days) {
      outside = true;
      continue;
    }
    if (edit) {
      if (t.covered.includes(category(a.kind))) item.price = 0;
      apply(a, item.price - a.price);
    }
    items.push(item);
  }
  for (const [id, edit] of Object.entries(edits)) {
    if (!id.startsWith("new-") || edit.deleted) continue;
    if (edit.day > t.days) {
      outside = true;
      continue;
    }
    const item = {
      ...edit,
      id,
      kind: "otro",
      price: t.covered.includes("Extras") ? 0 : edit.price,
    };
    items.push(item);
    apply(item, item.price);
  }
  costs["Fondo de emergencia"] = 0;
  const subtotal = cents(Object.values(costs).reduce((a, b) => a + b, 0));
  if (!t.covered.includes("Fondo de emergencia"))
    costs["Fondo de emergencia"] = cents((subtotal * t.reserve) / 100);
  const total = cents(subtotal + costs["Fondo de emergencia"]);
  return {
    items: items.sort((a, b) => absolute(a) - absolute(b)),
    costs,
    total,
    outside,
  };
}

export function simulate(p: Plan) {
  const study = p.mode === "study";
  const o = outing(p, study ? p.t.visits.map(place) : []);
  const r = calculate(p.t);
  const base = study ? lockedOuting(p, o) : vacation(p, r);
  const { items, costs, total, outside } = adjustments(
    p,
    reserveFreeTime(base, p.edits),
    study ? o.costs : r.costs,
  );
  const clashes = conflicts(items);
  const issues = (study ? o.errors : r.reasons).filter(
    (issue) => !issue.startsWith("Faltan ") || !issue.includes("€"),
  );
  if (clashes.size) issues.push("Hay actividades superpuestas.");
  if (outside || items.some((a) => end(a) > p.t.days * DAY))
    issues.push("Hay actividades fuera del horario disponible.");
  if (
    items.some((a) => {
      if (!a.pid) return false;
      const h = openingOn(place(a.pid), addDate(p.date, a.day - 1));
      return (
        h === null || (!!h && (a.start < h[0] || a.start + a.duration > h[1]))
      );
    })
  )
    issues.push("Hay visitas fuera del horario publicado.");
  if (!study) {
    const planned = new Set(items.map((a) => a.pid));
    const calendar = r.route.flatMap((id, i) =>
      Array<string>(r.daysByCity[i]).fill(id),
    );
    for (const id of p.t.visits) {
      if (planned.has(id)) continue;
      const v = place(id);
      const dates = calendar.flatMap((c, i) =>
        c === v.city ? [addDate(p.date, i)] : [],
      );
      if (dates.length && dates.every((d) => openingOn(v, d) === null)) {
        issues.push(
          v.name + " cierra durante esos días. Cambia la fecha de visita.",
        );
      } else {
        issues.push(
          "No se pudo programar " +
            v.name +
            ". Revisa los días disponibles y el orden de las visitas.",
        );
      }
    }
  }
  if (
    study &&
    items.some(
      (a) =>
        a.kind === "otro" && (absolute(a) < p.s.start || end(a) > o.deadline),
    )
  )
    issues.push("Hay actividades fuera de la ventana de salida.");
  if (
    study &&
    items.some(
      (a) =>
        a.kind === "otro" &&
        p.s.classes.some((c) => {
          const start = absolute(c);
          return end(a) <= start && end(a) + p.s.margin > start;
        }),
    )
  )
    issues.push(
      "Falta margen entre la actividad adicional y la siguiente clase.",
    );
  const budget = study ? limit(p.s) : p.t.budget;
  if (total > budget)
    issues.push(
      "Faltan " +
        fmt(total - budget, p) +
        (study ? " para esta salida." : " en el presupuesto del grupo."),
    );
  if (study) {
    o.total = total;
    o.costs = costs;
    o.over = Math.max(0, cents(total - budget));
    o.compatible = o.compatible && !issues.length;
    o.confirmed = o.confirmed && o.compatible;
    o.errors = [...issues];
  } else {
    r.costs = costs;
    r.total = total;
    r.daily = cents(total / p.t.days);
    r.perPerson = cents(total / p.t.travelers);
    r.feasible = issues.length === 0;
    r.reasons = [...issues];
    const extras = cents(
      items
        .filter((a) => a.kind === "otro")
        .reduce((sum, a) => sum + a.price, 0),
    );
    if (total > budget && extras) {
      const saving =
        extras +
        (p.t.covered.includes("Fondo de emergencia")
          ? 0
          : (extras * p.t.reserve) / 100);
      r.savings.push(
        "Retirar las actividades adicionales ahorra " + fmt(saving, p) + ".",
      );
    }
  }
  return { r, o, items, clashes, costs, total, issues: [...new Set(issues)] };
}
export type Simulation = ReturnType<typeof simulate>;
