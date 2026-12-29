import { z } from "zod";
import { cities, places } from "../data/catalog";
import {
  defaults,
  modes,
  profiles,
  categories,
  type Trip,
} from "../engine/trip";
export const city = (id: string) => cities.find((c) => c.id === id)!;
export const place = (id: string) => places.find((p) => p.id === id)!;
const num = (max = 10000000) => z.number().min(0).max(max);
const positive = (max: number) => z.number().int().positive().max(max);
const cid = z.string().refine((id) => !!city(id));
const pid = z.string().refine((id) => !!place(id));
const minute = num(1439).int();
const block = z
  .object({ start: minute, end: num(1440).int(), day: positive(60) })
  .refine((b) => b.end > b.start);
const fee = z.enum(categories);
const tripSchema = z.object({
  calendar: z
    .object({
      startCity: z.union([z.literal(""), cid]),
      returnCity: z.union([z.literal(""), cid]),
      startDays: num(59).int(),
      endDays: num(59).int(),
      freeFrom: z.union([z.literal(0), z.number().int().min(840).max(1140)]),
    })
    .optional(),
  tickets: z.record(pid, positive(30)).optional(),
  transfers: z
    .array(
      z.object({
        from: cid,
        to: cid,
        hops: z
          .array(z.object({ to: cid, mode: z.enum(modes) }))
          .min(1)
          .max(2),
      }),
    )
    .max(41)
    .optional(),
  route: z.array(cid).max(42),
  optional: z.array(cid).max(40),
  visits: z.array(pid).max(200),
  days: positive(60),
  travelers: positive(30),
  budget: num(),
  modes: z.array(z.enum(modes)).max(4),
  profile: z.enum(profiles),
  home: z.union([z.literal(""), cid]),
  lodging: z.enum(["Hostal", "Hotel", "Apartamento"]),
  food: z.enum(["Ahorro", "Mixta", "Restaurante"]),
  sleep: num(12).min(4),
  pace: z.enum(["Tranquilo", "Normal", "Intenso"]),
  shopping: num(),
  extras: num(),
  reserve: num(100),
  covered: z.array(fee).max(8),
  weights: z.object({
    economy: num(100),
    speed: num(100),
    comfort: num(100),
    destinations: num(100),
    tourism: num(100),
  }),
});
const studySchema = z.object({
  base: cid,
  point: z.enum(["Estación", "Centro", "Mapa"]),
  coords: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .nullable(),
  start: minute,
  end: minute,
  margin: num(180).int(),
  cap: num(),
  period: z.enum(["Por salida", "Mensual"]),
  spent: num(),
  nights: num(2).int(),
  classes: z.array(block).max(60),
  meals: num(8).int(),
  local: z.enum(["A pie", "Transporte público"]),
  included: z.boolean(),
});
export const schema = z.object({
  mode: z.enum(["tour", "study"]),
  t: tripSchema,
  s: studySchema,
  origin: z.string().max(60),
  date: z.union([z.literal(""), z.iso.date()]),
  currency: z.enum(["EUR", "USD", "PEN"]),
  rates: z.object({
    EUR: z.literal(1),
    USD: num(25).min(0.01),
    PEN: num(25).min(0.01),
  }),
  edits: z
    .record(
      z.string().max(60),
      z.object({
        day: positive(60),
        start: minute,
        duration: positive(1440),
        title: z.string().min(1).max(90),
        price: num(),
        deleted: z.boolean().optional(),
      }),
    )
    .refine((x) => Object.keys(x).length < 1000),
});
export type Plan = z.infer<typeof schema>;
export type Study = Plan["s"];
export type Edit = Plan["edits"][string];
export const initial: Plan = {
  mode: "tour",
  t: defaults,
  s: {
    base: "madrid",
    point: "Estación",
    coords: null,
    start: 900,
    end: 1080,
    margin: 15,
    cap: 15,
    period: "Por salida",
    spent: 0,
    nights: 0,
    classes: [],
    meals: 0,
    local: "A pie",
    included: true,
  },
  origin: "",
  date: "",
  currency: "EUR",
  rates: { EUR: 1, USD: 1.12, PEN: 4.1 },
  edits: {},
};
export const example = (n: number): Plan =>
  n === 1
    ? {
        ...initial,
        mode: "study",
        t: { ...defaults, days: 1, home: "madrid", budget: 15, reserve: 0 },
      }
    : n === 2
      ? {
          ...initial,
          origin: "Lima",
          t: {
            ...defaults,
            days: 15,
            travelers: 2,
            budget: 4000,
            route: [
              "madrid",
              "barcelona",
              "paris",
              "amsterdam",
              "venecia",
              "roma",
            ],
          },
        }
      : initial;
export const toggle = <T>(list: T[], id: T) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
export const fmt = (v: number, p: Plan) =>
  new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: p.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(v * p.rates[p.currency]);
export function time(m: number) {
  const n = Math.round(m);
  return [Math.floor(n / 60) % 24, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export const clock = (m: number) =>
  time(m) + (m >= 1440 ? " (+" + Math.floor(m / 1440) + " d)" : "");
export const duration = (minutes: number) => {
  const m = Math.round(minutes);
  return m < 60
    ? m + " min"
    : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
};
export const minutes = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export function addDate(date: string, days: number) {
  if (!date) return "";
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function withTrip(p: Plan, t: Partial<Trip>): Plan {
  return { ...p, t: { ...p.t, ...t } };
}
export function share(p: Plan) {
  const publicPlan = {
    ...p,
    edits: {},
    origin: "",
    date: "",
    s: {
      ...p.s,
      classes: [],
      spent: 0,
      point: p.s.point === "Mapa" ? "Estación" : p.s.point,
      coords: null,
    },
  };
  const bytes = new TextEncoder().encode(
    JSON.stringify(schema.parse(publicPlan)),
  );
  return (
    "#viaje=" +
    btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "")
  );
}
export function readShare(hash: string) {
  if (!/^#viaje=[a-zA-Z0-9_-]{1,12000}$/.test(hash))
    throw Error("Enlace no válido");
  const json = new TextDecoder().decode(
    Uint8Array.from(
      atob(hash.slice(7).replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    ),
  );
  const p = schema.parse(JSON.parse(json));
  return {
    ...p,
    date: "",
    origin: "",
    edits: {},
    s: {
      ...p.s,
      classes: [],
      spent: 0,
      coords: null,
      point: p.s.point === "Mapa" ? ("Estación" as const) : p.s.point,
    },
  };
}
