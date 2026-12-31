import { useMemo, useRef, useState } from "react";
import { ArrowRight, Clock3, MapPin, Settings2, X } from "lucide-react";
import { interests as categories, places } from "../data/catalog";
import { city, clock, duration, fmt, place, withTrip } from "../models/plan";
import {
  queryCalendar,
  queryDays,
  queryFromPlan,
  withEndpoints,
  type TripQuery,
} from "../models/trip-query";
import { routeComparison } from "../engine/routes";
import { budgetLimit } from "../engine/recommendations";
import { useApp } from "../state/store";
import { CityOptions, Photo } from "./UI";
import { ClearRoute } from "./ClearRoute";
import { TravelForm } from "./TravelForm";
import {
  RouteMap,
  legSummary,
  comparisonLabel,
  type RouteMapControls,
} from "./RouteMap";
import { calendarError, tourismDays } from "../engine/calendar";
import { Compare } from "./Planner";
import { RoutePreferences } from "./RoutePreferences";
import styles from "./RoutePicker.module.css";

export function RoutePicker() {
  const { plan, tripQuery, set } = useApp();
  // El modo de búsqueda se decide al abrir, nunca al editar la primera ciudad.
  const [query, seed] = useState(() =>
    plan.mode === "tour" ? tripQuery : null,
  );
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
        seed(null);
        setNewTrip(false);
        reset((n) => n + 1);
      }}
      newTrip={newTrip}
      changeTrip={(next, draft) => {
        if (newTrip === changedCities) seed(draft);
        if (!next) {
          const current = queryFromPlan(plan);
          set({
            tripQuery: changedCities
              ? {
                  ...current,
                  start: draft.start,
                  end: draft.end,
                  free: draft.free,
                  travelers: draft.travelers,
                  budget: draft.budget,
                  startDays: draft.startDays,
                  endDays: draft.endDays,
                  freeFrom: draft.freeFrom,
                }
              : query,
          });
        }
        setNewTrip(next);
      }}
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
  changeTrip: (value: boolean, draft: TripQuery) => void;
}) {
  const {
    plan: active,
    routeSearch,
    chooseRoute,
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
    !query &&
    !newTrip &&
    !routeSearch?.restored &&
    !routeSearch?.manual &&
    routeSearch?.selected === active
      ? routeSearch
      : null;
  const source = previous?.origin ?? active;
  const p = useMemo(
    () =>
      newTrip
        ? withTrip(
            { ...source, edits: {} },
            {
              route: [],
              transfers: undefined,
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
  const [draft, setDraft] = useState<TripQuery>(() => {
    const base = queryFromPlan(p);
    const values = !query
      ? base
      : useQueryCities
        ? query
        : {
            ...query,
            startCity: base.startCity,
            returnCity: base.returnCity,
            stops: [],
            required: undefined,
          };
    const matchesSearch = (s: string) =>
      fresh &&
      !!filters.q.trim() &&
      s.localeCompare(filters.q.trim(), "es", { sensitivity: "base" }) === 0;
    const found = places.filter(
      (v) => matchesSearch(v.name) || matchesSearch(v.local),
    );
    return {
      ...values,
      interests: values.interests ??
        previous?.interests ?? [
          ...new Set([
            ...filters.interests,
            ...categories.filter(matchesSearch),
          ]),
        ],
      required:
        values.required ??
        previous?.required ??
        (found.length === 1 ? [found[0].id] : []),
    };
  });
  function change(patch: Partial<TripQuery>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (!short) set({ tripQuery: next });
  }
  const {
    start,
    end,
    free,
    budget,
    travelers,
    interests = [],
    required = [],
    stops: via,
  } = draft;
  const calendar = useMemo(() => queryCalendar(draft), [draft]);
  const from = calendar.startCity;
  const days = queryDays(draft);
  const error = !short && calendarError(days, calendar);
  const personal = interests.length > 0 || required.length > 0;
  const origin = useMemo(() => {
    if (short) return p;
    const route =
      fresh && !via.length
        ? []
        : withEndpoints([...p.t.route, ...via], calendar);
    return withTrip(
      { ...p, date: start },
      { days, budget, travelers, calendar, route },
    );
  }, [p, short, fresh, days, budget, travelers, start, calendar, via]);
  const choices = useMemo(
    () => (error ? [] : routeComparison(origin, from, { interests, required })),
    [origin, from, interests, required, error],
  );
  const count = choices.length;
  const map = useRef<RouteMapControls>(null);
  const previews = choices.filter((x) => x.overBudget).length;
  const suggestedBudget = previews
    ? Math.ceil(Math.max(...choices.map((x) => x.sim.total)))
    : null;
  const labels = choices.map((x, i) => ({
    name: "Ruta " + (i + 1),
    plan: x.plan,
  }));
  function edit() {
    if (short) return open("study");
    if (!error) {
      const visits = [...new Set([...p.t.visits, ...required])];
      const route = withEndpoints(
        [...origin.t.route, ...visits.map((id) => place(id).city)],
        calendar,
      );
      if (previous) {
        const selectedRoute = withEndpoints(
          [...active.t.route, ...route],
          calendar,
        );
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
          <button
            className="textBtn"
            onClick={() => changeTrip(!newTrip, draft)}
          >
            {newTrip ? "Volver a mis destinos" : "Explorar otros destinos"}
          </button>
        </div>
      )}
      {!short ? (
        <TravelForm
          t={origin.t}
          calendar={calendar}
          change={change}
          start={start}
          end={end}
          dates={(a, b) => {
            change({
              start: a,
              end: b,
              free:
                !a && !b && !error
                  ? Math.max(0, tourismDays(days, calendar))
                  : free,
            });
          }}
          free={free}
          setFree={(free) => change({ free })}
          setBudget={(budget) => change({ budget })}
          setTravelers={(travelers) => change({ travelers })}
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
        <div className={styles.preview}>
          <p aria-live="polite">
            {previews === count
              ? count === 1
                ? "La ruta supera tu presupuesto."
                : "Estas rutas superan tu presupuesto."
              : previews === 1
                ? "Una ruta supera tu presupuesto."
                : previews + " rutas superan tu presupuesto."}{" "}
            Tu límite sigue en <b>{fmt(budget, p)}</b>. Puedes comparar los
            recorridos y ajustar el límite antes de elegir.
          </p>
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => map.current?.reveal(0)}
            >
              <MapPin size={16} />{" "}
              {count === 1
                ? "Ver ruta en el mapa"
                : "Ver " + count + " rutas en el mapa"}
            </button>
            <button
              type="button"
              className="textBtn"
              onClick={() => change({ budget: suggestedBudget })}
            >
              Probar con {fmt(suggestedBudget, p)}
            </button>
            <button
              type="button"
              className="textBtn"
              onClick={() => change({ budget: 0 })}
            >
              Quitar límite
            </button>
          </div>
        </div>
      )}
      {!short && (
        <div className={styles.via}>
          <label className="field">
            <span>Paradas intermedias</span>
            <select
              aria-label="Añadir parada intermedia"
              value=""
              disabled={origin.t.route.length >= 42}
              onChange={(e) => {
                if (e.target.value) change({ stops: [...via, e.target.value] });
              }}
            >
              <option value="">Añadir ciudad</option>
              <CityOptions
                except={[...origin.t.route, from, calendar.returnCity]}
              />
            </select>
          </label>
          <div className="row">
            {origin.t.route
              .filter((id) => id !== from && id !== calendar.returnCity)
              .map((id) =>
                via.includes(id) ? (
                  <button
                    key={id}
                    type="button"
                    className="btn"
                    aria-label={"Quitar parada en " + city(id).name}
                    onClick={() =>
                      change({ stops: via.filter((v) => v !== id) })
                    }
                  >
                    {city(id).name} <X />
                  </button>
                ) : (
                  <span key={id}>{city(id).name}</span>
                ),
              )}
          </div>
        </div>
      )}
      <div className="row apart">
        <strong>
          {previews
            ? count === 1
              ? "1 ruta para comparar"
              : count + " rutas para comparar"
            : count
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
        onInterests={(interests) => change({ interests })}
        onRequired={(required) => change({ required })}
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
      {!error && count < 3 && (
        <p className="alert">
          {count === 0
            ? "No hay rutas que encajen con estos límites."
            : count === 1
              ? "Encontramos una ruta para estas fechas."
              : "Encontramos dos rutas para estas fechas."}{" "}
          Prueba con más tiempo, otro presupuesto o menos lugares
          imprescindibles.
        </p>
      )}
      {count > 0 && (
        <RouteMap
          ref={map}
          key={previews || calendar.returnCity ? "anchored" : "open"}
          choices={choices}
          initialOpen={
            !!previews || !!origin.t.route.length || !!calendar.returnCity
          }
        />
      )}
      <div className={styles.options}>
        {choices.map(
          (
            {
              plan,
              sim,
              stops,
              minutes,
              modes,
              cover,
              visits,
              matched,
              overBudget,
            },
            i,
          ) => {
            const newCity = plan.t.route.filter(
              (id) => !p.t.route.includes(id),
            );
            const name = "Ruta " + (i + 1);
            const pending = short
              ? !sim.o.confirmed
              : sim.items.some((a) => a.pending);
            const recommended =
              !overBudget &&
              personal &&
              i === 0 &&
              (!interests.length || matched.length > 0);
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
                  {!short && comparisonLabel(choices, i) && (
                    <p className={styles.match}>
                      {comparisonLabel(choices, i)}
                    </p>
                  )}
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
                      {short
                        ? modes.join(" · ")
                        : legSummary(sim.r.legs) || "Visita local"}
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
                  {overBudget && (
                    <p className={styles.excess}>
                      Supera el límite en {fmt(overBudget, plan)}
                    </p>
                  )}
                  {!short && (
                    <button
                      className={overBudget ? "btn" : "textBtn"}
                      type="button"
                      onClick={() => map.current?.reveal(i + 1)}
                    >
                      <MapPin size={16} /> Ver ruta {i + 1} en el mapa
                    </button>
                  )}
                  {!overBudget && (
                    <button
                      className="primary"
                      onClick={() => {
                        chooseRoute(plan, {
                          origin,
                          from,
                          interests,
                          required,
                          number: i + 1,
                        });
                        go("Mi itinerario");
                        toast(name + " seleccionada · " + fmt(sim.total, plan));
                      }}
                    >
                      Elegir ruta {i + 1} <ArrowRight size={17} />
                    </button>
                  )}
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
