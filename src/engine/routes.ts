import { cities, places } from "../data/catalog";
import { city, place, withTrip, type Plan } from "../models/plan";
import { kmBetween, type Profile } from "./trip";
import { simulate, type Simulation } from "./schedule";
import { calendarError, tourismDays } from "./calendar";
import { transferChoices } from "./transfers";

export type TravelOption = {
  /** Exceso en euros. Una vista previa nunca se aplica al itinerario. */
  overBudget?: number;
  plan: Plan;
  sim: Simulation;
  minutes: number;
  stops: string[];
  modes: string[];
  cover: string;
  matched: string[];
  visits: string[];
};

// The first and last city are fixed. Explore a bounded set even for long trips.
function differentOrders(route: string[]) {
  const orders = [route];
  const middle = route.slice(1, -1);
  function add(ids: string[]) {
    orders.push([route[0], ...ids, route[route.length - 1]]);
  }
  if (middle.length > 1) {
    for (let i = 0; i < Math.min(7, middle.length - 1); i++) {
      const swap = [...middle];
      [swap[i], swap[i + 1]] = [swap[i + 1], swap[i]];
      add(swap);
    }
    add([...middle].reverse());
    add([...middle.slice(1), middle[0]]);
  }
  return orders;
}

function firstTrips(days: number, from: string) {
  const size = Math.min(3, Math.ceil(days / 2));
  if (from) {
    const nearby = cities
      .filter((c) => c.id !== from)
      .sort((a, b) => kmBetween(city(from), a) - kmBetween(city(from), b));
    return nearby
      .slice(0, 6)
      .map((c, i) => [from, c.id, nearby[(i + 1) % 6].id].slice(0, size));
  }
  return [
    ["madrid", "valencia", "barcelona"],
    ["paris", "bruselas", "amsterdam"],
    ["roma", "florencia", "venecia"],
    ["praga", "viena", "budapest"],
    ["lisboa", "oporto", "madrid"],
    ["berlin", "praga", "cracovia"],
  ].map((ids) => ids.slice(0, size));
}

const sights = (id: string) => places.filter((v) => v.city === id);
export type Priorities = { interests: string[]; required: string[] };

const unique = (ids: string[]) => [...new Set(ids)];
const distance = (a: string, b: string) => kmBetween(city(a), city(b));

// Insert an additional city with the least extra distance between fixed endpoints.
function insert(route: string[], id: string) {
  if (route.includes(id)) return route;
  if (route.length < 2) return [...route, id];
  let at = 1,
    best = Infinity;
  for (let i = 1; i < route.length; i++) {
    const extra =
      distance(route[i - 1], id) +
      distance(id, route[i]) -
      distance(route[i - 1], route[i]);
    if (extra < best) {
      at = i;
      best = extra;
    }
  }
  return [...route.slice(0, at), id, ...route.slice(at)];
}

function routesFor(
  p: Plan,
  from: string,
  fixed: string[],
  interests: string[],
) {
  const { route, calendar } = p.t;
  const days = calendar
    ? Math.max(1, tourismDays(p.t.days, calendar))
    : p.t.days;
  const anchors = fixed.map((id) => place(id).city);
  const end = calendar?.returnCity;
  if (route.length || end) {
    let base = anchors.reduce(insert, route);
    // Una estancia en la propia ciudad del vuelo se convierte en circuito
    // al añadir la primera visita fuera de ella.
    if (route.length === 1 && route[0] === end && base.length > 1)
      base = [...base, end];
    if (!route.length && end) {
      const middle = unique(anchors).filter((id) => id !== end && id !== from);
      const start = from || middle.shift() || end;
      base =
        start === end && !middle.length ? [start] : [start, ...middle, end];
    }
    const orders = differentOrders(base);
    if (base.length === 1 && end && days >= 2) {
      const others = cities
        .filter((c) => c.id !== end)
        .sort(
          (a, b) =>
            Number(b.interests.some((i) => interests.includes(i))) -
              Number(a.interests.some((i) => interests.includes(i))) ||
            distance(a.id, end) - distance(b.id, end),
        );
      for (const c of others.slice(0, 7)) {
        orders.push(from || route.length ? [end, c.id, end] : [c.id, end]);
      }
    }
    if (
      base.length > 1 &&
      base.length <= 3 &&
      days + Number(!!calendar?.startDays) > base.length
    ) {
      const extra = cities.filter((c) => !base.includes(c.id));
      const score = (c: (typeof extra)[number]) => {
        const near = Math.min(...base.map((id) => distance(id, c.id)));
        return (
          near - (c.interests.some((i) => interests.includes(i)) ? 350 : 0)
        );
      };
      for (const c of extra.sort((a, b) => score(a) - score(b)).slice(0, 6))
        orders.push(insert(base, c.id));
    }
    return orders;
  }
  if (!fixed.length && !interests.length) return firstTrips(days, from);
  const base = unique([...(from ? [from] : []), ...anchors]);
  const size = Math.max(base.length, Math.min(3, Math.ceil(days / 2)));
  const candidates = cities.filter((c) => !base.includes(c.id));
  const near = (ids: string[], id: string) =>
    ids.length ? Math.min(...ids.map((a) => distance(a, id))) : 0;
  const score = (ids: string[], id: string) => {
    const covered = new Set(ids.flatMap((c) => city(c).interests));
    const hits = city(id).interests.filter((i) => interests.includes(i));
    return (
      near(ids, id) - hits.reduce((n, i) => n + (covered.has(i) ? 300 : 600), 0)
    );
  };
  const orders = base.length ? differentOrders(base) : [];
  if (base.length < size) {
    const seeds = candidates
      .sort((a, b) => score(base, a.id) - score(base, b.id))
      .slice(0, base.length ? 8 : 14);
    for (const seed of seeds) {
      const ids = [...base, seed.id];
      while (ids.length < size) {
        const more = candidates.filter((c) => !ids.includes(c.id));
        more.sort((a, b) => score(ids, a.id) - score(ids, b.id));
        ids.push(more[0].id);
      }
      orders.push(ids);
    }
  }
  // With no prescribed endpoints, a different order can also shorten the trip.
  if (from && base.length > 2) {
    orders.push([from, ...base.slice(1).reverse()]);
  } else if (!from && base.length > 1) {
    orders.push([...base].reverse());
    if (base.length > 2) orders.push([...base.slice(1), base[0]]);
  }
  return orders;
}

export function travelOption(
  plan: Plan,
  sim: Simulation,
  interests: string[] = [],
  fixed: string[] = [],
): TravelOption {
  const short = plan.mode === "study";
  const visits = sim.items.flatMap((a) => (a.pid ? [a.pid] : []));
  const legs = (short ? sim.o.legs : sim.r.legs).flat();
  const modes: string[] = unique(legs.map((e) => e.mode));
  if (short) modes.push(plan.s.local);
  const stops = short
    ? [
        city(plan.s.base).name,
        ...visits.map((id) => place(id).name),
        city(plan.s.base).name,
      ]
    : plan.t.route.map((id) => city(id).name);
  const matched = unique(
    visits.map((id) => place(id).category).filter((c) => interests.includes(c)),
  );
  return {
    plan,
    sim,
    stops,
    modes,
    visits,
    matched,
    minutes: short ? sim.o.transit : legs.reduce((n, e) => n + e.total, 0),
    cover:
      visits.find(
        (id) => !fixed.includes(id) && interests.includes(place(id).category),
      ) ||
      visits.find((id) => !fixed.includes(id)) ||
      visits[0],
  };
}

// En una salida local importan las visitas. Entre ciudades deben cambiar
// las paradas o los medios de un tramo, no solo el precio o la portada.
export function routeKey({ plan, sim, visits }: TravelOption) {
  return JSON.stringify([
    plan.t.route,
    plan.mode === "study" || plan.t.route.length < 2
      ? visits
      : sim.r.legs.map((leg) => leg.map((e) => e.mode)),
  ]);
}

/** Only return plans whose actual schedule includes every required attraction. */
export function routeChoices(
  p: Plan,
  from = "",
  { interests, required }: Priorities = { interests: [], required: [] },
): TravelOption[] {
  const { t } = p;
  const short = p.mode === "study";
  const fixed = unique([...t.visits, ...required]);
  const personal = interests.length > 0 || required.length > 0;
  const options = new Map<string, TravelOption>();
  const matchedCount = (x: TravelOption) =>
    x.visits.filter((id) => interests.includes(place(id).category)).length;
  const score = (x: TravelOption) =>
    x.sim.total / (t.budget || 100 * t.days * t.travelers) +
    x.minutes / (t.days * 12 * 60);
  const rank = (a: TravelOption, b: TravelOption) =>
    b.matched.length - a.matched.length ||
    matchedCount(b) - matchedCount(a) ||
    (short ? Number(b.sim.o.confirmed) - Number(a.sim.o.confirmed) : 0) ||
    (personal || (t.calendar?.returnCity && !t.budget)
      ? score(a) - score(b)
      : a.sim.total - b.sim.total) ||
    a.minutes - b.minutes;

  function tryPlan(
    route: string[],
    ids: string[],
    profile: Profile = t.profile,
  ) {
    if (
      ids.length > 200 ||
      !ids.length ||
      route.length > 42 ||
      (!short && route.length > t.days)
    )
      return false;
    const plan = withTrip(p, {
      route,
      visits: ids,
      profile,
      ...(t.calendar && !short
        ? {
            calendar: {
              ...t.calendar,
              startCity: t.calendar.startCity || route[0],
              returnCity: t.calendar.returnCity || route.at(-1)!,
            },
          }
        : {}),
    });
    const sim = simulate(plan);
    if (sim.issues.length || (short && !sim.o.compatible)) return false;
    const option = travelOption(plan, sim, interests, fixed);
    if (!ids.every((id) => option.visits.includes(id))) return false;
    const key = routeKey(option);
    const previous = options.get(key);
    if (!previous || rank(option, previous) < 0) options.set(key, option);
    return true;
  }

  if (short) {
    const local = sights(p.s.base).filter((v) => !fixed.includes(v.id));
    const offer = (ids: string[]) =>
      tryPlan(unique(ids.map((id) => place(id).city)), ids);
    if (fixed.length) offer(fixed);
    for (const v of local) offer([...fixed, v.id]);
    if (options.size < 3 || interests.length) {
      for (const a of local)
        for (const b of local) {
          if (a !== b) offer([...fixed, a.id, b.id]);
        }
    }
    return [...options.values()].sort(rank).slice(0, 3);
  }

  if (t.calendar && calendarError(t.days, t.calendar)) return [];
  const routes = routesFor(p, t.calendar?.startCity || from, fixed, interests);
  const starters =
    !personal && !t.route.length && !fixed.length && !t.calendar?.returnCity;
  const tried = new Set<string>();
  const profiles: Profile[] = t.route.length
    ? ["Económica", "Equilibrada", "Rápida"]
    : [t.profile];
  for (const route of routes) {
    if (tried.has(route.join()) || route.length > t.days) continue;
    tried.add(route.join());
    const covered = new Set(fixed.map((id) => place(id).category));
    const ids = [...fixed];
    for (const id of unique(route)) {
      const available = sights(id).filter((v) => !fixed.includes(v.id));
      const matches = available.filter((v) => interests.includes(v.category));
      const v =
        matches.find((v) => !covered.has(v.category)) ??
        matches[0] ??
        (fixed.some((visit) => place(visit).city === id)
          ? undefined
          : available[0]);
      if (v) {
        ids.push(v.id);
        covered.add(v.category);
      }
    }
    // A city can satisfy more than one interest during the same stay.
    if (covered.size && interests.some((c) => !covered.has(c))) {
      const enriched = [...ids];
      for (const category of interests.filter((c) => !covered.has(c))) {
        const extra = places.find(
          (v) => route.includes(v.city) && v.category === category,
        );
        if (extra) enriched.push(extra.id);
      }
      if (enriched.length > ids.length) tryPlan(route, enriched);
    }
    let viable = false;
    for (const profile of profiles) {
      if (tryPlan(route, ids, profile)) viable = true;
    }
    if (!viable) {
      // The first or last stop may have only a late afternoon available.
      // Retain every required sight, even if that leaves no valid route.
      if (t.calendar && (t.calendar.startDays || t.calendar.endDays)) {
        const other = ids.filter(
          (id) =>
            fixed.includes(id) ||
            (!(t.calendar!.startDays && place(id).city === route[0]) &&
              !(t.calendar!.endDays && place(id).city === route.at(-1))),
        );
        if (other.length && tryPlan(route, other)) continue;
      }
      const lowCost = unique(route).flatMap((id) => {
        const v = sights(id).find(
          (v) => v.price === 0 && !fixed.includes(v.id),
        );
        return v ? [v.id] : [];
      });
      if (!tryPlan(route, [...fixed, ...lowCost], "Económica"))
        tryPlan(route, fixed, "Económica");
    }
    if (starters && options.size === 3) return [...options.values()];
  }

  // For a single city, tight budgets and fixed stops, vary the visits themselves.
  if (options.size < 3 || (personal && t.route.length > 0)) {
    for (const route of routes.slice(0, 8)) {
      const extra = unique(route)
        .flatMap(sights)
        .filter((v) => !fixed.includes(v.id));
      extra.sort(
        (a, b) =>
          Number(interests.includes(b.category)) -
          Number(interests.includes(a.category)),
      );
      for (const v of extra.slice(0, 6)) {
        tryPlan(route, [...fixed, v.id], "Económica");
      }
      if (fixed.length) tryPlan(route, fixed);
      if (options.size >= 3 && !personal) break;
    }
  }
  // Cuando los extremos y las visitas dejan pocos órdenes posibles,
  // probar otras conexiones del modelo sin sustituir elecciones manuales.
  if (options.size && options.size < 3) {
    const bases = [...options.values()].sort(rank);
    for (const base of bases) {
      const { route, calendar } = base.plan.t;
      for (let i = 0; i < route.length - 1 && i < 10; i++) {
        if (calendar?.returnCity && i === route.length - 2 && route.length > 2)
          continue;
        if (
          t.transfers?.some(
            (item) => item.from === route[i] && item.to === route[i + 1],
          )
        )
          continue;
        for (const { plan, sim } of transferChoices(
          base.plan,
          base.sim,
          i,
          3,
        ).slice(1)) {
          const variant = travelOption(plan, sim, interests, fixed);
          if (
            sim.issues.length ||
            !base.visits.every((id) => variant.visits.includes(id))
          )
            continue;
          const key = routeKey(variant);
          const previous = options.get(key);
          if (!previous || rank(variant, previous) < 0)
            options.set(key, variant);
        }
      }
    }
  }
  const sorted = [...options.values()].sort(rank);
  const chosen: TravelOption[] = [];
  const destinations = (x: TravelOption) => [...x.plan.t.route].sort().join();
  while (sorted.length && chosen.length < 3) {
    const similar = (x: TravelOption) =>
      x.matched.length === sorted[0].matched.length &&
      matchedCount(x) === matchedCount(sorted[0]);
    let index = sorted.findIndex(
      (x) =>
        similar(x) && !chosen.some((y) => destinations(x) === destinations(y)),
    );
    if (index < 0)
      index = sorted.findIndex(
        (x) =>
          similar(x) &&
          !chosen.some((y) => x.plan.t.route.join() === y.plan.t.route.join()),
      );
    chosen.push(sorted.splice(Math.max(0, index), 1)[0]);
  }
  const covers = new Set<string>();
  for (const choice of chosen) {
    const exclusive = choice.visits.find(
      (id) =>
        !chosen.some((other) => other !== choice && other.visits.includes(id)),
    );
    if (exclusive) choice.cover = exclusive;
    if (covers.has(choice.cover)) {
      choice.cover =
        choice.visits.find((id) => !covers.has(id)) ?? choice.cover;
    }
    covers.add(choice.cover);
  }
  return chosen;
}

/** Conserva las opciones viables y sus números. Solo se relaja el precio
 * para completar la vista previa, nunca las fechas ni las visitas. */
export function routeComparison(
  p: Plan,
  from = "",
  priorities?: Priorities,
): TravelOption[] {
  const choices = routeChoices(p, from, priorities);
  if (p.mode !== "tour" || !p.t.budget || choices.length === 3) return choices;
  const seen = new Set(choices.map(routeKey));
  const previews = routeChoices(withTrip(p, { budget: 0 }), from, priorities);
  for (const option of previews) {
    const key = routeKey(option);
    const overBudget = Math.round((option.sim.total - p.t.budget) * 100) / 100;
    if (seen.has(key) || overBudget <= 0) continue;
    choices.push({ ...option, overBudget });
    seen.add(key);
    if (choices.length === 3) break;
  }
  return choices;
}
