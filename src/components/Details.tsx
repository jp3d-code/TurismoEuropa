import {
  Clock3,
  ExternalLink,
  MapPin,
  Plus,
  Route,
  Ticket,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { useApp, blank } from "../state/store";
import { places, type Place } from "../data/catalog";
import {
  city,
  place,
  fmt,
  duration,
  time,
  clock,
  type Plan,
} from "../models/plan";
import {
  destinationCurrency,
  exchangeSource,
  localAmount,
  localFee,
  localVisitCost,
} from "../models/currency";
import { outing, departure, limit, type Outing } from "../engine/outing";
import { simulate, type Simulation } from "../engine/schedule";
import { Photo, Favorite, Location, demo, photoExists } from "./UI";
import { propose, removeAt } from "./Settings";

function CurrencyNote({ cityId }: { cityId: string }) {
  const currency = destinationCurrency(cityId);
  if (!currency || currency.code === "EUR") return null;
  const name = new Intl.DisplayNames("es-ES", { type: "currency" }).of(
    currency.code,
  );
  return (
    <small className="muted">
      Moneda local · {name} ({currency.code}). Cambio orientativo de 1 € a{" "}
      {currency.rate.toLocaleString("es-ES", { maximumFractionDigits: 5 })}{" "}
      {currency.code}.{" "}
      <a
        href={exchangeSource.url}
        target="_blank"
        rel="noreferrer"
        style={{ color: "inherit" }}
      >
        BCE · {exchangeSource.date}
      </a>
    </small>
  );
}
function Breakdown({ o, p }: { o: Outing; p: Plan }) {
  return (
    <section className="tip stack">
      <h3>
        {o.confirmed
          ? "Dentro de tus límites"
          : o.errors.length
            ? "Fuera de tus límites"
            : "Por confirmar"}
      </h3>
      <p>{o.explanation}</p>
      {o.stops.map((a, i) => (
        <div className="row apart timing" key={i}>
          <b>{clock(a.start)}</b>
          <span>
            {a.title} · {a.duration} min
          </span>
          {!!a.price && (
            <b>
              {a.pid
                ? localVisitCost(place(a.pid), a.price, p)
                : fmt(a.price, p)}
            </b>
          )}
        </div>
      ))}
      <div className="row apart">
        <b>Salida completa</b>
        <strong>
          {o.unknown
            ? "Por confirmar"
            : (o.pending.length ? "Estimación · " : "") +
              fmt(o.total, p) +
              " de " +
              fmt(limit(p.s), p)}
        </strong>
      </div>
      {o.errors.map((v) => (
        <small className="bad" key={v}>
          {v}
        </small>
      ))}
      {!!o.pending.length && (
        <small>Por confirmar · {o.pending.join(", ")}</small>
      )}
    </section>
  );
}
function Evidence({ v, p }: { v: Place; p: Plan }) {
  return (
    <div className="evidence stack">
      <h3>Acceso y condiciones</h3>
      <p>{v.access}</p>
      <p>
        <b>Tarifa general</b> ·{" "}
        {v.price == null ? "Por confirmar" : localFee(v, p, true)}
      </p>
      <p>
        <b>Horario</b> · {v.hours || "Por confirmar"}
      </p>
      <p>
        <b>Reserva</b> · {v.booking || "Por confirmar"}
      </p>
      {v.freeHours && (
        <p>
          <b>Franja gratuita</b> · {v.freeHours}
        </p>
      )}
      <p>
        <b>Descuentos</b> · {v.discount || "Por confirmar"}
      </p>
      {v.discount && (
        <small>
          Se calcula con tarifa general. Comprueba que cumples todos los
          requisitos antes de comprar.
        </small>
      )}
      {v.source ? (
        <a className="textBtn" target="_blank" rel="noreferrer" href={v.source}>
          Fuente oficial · Consultada el {v.checked}
          <ExternalLink />
        </a>
      ) : (
        <small>Fuente oficial por confirmar.</small>
      )}
    </div>
  );
}
export function Detail() {
  const { selected, plan: p, filter, go, page, open, set } = useApp(),
    v = place(selected),
    c = city(v.city);
  const study = p.mode === "study",
    inPlan = p.t.visits.includes(v.id);
  const local = study
    ? p
    : {
        ...p,
        t: { ...p.t, shopping: 0, extras: 0, reserve: 0 },
        s: { ...p.s, base: v.city, point: "Estación" as const, coords: null },
      };
  const start = departure(local.s),
    o = outing(local, [v]);
  const travel = o.costs.Transporte + o.costs["Transporte urbano"];
  const directions =
    "https://www.google.com/maps/dir/?api=1&origin=" +
    start.lat +
    "," +
    start.lng +
    "&destination=" +
    v.lat +
    "," +
    v.lng;
  return (
    <>
      <div className="detailHero" data-place={v.id}>
        <Photo id={v.id} priority />
        <Favorite id={v.id} />
      </div>
      <div className="content stack">
        <div className="row apart">
          <Location v={v} />
          <button
            className="textBtn"
            onClick={() => set({ selectedCity: v.city, dialog: "city" })}
          >
            Conocer {c.name}
            <ArrowRight />
          </button>
        </div>
        <h2>{v.name}</h2>
        {v.local !== v.name && <small>{v.local}</small>}
        <div className="row">
          <span className="badge">{v.category}</span>
          <span className="row">
            <Clock3 />
            {duration(v.minutes)}
          </span>
          <span className="row">
            <Ticket />
            {v.price == null && v.estimate != null
              ? "Entrada por confirmar"
              : "Entrada"}{" "}
            · {localFee(v, p, true)}
          </span>
        </div>
        <CurrencyNote cityId={v.city} />
        <p>{v.description}</p>
        <b>{v.access}</b>
        {v.tickets && (
          <div className="row">
            <a
              className="btn apart"
              href={v.tickets.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Ticket />
              {v.tickets.label ?? "Comprar entradas oficiales"}
              <ExternalLink />
            </a>
          </div>
        )}
        {study ? (
          <Breakdown o={o} p={p} />
        ) : (
          <div className="tip stack">
            <h3>Desde {start.name}</h3>
            <p>
              {o.transit} min de ida y vuelta{" "}
              {travel ? "· ≈ " + localAmount(travel, v.city, p, true) : "a pie"}{" "}
              + {v.minutes} min de visita.
            </p>
            <b>
              {o.unknown
                ? "Costo por confirmar"
                : (v.price == null || travel
                    ? "Salida estimada · "
                    : "Salida local · ") +
                  localAmount(o.total, v.city, p, true) +
                  " para " +
                  p.t.travelers +
                  (p.t.travelers === 1 ? " persona" : " personas")}
            </b>
            <small>
              Sin viaje hasta {c.name}, alojamiento ni comidas. Consulta el
              simulador para incluirlos.
            </small>
          </div>
        )}
        {demo}
        <p>{v.directions}</p>
        <div className="row">
          <a className="btn" href={directions} target="_blank" rel="noreferrer">
            <Route />
            Cómo llegar <ExternalLink />
          </a>
          <button
            className="btn"
            onClick={() => {
              filter({ ...blank, near: v.id, distance: "10" });
              go(page === "Mapa" ? "Mapa" : "Explorar");
              requestAnimationFrame(() =>
                document.getElementById("results")?.scrollIntoView(),
              );
            }}
          >
            <MapPin />
            Ver lugares cercanos
          </button>
          <button
            className="textBtn"
            onClick={() => {
              filter({ ...blank, q: v.name });
              set({ focus: v.id });
              go("Mapa");
            }}
          >
            Ver en el mapa
          </button>
        </div>
        <Evidence v={v} p={p} />
        <a
          className="muted"
          href={"./photos/creditos.html#" + v.id}
          target="_blank"
          rel="noreferrer"
        >
          Créditos de la fotografía
        </a>
      </div>
      <div className="actions">
        <Favorite id={v.id} label />
        <button
          className="primary"
          onClick={() => (inPlan ? go("Mi itinerario") : propose(v.city, v.id))}
        >
          {inPlan ? <CheckCircle2 /> : <Plus />}
          {inPlan ? "Ver mi itinerario" : "Añadir a mi plan"}
        </button>
        {study && !!o.errors.length && (
          <button className="btn" onClick={() => open("study")}>
            Editar límites
          </button>
        )}
      </div>
    </>
  );
}
export function CityCard() {
  const {
      selectedCity: id,
      plan: p,
      trip,
      detail,
      open,
      go,
      filter,
    } = useApp(),
    c = city(id),
    list = places.filter((v) => v.city === id),
    index = p.t.route.indexOf(id);
  return (
    <>
      <div className="detailHero">
        <Photo id={list.find((v) => photoExists(v.id))?.id || id} priority />
      </div>
      <div className="content stack">
        <span className="location">
          <MapPin />
          {c.country}
        </span>
        <h2>{c.name}</h2>
        <p>{c.intro}</p>
        <b>
          ≈ {localAmount(c.daily, id, p, true)} al día por persona · {c.days}{" "}
          días recomendados
        </b>
        <CurrencyNote cityId={id} />
        {demo}
        {list.map((v) => (
          <button
            className="row apart btn"
            key={v.id}
            onClick={() => detail(v.id)}
          >
            {v.name}
            <span>{localFee(v, p)}</span>
          </button>
        ))}
        <button
          className="btn"
          onClick={() => {
            filter({ ...blank, city: id });
            go("Mapa");
          }}
        >
          Lugares en el mapa
        </button>
        {p.mode === "tour" &&
          (index < 0 ? (
            <button className="primary" onClick={() => propose(id)}>
              <Plus />
              Añadir a mi plan
            </button>
          ) : p.t.calendar &&
            (index === 0 || index === p.t.route.length - 1) ? (
            <small>
              Puedes cambiar la ciudad de inicio y la de regreso en el
              simulador.
            </small>
          ) : (
            <button
              className="btn"
              onClick={() => {
                trip(removeAt(p, index));
                open(null);
              }}
            >
              Eliminar del plan
            </button>
          ))}
      </div>
    </>
  );
}
export function Proposal({ sim }: { sim: Simulation }) {
  const {
    plan: p,
    candidate,
    selectedCity: id,
    page,
    update,
    open,
    set,
    go,
    toast,
  } = useApp();
  if (!candidate) return null;
  const student = p.mode === "study",
    next = simulate(candidate),
    o = next.o;
  const visits = candidate.t.visits.filter((x) => !p.t.visits.includes(x));
  const dest =
    candidate.t.route.includes(id) && !p.t.route.includes(id)
      ? id
      : candidate.t.route.find((x) => !p.t.route.includes(x));
  const cities = new Set(candidate.t.route).size;
  const delta = next.total - sim.total;
  function confirm() {
    update(candidate!);
    set({ candidate: null });
    open(null);
    toast(
      "Plan actualizado · " +
        fmt(next.total, p) +
        " · " +
        (student ? "Regreso " + time(o.back) : candidate!.t.days + " días"),
    );
    if (visits.length || page === "Explorar" || page === "Mapa")
      go("Mi itinerario");
  }
  return (
    <div className="stack">
      <h3>
        {visits.map((k) => place(k).name).join(" · ") ||
          city(id)?.name ||
          "Plan desde favoritos"}
      </h3>
      {student ? (
        <Breakdown o={o} p={p} />
      ) : (
        <>
          <div className="tip stack">
            <b>{candidate.t.route.map((k) => city(k).name).join(" → ")}</b>
            <span>
              {cities} {cities === 1 ? "ciudad" : "ciudades"} ·{" "}
              {candidate.t.days} {candidate.t.days === 1 ? "día" : "días"} ·{" "}
              {candidate.t.travelers}{" "}
              {candidate.t.travelers === 1 ? "viajero" : "viajeros"}
            </span>
          </div>
          <div className="row apart">
            <span>
              {next.issues.some((x) => x.includes("parcial"))
                ? "Subtotal conocido del grupo"
                : "Total estimado del grupo"}
            </span>
            <strong>{fmt(next.total, candidate)}</strong>
          </div>
          {!!p.t.route.length && delta !== 0 && (
            <small>
              {delta > 0 ? "+" : ""}
              {fmt(delta, candidate)} respecto a tu plan actual
            </small>
          )}
          {next.issues.map((issue) => (
            <p key={issue} className="alert">
              {issue}
            </p>
          ))}
          {!!next.r.warnings.length && (
            <details>
              <summary>Datos por confirmar ({next.r.warnings.length})</summary>
              {next.r.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </details>
          )}
        </>
      )}
      {student && demo}
      <div className="row">
        <button
          className="primary"
          disabled={student && (!o.compatible || !!next.issues.length)}
          onClick={confirm}
        >
          {student
            ? o.pending.length
              ? "Guardar borrador"
              : "Confirmar salida"
            : dest
              ? "Agregar ciudad"
              : "Confirmar visita"}
        </button>
        <button className="textBtn" onClick={() => open(null)}>
          Cancelar
        </button>
      </div>
      {student && !o.compatible && (
        <button className="btn" onClick={() => open("study")}>
          Editar límites
        </button>
      )}
    </div>
  );
}
