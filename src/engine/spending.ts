import { addDate, city, place, type Plan } from "../models/plan";
import { absolute, type Simulation } from "./schedule";

export const dayMinutes = 1440;
export const dayEnd = (day: number) => day * dayMinutes - 1;
export const dayOf = (minute: number) => Math.floor(minute / dayMinutes) + 1;

// El registro pertenece al viaje, independientemente del presupuesto, el
// número de viajeros o el perfil de transporte que se esté comparando.
export function expensesKey(p: Plan) {
  return (
    "turismoeuropa-gastos-v1:" +
    JSON.stringify([
      p.mode,
      p.date,
      p.mode === "study" ? p.s.base : "",
      p.t.route,
      p.mode === "study" || p.t.route.length < 2 ? p.t.visits : [],
    ])
  );
}

// Se comparan las fechas del calendario local, no las horas transcurridas
// desde medianoche. Así un cambio al horario de verano no desplaza los días.
export function tripMinute(date: string, now: Date) {
  const current = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const start = Date.parse(date + "T00:00:00Z");
  return (current - start) / 60000 + now.getHours() * 60 + now.getMinutes();
}

export function forecast(p: Plan, sim: Simulation) {
  const end = dayEnd(p.t.days);
  const total = Math.round(sim.total * 100);
  const reserve = Math.round(sim.costs["Fondo de emergencia"] * 100);
  const charges = sim.items
    .filter((a) => a.price > 0)
    .map((a) => ({
      minute: Math.min(absolute(a), end),
      cents: Math.round(a.price * 100),
      label: a.title,
    }))
    .sort((a, b) => a.minute - b.minute);
  const scheduled = charges.reduce((sum, x) => sum + x.cents, 0);
  const first =
    p.mode === "study"
      ? Math.min(p.s.start, end - 1, ...charges.map((x) => x.minute))
      : 0;
  const last =
    p.mode === "study"
      ? Math.min(
          end,
          Math.max(
            first + 1,
            p.s.end + p.s.nights * dayMinutes,
            ...charges.map((x) => x.minute),
          ),
        )
      : end;
  // Las actividades se imputan al inicio. Se reparte el resto del plan,
  // incluida la reserva, proporcionalmente al tiempo de viaje.
  const assigned = Math.max(0, Math.min(scheduled, total - reserve));
  let scheduledSoFar = 0,
    assignedSoFar = 0;
  const events = charges.map(({ minute, label, cents }) => {
    scheduledSoFar += cents;
    const due = scheduled
      ? Math.round((scheduledSoFar / scheduled) * assigned)
      : 0;
    const amount = due - assignedSoFar;
    assignedSoFar = due;
    return { minute, label, cents: amount };
  });
  function amountAt(minute: number) {
    const elapsed = Math.max(0, Math.min(1, (minute - first) / (last - first)));
    const due = events.reduce(
      (v, x) => v + (x.minute <= minute ? x.cents : 0),
      0,
    );
    return (due + Math.round(elapsed * (total - assigned))) / 100;
  }
  return { first, last, end, amountAt, events };
}

export function dailyForecast(p: Plan, sim: Simulation): number[] {
  const { amountAt } = forecast(p, sim);
  return Array.from({ length: p.t.days }, (_, i) => amountAt(dayEnd(i + 1)));
}

export type Expense = {
  id: string;
  label: string;
  minute: number;
  amount: number;
  currency: string;
  rate: number;
};

export function expensesAt(items: Expense[], minute: number) {
  return items.reduce(
    (total, item) =>
      item.minute <= minute ? total + item.amount / item.rate : total,
    0,
  );
}

/** Importes en céntimos de la moneda elegida, como en el PDF de presupuesto.
 * Restar acumulados ya convertidos evita perder céntimos al sumar los días. */
export function dailySpending(
  p: Plan,
  sim: Simulation,
  items: Expense[],
  cutoff: number,
) {
  const { end, amountAt, events } = forecast(p, sim);
  const to = Math.min(cutoff, end);
  const cents = (euros: number) => {
    const value = euros * p.rates[p.currency] * 100;
    return Math.round(value + value * Number.EPSILON);
  };
  const destinations = sim.r.route.flatMap((id, index) =>
    Array<string>(sim.r.daysByCity[index]).fill(city(id).name),
  );
  const paid = items
    .filter((x) => x.minute <= to)
    .sort((a, b) => a.minute - b.minute);
  let recorded = 0;
  const days = Array.from({ length: p.t.days }, (_, index) => {
    const day = index + 1;
    const start = index * dayMinutes,
      finish = dayEnd(day);
    const opening = Math.round(amountAt(start - 1) * 100);
    const before = cents(opening / 100);
    const plan = cents(amountAt(finish)) - before;
    const expected =
      to < start ? null : cents(amountAt(Math.min(finish, to))) - before;
    let charged = opening;
    const planned = events
      .filter((x) => dayOf(x.minute) === day)
      .map((event) => {
        const previous = cents(charged / 100);
        charged += event.cents;
        return { ...event, cents: cents(charged / 100) - previous };
      });
    const unassigned = plan - (cents(charged / 100) - before);
    const previous = cents(recorded);
    const entries = paid
      .filter((x) => dayOf(x.minute) === day)
      .map((item) => {
        const prior = cents(recorded);
        recorded += item.amount / item.rate;
        return { ...item, cents: cents(recorded) - prior };
      });
    const actual = entries.length ? cents(recorded) - previous : null;
    const stops =
      p.mode === "study"
        ? sim.items.flatMap((a) => {
            const id = a.pid ? place(a.pid).city : a.cityId;
            return a.day === day && id ? [city(id).name] : [];
          })
        : [];
    const destination =
      p.mode === "study"
        ? [...new Set(stops)].join(" · ") || city(p.s.base).name
        : (destinations[index] ?? "");
    return {
      day,
      date: addDate(p.date, index),
      destination,
      plan,
      expected,
      actual,
      difference:
        actual === null || expected === null ? null : actual - expected,
      planned,
      unassigned,
      entries,
    };
  });
  const expected = cents(amountAt(to));
  const actual = paid.length ? cents(recorded) : null;
  return {
    days,
    totals: {
      plan: cents(sim.total),
      expected,
      actual,
      difference: actual === null ? null : actual - expected,
    },
  };
}

export function spendingSeries(
  p: Plan,
  sim: Simulation,
  items: Expense[],
  cutoff: number,
) {
  const { first, last, end, amountAt } = forecast(p, sim);
  const single = p.t.days === 1;
  const inTrip = items.filter((x) => x.minute <= end);
  const to = Math.min(end, cutoff);
  const showActual = inTrip.some((x) => x.minute <= to);
  const start = single
    ? Math.min(first, ...inTrip.map((x) => x.minute), Math.max(0, to))
    : 0;
  const finish = single
    ? Math.max(last, ...inTrip.map((x) => x.minute), to)
    : end;
  const times = new Set<number>([start, finish]);
  if (to >= 0) times.add(to);
  if (single) {
    const step = finish - start <= 240 ? 30 : 60;
    for (let i = Math.ceil(start / step) * step; i < finish; i += step)
      times.add(i);
    for (const a of sim.items)
      if (a.price && a.start >= start && a.start <= finish) times.add(a.start);
    for (const x of inTrip) if (x.minute <= to) times.add(x.minute);
  } else {
    for (let i = 1; i < p.t.days; i++) times.add(dayEnd(i));
  }
  return [...times]
    .sort((a, b) => a - b)
    .map((minute) => ({
      minute,
      plan: amountAt(minute),
      actual: showActual && minute <= to ? expensesAt(inTrip, minute) : null,
    }));
}
