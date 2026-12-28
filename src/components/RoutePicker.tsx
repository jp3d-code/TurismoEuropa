import { useMemo, useState } from "react";
import { ArrowRight, Clock3, MapPin, Settings2 } from "lucide-react";
import { cities, interests as categories, places } from "../data/catalog";
import { city, clock, duration, fmt, place, withTrip } from "../models/plan";
import { baseForOuting } from "../models/windows";
import { routeChoices } from "../engine/routes";
import { budgetLimit } from "../engine/recommendations";
import { useApp } from "../state/store";
import { Field, Num, Photo } from "./UI";
import { Cash } from "./Settings";
import { Compare } from "./Planner";
import { RoutePreferences } from "./RoutePreferences";
import styles from "./RoutePicker.module.css";

export function RoutePicker() {
  const [newTrip, setNewTrip] = useState(false);
  return (
    <RouteOptions
      key={String(newTrip)}
      newTrip={newTrip}
      changeTrip={setNewTrip}
    />
  );
}

function RouteOptions({
  newTrip,
  changeTrip,
}: {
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
    !newTrip && routeSearch?.selected === active ? routeSearch : null;
  const source = previous?.origin ?? active;
  const p = useMemo(
    () =>
      newTrip
        ? withTrip(
            { ...source, edits: {} },
            { route: [], visits: [], optional: [] },
          )
        : source,
    [newTrip, source],
  );
  const short = p.mode === "study";
  const fresh = !short && !p.t.route.length;
  const [from, setFrom] = useState(
    () => previous?.from ?? baseForOuting(filters.q, filters.city),
  );
  const [days, setDays] = useState(p.t.days);
  const [budget, setBudget] = useState(p.t.budget);
  const [travelers, setTravelers] = useState(p.t.travelers);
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
  const origin = useMemo(
    () => (fresh ? withTrip(p, { days, budget, travelers }) : p),
    [p, fresh, days, budget, travelers],
  );
  const choices = useMemo(
    () => routeChoices(origin, fresh ? from : "", { interests, required }),
    [origin, fresh, from, interests, required],
  );
  const count = choices.length;
  const labels = choices.map((x, i) => ({
    name: "Ruta " + (i + 1),
    plan: x.plan,
  }));
  function edit() {
    if (short) return open("study");
    if (fresh && !previous)
      update({
        t: {
          ...p.t,
          days,
          travelers,
          budget,
          visits: required,
          route: [
            ...new Set([
              ...(from ? [from] : []),
              ...required.map((id) => place(id).city),
            ]),
          ],
        },
      });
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
      {fresh ? (
        <div className={styles.fields}>
          <Field label="Salida">
            <select value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="">Cualquiera</option>
              {[...cities]
                .sort((a, b) => a.name.localeCompare(b.name, "es"))
                .map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </Field>
          <Num label="Días" value={days} min={1} max={60} onChange={setDays} />
          <Num
            label="Viajeros"
            value={travelers}
            min={1}
            max={30}
            onChange={setTravelers}
          />
          <Cash label="Presupuesto" value={budget} onChange={setBudget} />
        </div>
      ) : (
        <p className={styles.summary}>
          {short
            ? "Desde " +
              city(p.s.base).name +
              " · " +
              clock(p.s.start) +
              " – " +
              clock(p.s.end + p.s.nights * 1440)
            : p.t.days +
              " días · " +
              p.t.travelers +
              (p.t.travelers === 1 ? " viajero" : " viajeros")}
          {" · Límite de gasto "}
          {fmt(budgetLimit(p), p)}
        </p>
      )}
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
      {count < 3 && (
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
        {!newTrip && (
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
