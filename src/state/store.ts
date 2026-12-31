import { create } from "zustand";
import {
  initial,
  example,
  readShare,
  schema,
  toggle,
  place,
  type Plan,
  type Study,
} from "../models/plan";
import { type Trip } from "../engine/trip";
import { querySchema } from "../models/trip-query";
import {
  bindNavigation,
  clearSharedLink,
  returnToPreviousView,
} from "./navigation";
import { z } from "zod";

export type Page =
  | "Explorar"
  | "Mapa"
  | "Guardados"
  | "Mi itinerario"
  | "Presupuesto"
  | "Gantt"
  | "Curva S"
  | "Simulador";
export type Dialog =
  | "help"
  | "filters"
  | "context"
  | "detail"
  | "proposal"
  | "compare"
  | "versions"
  | "share"
  | "examples"
  | "city"
  | "cities"
  | "tutorial"
  | "collection"
  | "point"
  | "activity"
  | "reset"
  | "near"
  | "study"
  | "costs";
export const collections = [
  "Lugares para explorar",
  "Gratis cerca de mí",
  "Tengo una tarde libre",
  "Escapadas desde mi ciudad",
  "Museos y experiencias según mi carrera",
  "Puertos, barcos y museos marítimos",
  "Todo el catálogo",
];
export const blank = {
  q: "",
  collection: 0,
  interests: [] as string[],
  country: "",
  price: "",
  duration: "",
  distance: "",
  transport: "",
  near: "",
  city: "",
  onlyKnown: false,
};
type Filters = typeof blank;
const searchSchema = z.object({
  origin: schema,
  from: z.string(),
  interests: z.array(z.string()),
  required: z.array(z.string()).max(200),
  number: z.number().int().min(1).max(3),
  manual: z.boolean().optional(),
});
type Search = z.infer<typeof searchSchema>;
const persisted = z.object({
  plan: schema,
  other: schema,
  tripQuery: querySchema.nullable().default(null).catch(null),
  saved: z.array(z.string()).max(200),
  history: z.array(z.string()).max(40),
  ticketHistory: z
    .array(
      z.object({
        id: z.string(),
        at: z.number().int().nonnegative().max(8640000000000000),
      }),
    )
    .max(40)
    .catch([]),
  comparison: searchSchema.nullish().catch(null),
  dark: z.boolean(),
  versions: z
    .array(z.object({ name: z.string().max(80), plan: schema }))
    .max(20),
});
type Stored = z.infer<typeof persisted>;
type State = Omit<Stored, "comparison"> & {
  page: Page;
  routeSearch: (Search & { selected: Plan; restored?: boolean }) | null;
  chooseRoute: (plan: Plan, search: Search) => void;
  recordTicket: (id: string) => void;
  plannerTab: number;
  dialog: Dialog | null;
  selected: string;
  selectedCity: string;
  candidate: Plan | null;
  filters: Filters;
  notice: string;
  ready: boolean;
  past: Plan[];
  future: Plan[];
  guide: number;
  focus: string;
  activityId: string;
  outingPreset: number;
  mapKey: number;
  set: (v: Partial<State>) => void;
  go: (page: Page) => void;
  back: () => void;
  open: (dialog: Dialog | null) => void;
  toast: (msg: string) => void;
  update: (patch: Partial<Plan>) => void;
  trip: (patch: Partial<Trip>) => void;
  study: (patch: Partial<Study>) => void;
  filter: (patch: Partial<Filters>) => void;
  fav: (id: string) => void;
  detail: (id: string) => void;
  load: (n: number) => void;
  switchMode: () => void;
  undo: (redo?: boolean) => void;
};
let timer: ReturnType<typeof setTimeout>;
export const useApp = create<State>((set, get) => ({
  plan: initial,
  other: example(1),
  saved: [],
  history: [],
  ticketHistory: [],
  dark: false,
  versions: [],
  ready: false,
  page: "Explorar",
  tripQuery: null,
  routeSearch: null,
  chooseRoute: (plan, search) => {
    get().update(plan);
    set({ routeSearch: { ...search, selected: get().plan } });
  },
  recordTicket: (id) =>
    set((state) => ({
      ticketHistory: [
        { id, at: Date.now() },
        ...state.ticketHistory.filter((row) => row.id !== id),
      ].slice(0, 40),
    })),
  plannerTab: 1,
  dialog: null,
  selected: "",
  selectedCity: "",
  candidate: null,
  filters: blank,
  notice: "",
  past: [],
  future: [],
  guide: -1,
  focus: "",
  activityId: "",
  outingPreset: 0,
  mapKey: 0,
  set,
  go: (page) => {
    set({
      page,
      dialog: null,
      plannerTab: page === get().page ? get().plannerTab : 1,
    });
    window.scrollTo({ top: 0 });
  },
  back: () => returnToPreviousView(() => get().go("Explorar")),
  open: (dialog) => set({ dialog }),
  toast: (notice) => {
    clearTimeout(timer);
    set({ notice });
    timer = setTimeout(() => set({ notice: "" }), 4200);
  },
  update: (patch) =>
    set((v) => ({
      plan: { ...v.plan, ...patch },
      tripQuery: v.plan.mode === "tour" ? null : v.tripQuery,
      past: [...v.past.slice(-39), v.plan],
      future: [],
    })),
  trip: (patch) => get().update({ t: { ...get().plan.t, ...patch } }),
  study: (patch) => {
    const { plan, update } = get();
    const s = { ...plan.s, ...patch };
    update({
      s,
      ...(plan.mode === "study"
        ? {
            t: {
              ...plan.t,
              days: s.nights + 1,
              home: s.included ? s.base : "",
              budget: s.cap,
            },
          }
        : {}),
    });
  },
  filter: (patch) =>
    set((v) => ({ filters: { ...v.filters, ...patch }, mapKey: v.mapKey + 1 })),
  fav: (id) => {
    const added = !get().saved.includes(id);
    set((v) => ({ saved: toggle(v.saved, id) }));
    get().toast(added ? "Lugar guardado" : "Lugar quitado de Guardados");
  },
  detail: (id) =>
    set((v) => ({
      selected: id,
      history: [id, ...v.history.filter((x) => x !== id)].slice(0, 40),
      dialog: "detail",
    })),
  load: (n) => {
    const p = example(n),
      { plan, update, go, toast } = get();
    if (plan.mode !== p.mode) set({ other: plan });
    update(p);
    set({ filters: blank, focus: "", guide: n === 0 ? 0 : -1 });
    go(n === 2 ? "Simulador" : "Explorar");
    toast(
      n === 0
        ? "Abre una ficha y guarda dos lugares para comenzar."
        : "Parámetros de demostración cargados. Puedes editarlos.",
    );
  },
  switchMode: () => {
    const { other, plan } = get();
    set({
      other: plan,
      plan: {
        ...(other.mode !== plan.mode
          ? other
          : example(plan.mode === "tour" ? 1 : 0)),
        rates: plan.rates,
        currency: plan.currency,
      },
      past: [],
      future: [],
      filters: blank,
      guide: -1,
      focus: "",
    });
    get().go("Explorar");
  },
  undo: (redo = false) => {
    const { plan, past, future } = get(),
      src = redo ? future : past;
    if (src.length)
      set({
        plan: src[src.length - 1],
        tripQuery: plan.mode === "tour" ? null : get().tripQuery,
        past: redo ? [...past, plan] : past.slice(0, -1),
        future: redo ? future.slice(0, -1) : [...future, plan],
      });
  },
}));
const key = "turismoeuropa-v1";
export function hydrate() {
  const { set, toast } = useApp.getState();
  const load = () => {
    if (location.hash.startsWith("#viaje=")) {
      try {
        const plan = readShare(location.hash);
        set({ candidate: plan, dialog: "share" });
      } catch {
        clearSharedLink();
        toast("El enlace no es válido. Se conserva tu plan.");
      }
    }
  };
  try {
    const json = localStorage.getItem(key);
    if (json) {
      const { comparison, ...v } = persisted.parse(JSON.parse(json));
      set({
        ...v,
        routeSearch:
          comparison &&
          comparison.required.every(place) &&
          comparison.from === (comparison.origin.t.calendar?.startCity ?? "")
            ? { ...comparison, selected: v.plan, restored: true }
            : null,
        saved: v.saved.filter(place),
        history: v.history.filter(place),
        ticketHistory: v.ticketHistory.filter((row) => place(row.id)?.tickets),
      });
    }
  } catch {
    toast("No se pudo recuperar el guardado local.");
  }
  const unbindNavigation = bindNavigation(useApp);
  load();
  set({ ready: true });
  window.addEventListener("hashchange", load);
  let failed = false;
  const off = useApp.subscribe(
    ({
      plan,
      other,
      tripQuery,
      saved,
      history,
      ticketHistory,
      routeSearch,
      dark,
      versions,
    }) => {
      if (failed) return;
      try {
        localStorage.setItem(
          key,
          JSON.stringify({
            plan,
            other,
            tripQuery,
            saved,
            history,
            ticketHistory,
            comparison:
              routeSearch?.selected === plan
                ? searchSchema.parse(routeSearch)
                : null,
            dark,
            versions,
          }),
        );
      } catch {
        failed = true;
        toast(
          "El almacenamiento local no está disponible. Guarda una copia del plan.",
        );
      }
    },
  );
  return () => {
    unbindNavigation();
    off();
    window.removeEventListener("hashchange", load);
  };
}
