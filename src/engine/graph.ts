import { cities, type City } from "../data/catalog";

export type Mode = "tren" | "avión" | "autobús" | "ferry";
export const modes: Mode[] = ["tren", "avión", "autobús", "ferry"];

export type Edge = {
  from: string;
  to: string;
  mode: Mode;
  /** Euros por persona. Incluye la provisión de traslados a terminales. */
  price: number;
  /** Tiempo a bordo. Todas las duraciones están en minutos. */
  minutes: number;
  wait: number;
  access: number;
  exit: number;
  km: number;
  total: number;
};

type Point = Pick<City, "lat" | "lng">;

export function kmBetween(a: Point, b: Point) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) *
      Math.cos(b.lat * r) *
      Math.sin(((a.lng - b.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Parámetros sintéticos reproducibles. No son horarios ni rutas de operadores.
const model = {
  //                         factor, km/h, min fijos a bordo, espera, acceso, salida, base €, €/km
  tren: [1.16, 167, 8, 15, 20, 20, 9, 0.068],
  avión: [1.05, 725, 28, 95, 43, 37, 59, 0.031],
  autobús: [1.2, 79, 4, 10, 15, 15, 5, 0.031],
  ferry: [1.1, 36, 10, 40, 25, 25, 20, 0.061],
};

function pair(a: string, b: string) {
  return [a, b].sort().join("/");
}

// Corredores de demostración con un tramo marítimo. En las conexiones mixtas
// se incluyen las aproximaciones terrestres en el acceso y la salida.
const sea = new Map([
  [pair("helsinki", "estocolmo"), { minutes: 960, access: 25, exit: 25 }],
  [pair("oslo", "copenhague"), { minutes: 1020, access: 25, exit: 25 }],
  [pair("londres", "dublin"), { minutes: 205, access: 240, exit: 30 }],
  [pair("berlin", "copenhague"), { minutes: 120, access: 165, exit: 110 }],
]);

function overland(a: City, b: City) {
  const ids = [a.id, b.id];
  if (ids.some((id) => ["reikiavik", "dublin", "helsinki"].includes(id)))
    return false;
  if (ids.some((id) => ["londres", "edimburgo"].includes(id))) {
    return (
      ids.includes("londres") &&
      ids.some((id) =>
        ["edimburgo", "bruselas", "paris", "amsterdam"].includes(id),
      )
    );
  }
  const nordic = (id: string) => id === "oslo" || id === "estocolmo";
  if (ids.some(nordic))
    return ids.every((id) => nordic(id) || id === "copenhague");
  if (ids.includes("copenhague"))
    return ids.some((id) => ["berlin", "frankfurt"].includes(id));
  if (ids.includes("dubrovnik")) return ids.includes("zagreb");
  if (ids.includes("atenas")) return false;
  if (
    [a, b].some((c) => c.country === "Italia") &&
    [a, b].some((c) => c.country === "España")
  )
    return false;
  if (ids.includes("zagreb"))
    return !ids.some((id) => ["napoles", "roma"].includes(id));
  return true;
}

function edge(a: City, b: City, mode: Mode, distance: number): Edge | null {
  const ferry = sea.get(pair(a.id, b.id));
  if (mode === "ferry" && !ferry) return null;
  if (mode === "avión" && (distance < 430 || [a.id, b.id].includes("brujas")))
    return null;
  if (mode === "tren" || mode === "autobús") {
    if (distance > (mode === "tren" ? 960 : 835) || !overland(a, b))
      return null;
    if (mode === "tren" && [a.id, b.id].includes("dubrovnik")) return null;
  }
  const [factor, speed, boarding, wait, access0, exit0, flat, rate] =
    model[mode];
  const km = Math.round(distance * factor);
  let minutes = boarding + Math.round((km * 60) / speed);
  let access = access0;
  let exit = exit0;
  if (mode === "ferry" && ferry) {
    const reverse = a.id === "dublin" || a.id === "copenhague";
    access = reverse ? ferry.exit : ferry.access;
    exit = reverse ? ferry.access : ferry.exit;
    minutes = ferry.minutes;
  }
  return {
    from: a.id,
    to: b.id,
    mode,
    km,
    price: Math.round(flat + km * rate),
    minutes,
    wait,
    access,
    exit,
    total: minutes + wait + access + exit,
  };
}

function buildGraph() {
  const result = new Map<string, Edge[]>();
  for (const a of cities) {
    const links: Edge[] = [];
    for (const b of cities) {
      if (a.id === b.id) continue;
      const distance = kmBetween(a, b);
      for (const mode of modes) {
        const link = edge(a, b, mode, distance);
        if (link) links.push(link);
      }
    }
    result.set(a.id, links);
  }
  return result;
}

const graph = buildGraph();

export type Transfer = {
  from: string;
  to: string;
  hops: { to: string; mode: Mode }[];
};

// Solo se guarda el recorrido elegido. Los tiempos y precios siempre se
// vuelven a obtener del grafo, incluso al abrir un enlace compartido.
export function resolveTransfer(choice: Transfer, modes: Mode[]) {
  const result: Edge[] = [];
  let from = choice.from;
  for (const hop of choice.hops) {
    if (!modes.includes(hop.mode)) return;
    const link = graph
      .get(from)
      ?.find((e) => e.to === hop.to && e.mode === hop.mode);
    if (!link || result.some((e) => e.from === link.to)) return;
    result.push(link);
    from = link.to;
  }
  if (result.length && from === choice.to) return result;
}

export function connections(
  from: string,
  to: string,
  modes: Mode[],
  available: number,
) {
  const result: Edge[][] = [];
  for (const a of graph.get(from) ?? []) {
    if (!modes.includes(a.mode) || a.total > available) continue;
    if (a.to === to) {
      result.push([a]);
      continue;
    }
    for (const b of graph.get(a.to) ?? []) {
      if (
        b.to === to &&
        modes.includes(b.mode) &&
        a.total + b.total <= available
      )
        result.push([a, b]);
    }
  }
  return result;
}

export const comfortByMode: Record<Mode, number> = {
  tren: 94,
  ferry: 80,
  avión: 64,
  autobús: 47,
};

export function effort(edge: Edge) {
  return (
    (edge.minutes * (1.4 - comfortByMode[edge.mode] / 100) +
      edge.wait +
      edge.access +
      edge.exit) /
    60
  );
}

// Índice de exposición relativa, no es una probabilidad de retraso.
export function exposure(edge: Edge) {
  return (
    edge.wait / 120 + edge.total / 1440 + (edge.mode === "autobús" ? 0.35 : 0.1)
  );
}

export type Factors = {
  cost: number;
  time: number;
  strain: number;
  risk: number;
  satisfaction: number;
};

export function weight(e: Edge, f: Factors) {
  return (
    (f.cost * e.price) / 80 +
    (f.time * e.total) / 360 +
    (f.strain * effort(e)) / 4 +
    f.risk * exposure(e)
  );
}

// Cada búsqueda genera el árbol de caminos desde el origen a las demás
// ciudades. Mantener esta caché acotada evita repetir búsquedas al mover filtros.
const cache = new Map<string, Map<string, Edge[]>>();

export function paths(from: string, allowed: Mode[], f: Factors) {
  const key = JSON.stringify([from, allowed, f.cost, f.time, f.strain, f.risk]);
  const hit = cache.get(key);
  if (hit) return hit;
  const todo = new Set(graph.keys());
  const best = new Map([[from, 0]]);
  const found = new Map<string, Edge[]>([[from, []]]);
  const enabled = new Set(allowed);
  // Dijkstra O(V²+E), pesos no negativos. No se premian transbordos como visitas.
  while (todo.size) {
    let node = "";
    let min = Infinity;
    for (const id of todo) {
      const value = best.get(id) ?? Infinity;
      if (value < min) {
        node = id;
        min = value;
      }
    }
    if (!node) break;
    todo.delete(node);
    for (const e of graph.get(node) ?? []) {
      if (!todo.has(e.to) || !enabled.has(e.mode)) continue;
      const candidate = min + weight(e, f);
      if (candidate >= (best.get(e.to) ?? Infinity)) continue;
      best.set(e.to, candidate);
      found.set(e.to, [...found.get(node)!, e]);
    }
  }
  if (cache.size >= 240) cache.delete(cache.keys().next().value!);
  cache.set(key, found);
  return found;
}
