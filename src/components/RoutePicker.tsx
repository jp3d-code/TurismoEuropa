import { useMemo, useState } from "react";
import { ArrowRight, Clock3, MapPin, Settings2 } from "lucide-react";
import { interests as categories, places } from "../data/catalog";
import {
  addDate,
  city,
  clock,
  duration,
  fmt,
  place,
  withTrip,
} from "../models/plan";
import { baseForOuting } from "../models/windows";
import { routeChoices } from "../engine/routes";
import { budgetLimit } from "../engine/recommendations";
import { useApp, type TripQuery } from "../state/store";
import { Photo } from "./UI";
import { ClearRoute } from "./ClearRoute";
import { TravelForm } from "./TravelForm";
import { RouteMap } from "./RouteMap";
import {
  calendarDays,
  calendarError,
  emptyCalendar,
  tourismDays,
  type TravelCalendar,
} from "../engine/calendar";
import { Compare } from "./Planner";
import { RoutePreferences } from "./RoutePreferences";
import styles from "./RoutePicker.module.css";

export function RoutePicker() {
  const { plan, tripQuery, page } = useApp();
  const query =
    page === "Explorar" && plan.mode === "tour" && tripQuery?.plan === plan
      ? tripQuery
      : null;
  const changedCities =
    !!query &&
    !!plan.t.route.length &&
    (query.startCity !== plan.t.route[0] ||
      query.returnCity !== plan.t.route.at(-1));
  const [revision, reset] = useState(0);
  const [newTrip, setNewTrip] = useState(changedCities);
  return (
    <RouteOptions
      key={String(newTrip) + revision}
      query={query}
      useQueryCities={newTrip === changedCities}
      reset={() => {
        setNewTrip(false);
        reset((n) => n + 1);
      }}
      newTrip={newTrip}
      changeTrip={setNewTrip}
    />
  );
}

function RouteOptions({
  query,
  useQueryCities,
  newTrip,
  changeTrip,
  reset,
}: {
  query: TripQuery | null;
  useQueryCities: boolean;
  reset: () => void;
  newTrip: boolean;
  changeTrip: (value: boolean) => void;
}) {
  const {
    plan: active,
    routeSearch,
    filters,
    saved,
    update,
    go,
    open,
    toast,
    set,
  } = useApp();
  // Keep the same three choices until the traveler edits the selected plan.
  const previous =
    !query && !newTrip && routeSearch?.selected === active ? routeSearch : null;
  const source = previous?.origin ?? active;
  const p = useMemo(
    () =>
      newTrip
        ? withTrip(
            { ...source, edits: {} },
            {
              route: [],
              visits: [],
              optional: [],
              tickets: undefined,
              calendar: source.t.calendar
                ? { ...source.t.calendar, startCity: "", returnCity: "" }
                : undefined,
            },
          )
        : source,
    [newTrip, source],
  );
  const short = p.mode === "study";
  const fresh = !short && !p.t.route.length;
  const [calendar, changeCalendar] = useState<TravelCalendar>(() => {
    if (query && useQueryCities)
      return {
        ...(p.t.calendar ?? emptyCalendar),
        startCity: query.startCity,
        returnCity: query.returnCity,
      };
    return (
      p.t.calendar ?? {
        ...emptyCalendar,
        startCity:
          p.t.route[0] ||
          previous?.from ||
          baseForOuting(filters.q, filters.city),
        returnCity: p.t.route.at(-1) || "",
      }
    );
  });
  const from = calendar.startCity;
  const [start, setStart] = useState(query?.start ?? p.date);
  const [end, setEnd] = useState(
    () => query?.end ?? addDate(p.date, p.t.days - 1),
  );
  const [free, setFree] = useState(() =>
    Math.max(0, tourismDays(p.t.days, calendar)),
  );
  const days =
    start || end
      ? calendarDays(start, end)
      : free + calendar.startDays + calendar.endDays + 1;
  const error = !short && calendarError(days, calendar);
  const [budget, setBudget] = useState(p.t.budget);
  const [travelers, setTravelers] = useState(query?.travelers ?? p.t.travelers);
  const matchesSearch = (s: string) =>
    fresh &&
    !!filters.q.trim() &&
    s.localeCompare(filters.q.trim(), "es", { sensitivity: "base" }) === 0;
  const [interests, setInterests] = useState(
    () =>
      previous?.interests ?? [
        ...new Set([...filters.interests, ...categories.filter(matchesSearch)]),
      ],
  );
  const [required, setRequired] = useState<string[]>(() => {
    if (previous) return previous.required;
    const found = places.filter(
      (v) => matchesSearch(v.name) || matchesSearch(v.local),
    );
    return found.length === 1 ? [found[0].id] : [];
  });
  const personal = interests.length > 0 || required.length > 0;
  const origin = useMemo(() => {
    if (short) return p;
    const first = calendar.startCity,
      last = calendar.returnCity;
    const stops = p.t.route.filter((id) => id !== first && id !== last);
    const route = fresh
      ? []
      : [
          ...(first ? [first] : []),
          ...stops,
          ...(last && (last !== first || stops.length) ? [last] : []),
        ];
    return withTrip(
      { ...p, date: start },
      { days, budget, travelers, calendar, route },
    );
  }, [p, short, fresh, days, budget, travelers, start, calendar]);
  const choices = useMemo(
    () => (error ? [] : routeChoices(origin, from, { interests, required })),
    [origin, from, interests, required, error],
  );
  const count = choices.length;
  // Identifica si solo el presupuesto impide la búsqueda. Nunca se cambia el
  // tope del viajero sin que lo pida y el plan se guarda al elegir la ruta.
  const suggestedBudget = useMemo(() => {
    if (short || count || error) return null;
    const candidates = routeChoices(
      withTrip(origin, { budget: 10_000_000 }),
      from,
      { interests, required },
    );
    if (!candidates.length) return null;
    const estimate = Math.ceil(Math.max(...candidates.map((x) => x.sim.total)));
    return estimate > origin.t.budget ? estimate : null;
  }, [short, count, error, origin, from, interests, required]);
  const labels = choices.map((x, i) => ({
    name: "Ruta " + (i + 1),
    plan: x.plan,
  }));
  function edit() {
    if (short) return open("study");
    if (!error) {
      const visits = [...new Set([...p.t.visits, ...required])];
      const finish = calendar.returnCity;
      const middle = [
        ...new Set([...origin.t.route, ...visits.map((id) => place(id).city)]),
      ].filter((id) => id !== from && id !== finish);
      const route = [
        ...(from ? [from] : []),
        ...middle,
        ...(finish && (finish !== from || middle.length) ? [finish] : []),
      ];
      if (previous) {
        const activeStops = [...new Set([...active.t.route, ...middle])].filter(
          (id) => id !== from && id !== finish,
        );
        const selectedRoute = [
          ...(from ? [from] : []),
          ...activeStops,
          ...(finish && (finish !== from || activeStops.length)
            ? [finish]
            : []),
        ];
        update(
          withTrip(
            { ...active, date: start },
            {
              days,
              budget,
              travelers,
              calendar: {
                ...calendar,
                startCity: selectedRoute[0] || "",
                returnCity: selectedRoute.at(-1) || "",
              },
              route: selectedRoute,
              visits: [...new Set([...active.t.visits, ...visits])],
            },
          ),
        );
      } else update(withTrip(origin, { visits, route }));
    }
    set({ page: "Simulador", dialog: null, plannerTab: 0 });
    window.scrollTo({ top: 0 });
  }
  return (
    <div className={styles.root}>
      {!short && source.t.route.length > 0 && (
        <div className="row apart">
          <span className={styles.summary}>
            {newTrip
              ? "Tu plan actual se conserva hasta que elijas otra ruta."
              : "Se mantienen los destinos de tu plan actual."}
          </span>
          <button className="textBtn" onClick={() => changeTrip(!newTrip)}>
            {newTrip ? "Volver a mis destinos" : "Explorar otros destinos"}
          </button>
        </div>
      )}
      {!short ? (
        <TravelForm
          t={origin.t}
          calendar={calendar}
          change={(patch) => changeCalendar((c) => ({ ...c, ...patch }))}
          start={start}
          end={end}
          dates={(a, b) => {
            if (!a && !b && days > 0)
              setFree(Math.max(0, tourismDays(days, calendar)));
            setStart(a);
            setEnd(b);
          }}
          free={free}
          setFree={setFree}
          setBudget={setBudget}
          setTravelers={setTravelers}
        />
      ) : (
        <p className={styles.summary}>
          Desde {city(p.s.base).name} · {clock(p.s.start)} –{" "}
          {clock(p.s.end + p.s.nights * 1440)}
          {" · Límite de gasto "}
          {fmt(budgetLimit(p), p)}
        </p>
      )}
      {suggestedBudget && (
        <div className="tip row apart">
          <span>
            Con {fmt(budget, p)} para todo el grupo no hay rutas disponibles.
          </span>
          <button className="btn" onClick={() => setBudget(suggestedBudget)}>
            Probar con {fmt(suggestedBudget, p)}
          </button>
        </div>
      )}
      <div className="row apart">
        <strong>
          {count
            ? count === 1
              ? "1 ruta disponible"
              : count + " rutas disponibles"
            : "Preferencias del recorrido"}
        </strong>
        <ClearRoute onClear={reset} draft={error ? undefined : origin} />
      </div>
      <RoutePreferences
        interests={interests}
        required={required}
        onInterests={setInterests}
        onRequired={setRequired}
        fixed={p.t.visits}
        saved={saved}
      />
      {personal && count > 0 && (
        <p className={styles.summary} aria-live="polite">
          {required.length > 0 &&
            "Todas incluyen tus lugares imprescindibles. "}
          {interests.length > 0 && !choices[0].matched.length
            ? "No hay coincidencias con tus intereses dentro de estos límites. Te mostramos otras visitas posibles."
            : interests.length > 0
              ? "La recomendación tiene en cuenta tus intereses, el costo y los traslados."
              : "Comparamos el costo y el tiempo de traslado para recomendarte una ruta."}
        </p>
      )}
      {!error && !suggestedBudget && count < 3 && (
        <p className="alert">
          {count === 0
            ? "No hay rutas que encajen con estos límites."
            : count === 1
              ? "Encontramos una ruta que encaja con el plan."
              : "Encontramos dos rutas que encajan con el plan."}{" "}
          Prueba con más tiempo, otro presupuesto o menos lugares
          imprescindibles.
        </p>
      )}
      {count > 0 && <RouteMap choices={choices} />}
      <div className={styles.options}>
        {choices.map(
          ({ plan, sim, stops, minutes, modes, cover, visits, matched }, i) => {
            const newCity = plan.t.route.filter(
              (id) => !p.t.route.includes(id),
            );
            const name = "Ruta " + (i + 1);
            const pending = short
              ? !sim.o.confirmed
              : sim.items.some((a) => a.pending);
            const recommended =
              personal && i === 0 && (!interests.length || matched.length > 0);
            return (
              <article key={name} className={styles.option} aria-label={name}>
                <div className={styles.picture}>
                  <Photo id={cover} priority />
                  <b className={recommended ? styles.recommended : undefined}>
                    {name}
                    {recommended ? " · Recomendada" : ""}
                  </b>
                </div>
                <div className={styles.body}>
                  <h3>{stops.join(" → ")}</h3>
                  {interests.length > 0 && (
                    <p className={styles.match}>
                      {matched.length} de {interests.length}{" "}
                      {interests.length === 1 ? "interés" : "intereses"}
                      {matched.length > 0
                        ? " · " + matched.join(" · ")
                        : " · Otras visitas"}
                    </p>
                  )}
                  {!short && visits.length > 0 && (
                    <p className={styles.note}>
                      {visits.map((id) => place(id).name).join(" · ")}
                    </p>
                  )}
                  {!fresh && !short && newCity.length > 0 && (
                    <p className={styles.note}>
                      Parada adicional en{" "}
                      {newCity.map((id) => city(id).name).join(", ")}
                    </p>
                  )}
                  <div className={styles.facts}>
                    <span>
                      <MapPin size={15} />
                      {modes.length ? modes.join(" · ") : "Visita local"}
                    </span>
                    <span>
                      <Clock3 size={15} />
                      {short
                        ? "Regreso " + clock(sim.o.back)
                        : minutes
                          ? duration(minutes) + " de traslado"
                          : "Sin traslados entre ciudades"}
                    </span>
                  </div>
                  <div className={styles.price}>
                    <strong>{fmt(sim.total, plan)}</strong>
                    <small>
                      {pending ? "Estimado por confirmar" : "Total estimado"}
                    </small>
                  </div>
                  <button
                    className="primary"
                    onClick={() => {
                      update(plan);
                      set({
                        routeSearch: {
                          origin,
                          selected: useApp.getState().plan,
                          from,
                          interests,
                          required,
                        },
                      });
                      go("Mi itinerario");
                      toast(name + " seleccionada · " + fmt(sim.total, plan));
                    }}
                  >
                    Elegir ruta {i + 1} <ArrowRight size={17} />
                  </button>
                </div>
              </article>
            );
          },
        )}
      </div>
      <div className={styles.bottom}>
        <small>
          Estimaciones del grupo. Verifica precios, horarios y reservas. No se
          incluyen vuelos desde Latinoamérica.
        </small>
        {!newTrip && !error && (
          <button className="btn" onClick={edit}>
            <Settings2 />{" "}
            {fresh && !previous ? "Armar mi viaje" : "Ajustar preferencias"}
          </button>
        )}
      </div>
      {count > 1 && (
        <details className={styles.compare}>
          <summary>Comparar costos, tiempo y comodidad</summary>
          <Compare routes={labels} />
        </details>
      )}
    </div>
  );
}
