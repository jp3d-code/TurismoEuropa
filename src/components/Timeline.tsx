import { useState } from "react";
import {
  CalendarDays,
  Plus,
  ArrowRightLeft,
  Route,
  Pencil,
  Trash2,
  LockKeyhole,
  Clock3,
  MapPin,
  ArrowRight,
  Utensils,
  BedDouble,
  Share2,
  Compass,
  MapPinPlus,
  ChevronDown,
} from "lucide-react";
import { dayKind } from "../engine/calendar";
import { TransferPicker } from "./TransferPicker";
import { useApp } from "../state/store";
import {
  time,
  clock,
  fmt,
  addDate,
  duration,
  place,
  city,
  type Edit,
} from "../models/plan";
import type { Simulation, Activity } from "../engine/schedule";
import { departure, limit } from "../engine/outing";
import { Deliverables } from "./Deliverables";
import { Empty, Field, Num, demo } from "./UI";
import { ClockInput, Cash } from "./Settings";
import { Issues } from "./Planner";
import { BudgetIdeas } from "./BudgetIdeas";
import { ticketCount } from "../engine/tickets";
import { ClearRoute } from "./ClearRoute";
import { TravelSummary } from "./TravelForm";
import { TicketQuantities } from "./TicketQuantities";
export function ActivityForm({ sim }: { sim: Simulation }) {
  const { activityId: id, plan: p, update, open } = useApp();
  const original = sim.items.find((a) => a.id === id);
  const gap = sim.items.find((a) => a.kind === "libre" && a.duration >= 30);
  const [v, set] = useState<Edit>(
    original || {
      title: "",
      day: gap?.day || 1,
      start: p.mode === "study" ? p.s.start : (gap?.start ?? 780),
      duration: 30,
      price: 0,
    },
  );
  const protectedFlight =
    p.mode === "tour" &&
    !!p.t.calendar &&
    (v.day - 1) * 1440 + v.start + v.duration > (p.t.days - 1) * 1440;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.title.trim() || protectedFlight) return;
        const { title, day, start, duration, price } = v;
        update({
          edits: {
            ...p.edits,
            [id || "new-" + Date.now()]: { title, day, start, duration, price },
          },
        });
        open(null);
      }}
    >
      <Field label="Actividad">
        <input
          required
          maxLength={90}
          placeholder="Ej. Paseo por el centro"
          value={v.title}
          onChange={(e) => set({ ...v, title: e.target.value })}
        />
      </Field>
      <div className="pair">
        <Num
          label="Día"
          min={1}
          max={p.t.days}
          value={v.day}
          onChange={(day) => set({ ...v, day })}
        />
        <ClockInput
          label="Hora de inicio"
          value={v.start}
          onChange={(start) => set({ ...v, start })}
        />
        <Num
          label="Duración (min)"
          min={1}
          max={1440}
          value={v.duration}
          onChange={(duration) => set({ ...v, duration })}
        />
        <Cash
          label="Costo del grupo"
          value={v.price}
          onChange={(price) => set({ ...v, price })}
        />
      </div>
      {protectedFlight && (
        <p role="alert" className="alert">
          El último día está reservado para el vuelo. Elige una fecha y hora
          anteriores.
        </p>
      )}
      <button className="primary" disabled={protectedFlight}>
        Guardar actividad
      </button>
    </form>
  );
}
export function Timeline({ sim }: { sim: Simulation }) {
  const {
      plan: p,
      set,
      go,
      update,
      trip,
      detail,
      open,
      routeSearch,
    } = useApp(),
    { t, s } = p;
  const [calendar, view] = useState(false);
  const student = p.mode === "study",
    o = sim.o;
  function remove(a: Activity) {
    if (a.pid) {
      const visits = t.visits.filter((v) => v !== a.pid);
      trip({
        visits,
        ...(student
          ? { route: [...new Set(visits.map((id) => place(id).city))] }
          : {}),
      });
    } else
      update({
        edits: {
          ...p.edits,
          [a.id]: {
            title: a.title,
            day: a.day,
            start: a.start,
            duration: a.duration,
            price: a.price,
            deleted: true,
          },
        },
      });
  }
  const days = Array.from({ length: t.days }, (_, i) => i + 1);
  const cityDays = sim.r.route.flatMap((id, i) =>
    Array(sim.r.daysByCity[i]).fill(city(id).name),
  );
  const blocks: number[][] = [];
  for (const day of days) {
    const current = blocks.at(-1);
    if (
      !student &&
      current &&
      dayKind(t, day) === "work" &&
      dayKind(t, day - 1) === "work" &&
      cityDays[day - 1] === cityDays[day - 2] &&
      day !== t.days - (t.calendar?.endDays || 0)
    ) {
      current.push(day);
    } else blocks.push([day]);
  }
  const addCity = (
    <button className="btn" onClick={() => open("cities")}>
      <MapPinPlus /> Agregar ciudad
    </button>
  );
  const edit = (id = "") => set({ dialog: "activity", activityId: id });
  return (
    <main className="wrap section">
      <div className="row apart">
        <div>
          <h1>Mi itinerario</h1>
          {!student && !!t.route.length && (
            <p className="itineraryCities">
              {routeSearch?.selected === p && (
                <b>Ruta {routeSearch.number} · </b>
              )}
              <b>
                {new Set(t.route).size}{" "}
                {new Set(t.route).size === 1 ? "ciudad" : "ciudades"}
              </b>{" "}
              · {t.route.map((id) => city(id).name).join(" → ")}
            </p>
          )}
        </div>
        <div className="row">
          {!!(t.route.length || t.visits.length || sim.items.length) && (
            <ClearRoute />
          )}
          <button className="btn" onClick={() => open("share")}>
            <Share2 /> Compartir
          </button>
          {!student && addCity}
          <button className="btn" onClick={() => open("compare")}>
            <ArrowRightLeft /> Ver 3 rutas
          </button>
          <button className="primary" onClick={() => go("Simulador")}>
            <Route /> Simulador
          </button>
        </div>
      </div>
      {!sim.items.length ? (
        <Empty title="¿Qué lugar te gustaría conocer?">
          <p>Empieza con una visita o abre una ruta de ejemplo.</p>
          <button className="primary" onClick={() => go("Explorar")}>
            Descubrir lugares
          </button>
          <button className="btn" onClick={() => open("examples")}>
            Ver ejemplos
          </button>
        </Empty>
      ) : (
        <>
          <TicketQuantities sim={sim} collapsible />
          <Deliverables sim={sim} />
          {!student && t.calendar && <TravelSummary t={t} />}
          {!student && t.route.length > 1 && (
            <TransferPicker sim={sim} collapsible />
          )}
          <BudgetIdeas sim={sim} />
          <div className="row apart subline">
            <div className="switch">
              <button aria-pressed={!calendar} onClick={() => view(false)}>
                <Clock3 /> Línea de tiempo
              </button>
              <button aria-pressed={calendar} onClick={() => view(true)}>
                <CalendarDays /> Calendario
              </button>
            </div>
            <button className="btn" onClick={() => edit()}>
              <Plus /> Agregar actividad
            </button>
          </div>
          <div className={calendar ? "calendarWrap" : "columns itinerary"}>
            <section className={calendar ? "calendar" : "stack"}>
              {blocks.map((group) => {
                const first = group[0],
                  last = group.at(-1)!;
                const cards = group.map((day) => {
                  const date = addDate(p.date, day - 1);
                  return (
                    <div className="box day" key={day}>
                      <h3>
                        Día {day} ·{" "}
                        {student ? city(s.base).name : cityDays[day - 1]}{" "}
                        {date && (
                          <small>
                            {new Date(date + "T12:00").toLocaleDateString(
                              "es-ES",
                              {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                              },
                            )}
                          </small>
                        )}
                      </h3>
                      {sim.items
                        .filter((x) => x.day === day)
                        .map((a) => {
                          const I =
                            a.kind === "clase"
                              ? LockKeyhole
                              : a.kind === "comida"
                                ? Utensils
                                : a.kind === "trayecto"
                                  ? ArrowRight
                                  : a.kind === "visita"
                                    ? MapPin
                                    : a.kind === "descanso"
                                      ? BedDouble
                                      : Clock3;
                          return (
                            <div
                              className={
                                "event " +
                                a.kind +
                                (sim.clashes.has(a.id) ? " conflict" : "")
                              }
                              key={a.id}
                            >
                              <b>{time(a.start)}</b>
                              <span className="eventIcon">
                                <I />
                              </span>
                              <div>
                                {a.pid ? (
                                  <button
                                    className="textBtn"
                                    onClick={() => detail(a.pid!)}
                                  >
                                    {a.title}
                                  </button>
                                ) : (
                                  <strong>{a.title}</strong>
                                )}
                                <small>
                                  {duration(a.duration)} · Hasta las{" "}
                                  {clock(a.start + a.duration)}{" "}
                                  {a.pid &&
                                    " · " +
                                      ticketCount(t, a.pid) +
                                      (ticketCount(t, a.pid) === 1
                                        ? " entrada "
                                        : " entradas ")}
                                  {a.pending && "· Por confirmar"}
                                  {sim.clashes.has(a.id) && " · Solapamiento"}
                                </small>
                              </div>
                              <div className="row">
                                {a.kind !== "clase" && a.kind !== "margen" && (
                                  <b>
                                    {a.pid && place(a.pid).estimate === null
                                      ? "Por confirmar"
                                      : fmt(a.price, p)}
                                  </b>
                                )}
                                {!a.locked && (
                                  <button
                                    className="icon"
                                    title="Editar actividad"
                                    onClick={() => edit(a.id)}
                                  >
                                    <Pencil />
                                  </button>
                                )}
                                {(!a.locked || a.pid) && (
                                  <button
                                    title="Eliminar actividad"
                                    className="icon"
                                    onClick={() => remove(a)}
                                  >
                                    <Trash2 />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  );
                });
                if (student || dayKind(t, first) !== "work") return cards;
                const highlights = sim.items.filter(
                  (item) =>
                    item.day >= first &&
                    item.day <= last &&
                    (item.pid ||
                      item.kind === "otro" ||
                      item.kind === "trayecto" ||
                      sim.clashes.has(item.id)),
                );
                return (
                  <details key={"work" + first} className="box workDays">
                    <summary>
                      <LockKeyhole />
                      <span>
                        <strong>
                          {first === last
                            ? "Día " + first
                            : "Días " + first + " al " + last}{" "}
                          · {cityDays[first - 1]}
                        </strong>
                        <small>
                          Trabajo, estudios o competencia
                          {t.calendar?.freeFrom
                            ? " · Tardes libres desde las " +
                              time(t.calendar.freeFrom)
                            : ""}
                        </small>
                        {highlights.map((a) => (
                          <small key={a.id}>
                            Día {a.day} · {time(a.start)} · {a.title}
                            {sim.clashes.has(a.id) && " · Solapamiento"}
                          </small>
                        ))}
                      </span>
                      <ChevronDown />
                    </summary>
                    {cards}
                  </details>
                );
              })}
            </section>
            <aside className="box stack">
              <h2>{student ? "Tu salida" : "Tu viaje"}</h2>
              {student ? (
                <>
                  <p>
                    <MapPin /> {departure(s).name}
                  </p>
                  <div className="pair">
                    <div>
                      Salida<strong>{time(s.start)}</strong>
                    </div>
                    <div>
                      Regreso<strong>{clock(o.back)}</strong>
                    </div>
                  </div>
                  <p>
                    {o.transit} min de traslados · {s.margin} min de margen
                    reservado antes de las {time(s.end)}.
                  </p>
                  {o.compatible && sim.issues.length === 0 && (
                    <b className="good">
                      {o.confirmed
                        ? "Dentro de tus límites"
                        : "Datos por confirmar"}{" "}
                      · {Math.max(0, o.deadline - o.back)} min de holgura
                    </b>
                  )}
                </>
              ) : (
                <p>
                  {t.route.map((id) => city(id).name).join(" → ")} · {t.days}{" "}
                  días
                </p>
              )}
              <div className="pair">
                <div>
                  Entradas<strong>{fmt(sim.costs.Entradas, p)}</strong>
                </div>
                <div>
                  Gasto previsto<strong>{fmt(sim.total, p)}</strong>
                </div>
              </div>
              {!student && (
                <Cash
                  label="Presupuesto del grupo"
                  optional
                  value={t.budget}
                  onChange={(budget) => trip({ budget })}
                />
              )}
              {(student || t.budget > 0) && (
                <p>
                  Disponible tras el plan ·{" "}
                  {fmt((student ? limit(s) : t.budget) - sim.total, p)}
                </p>
              )}
              <Issues sim={sim} />
              {student ? (
                <button className="primary" onClick={() => go("Explorar")}>
                  <Compass /> Agregar visita
                </button>
              ) : (
                <button className="primary" onClick={() => open("cities")}>
                  <MapPinPlus /> Agregar otra ciudad
                </button>
              )}
              <button className="btn" onClick={() => go("Presupuesto")}>
                Revisar presupuesto
              </button>
              {demo}
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
