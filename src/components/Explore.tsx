"use client";
import { useMemo, useState, useRef } from "react";
import { motion } from "motion/react";
import {
  Search,
  Map,
  Clock3,
  MapPin,
  LayoutGrid,
  SlidersHorizontal,
  Landmark,
  Palette,
  Trees,
  Utensils,
  Sparkles,
  Ticket,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  GraduationCap,
  Atom,
  Building2,
  Cpu,
  Route,
  Volleyball,
  ChevronDown,
  Globe2,
  Shuffle,
  X,
  Sunset,
  Plane,
  Sun,
  CalendarDays,
  Settings2,
} from "lucide-react";
import { places, interests } from "../data/catalog";
import { ClearRoute } from "./ClearRoute";
import { TripSearch } from "./TripSearch";
import { TripMap } from "./TripMap";
import { TicketHistory } from "./TicketOffice";
import ticketStyles from "./TicketOffice.module.css";
import type { Simulation } from "../engine/schedule";
import { planForStops, withEndpoints } from "../models/trip-query";
import { outingWindows } from "../models/windows";
import { useApp, blank, collections } from "../state/store";
import {
  city,
  place,
  duration,
  fmt,
  clock,
  time,
  toggle,
} from "../models/plan";
import { limit, departure } from "../engine/outing";
import { discover, type Match } from "../services/discover";
import { Photo, Favorite, Empty, Location, fee, Geo, demo } from "./UI";
const icons = [
  Landmark,
  Palette,
  Building2,
  Trees,
  Utensils,
  Volleyball,
  Atom,
  Cpu,
  GraduationCap,
];
const slides = [
  ["hero", "Positano, Italia"],
  ["amsterdam-canales", "Ámsterdam, Países Bajos"],
  ["venecia-canal", "Venecia, Italia"],
  ["eiffel", "París, Francia"],
];
export function Examples() {
  const { load, detail } = useApp();
  return (
    <div className="examples">
      {[
        "Todavía no conozco Europa",
        "Tengo una tarde libre en Madrid",
        "Tengo días extra después de mi viaje",
      ].map((txt, i) => {
        const I = [Sparkles, Sunset, Plane][i];
        return (
          <button key={txt} onClick={() => load(i)}>
            <I />
            <span>
              <strong>{txt}</strong>
              <small>
                {
                  [
                    "Descubre por intereses y guarda dos ideas",
                    "Atocha · 15:00 a 18:00 · 15 €",
                    "Desde Lima · 15 días · 2 viajeros · 4.000 €",
                  ][i]
                }
              </small>
            </span>
            <ChevronRight />
          </button>
        );
      })}
      <button
        onClick={() =>
          detail(places[Math.floor(Math.random() * places.length)].id)
        }
      >
        <Shuffle />
        <span>
          <strong>Aún no sé adónde ir</strong>
          <small>Ver un lugar al azar</small>
        </span>
        <ChevronRight />
      </button>
    </div>
  );
}
function Hero() {
  const [slide, show] = useState(0);
  const { go, set, plan, tripQuery, update } = useApp();
  return (
    <section className="hero">
      <div className="scenery" key={slide}>
        <Photo id={slides[slide][0]} priority />
      </div>
      <div className="wrap hero-inner">
        <div className="hero-audience">
          <Globe2 size={16} /> Para estudiantes y profesionales de Latinoamérica
        </div>
        <h1>Aprovecha al máximo tus horas libres en Europa</h1>
        <p>
          Elige dónde empieza tu viaje y desde qué ciudad vuelas de regreso a
          Latinoamérica.
        </p>
        <TripSearch />
        <div
          className="hero-links"
          role="group"
          aria-label="Tiempo y presupuesto"
        >
          <span>¿Cuánto tiempo tienes?</span>
          {outingWindows.map(({ name }, i) => {
            const Icon = [Sunset, Sun, CalendarDays][i];
            return (
              <button
                key={name}
                onClick={() => set({ outingPreset: i, dialog: "context" })}
              >
                <Icon /> {name}
              </button>
            );
          })}
          <button
            className="custom-trip"
            onClick={() => {
              const draft = planForStops(plan, tripQuery);
              if (
                !plan.t.route.length &&
                !plan.t.visits.length &&
                draft !== plan
              )
                update(draft);
              go("Simulador");
            }}
          >
            <Settings2 /> Abrir simulador
          </button>
        </div>
        <div className="caption">
          <MapPin size={16} />
          {slides[slide][1]}
          <button title="Foto anterior" onClick={() => show((slide + 3) % 4)}>
            <ChevronLeft />
          </button>
          <button title="Foto siguiente" onClick={() => show((slide + 1) % 4)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
function StudyTop() {
  const { plan: p, open, go } = useApp(),
    { s } = p;
  return (
    <section className="studyTop">
      <div className="wrap">
        <div className="row apart">
          <div>
            <b className="eyebrow">
              <Clock3 /> Salida corta
            </b>
            <h1>
              {s.nights
                ? "Escapadas desde "
                : s.end - s.start <= 240
                  ? "Una tarde libre en "
                  : "Un día en "}
              {city(s.base).name}
            </h1>
            <p>
              <MapPin />
              {departure(s).name} · Ida y vuelta al mismo punto
            </p>
          </div>
          <div className="row">
            <button className="btn" onClick={() => open("compare")}>
              <Route /> Ver 3 rutas
            </button>
            <button className="primary" onClick={() => go("Simulador")}>
              <Settings2 /> Armar mi salida
            </button>
          </div>
        </div>
        <button className="window" onClick={() => open("study")}>
          <span>
            Salida<strong>{time(s.start)}</strong>
          </span>
          <span>
            Regreso máximo
            <strong>{clock(s.end + 1440 * s.nights - s.margin)}</strong>
          </span>
          <span>
            Margen antes de las {time(s.end)}
            <strong>{s.margin} min</strong>
          </span>
          <span>
            Disponible<strong>{fmt(limit(s), p)}</strong>
          </span>
          <span>
            <Settings2 /> Editar límites
          </span>
        </button>
      </div>
    </section>
  );
}
export function Card({
  match: { v, o, distance },
  priority = false,
}: {
  match: Match;
  priority?: boolean;
}) {
  const { detail, plan: p, filters } = useApp();
  return (
    <article className="card" data-place={v.id}>
      <button className="cardLink" onClick={() => detail(v.id)}>
        <div className="media">
          <Photo id={v.id} priority={priority} />
        </div>
        <div className="cardText">
          <Location v={v} />
          <h3>{v.name}</h3>
          <p>{v.description}</p>
          {o ? (
            <div className="outCost">
              <strong>
                {o.unknown
                  ? "Total por confirmar"
                  : (o.pending.length ? "≈ " : "") +
                    fmt(o.total, p) +
                    " la salida"}
              </strong>
              <span>Vuelta {clock(o.back)}</span>
              <small>
                {o.transit} min de trayectos · {v.minutes} min de visita ·{" "}
                {Math.max(0, o.deadline - o.back)} min libres
              </small>
            </div>
          ) : null}
          <div className="metadata">
            <span>
              <Clock3 />
              {duration(v.minutes)}
            </span>
            <span className={v.price === 0 ? "free" : ""}>
              <Ticket />
              {o ? "Entrada · " : ""}
              {fee(v, p)}
            </span>
            {!!filters.near && <span>{distance.toFixed(1)} km</span>}
          </div>
        </div>
      </button>
      <Favorite id={v.id} />
    </article>
  );
}
export function Explore({ sim }: { sim: Simulation }) {
  const {
    page,
    filter,
    filters: f,
    open,
    plan: p,
    tripQuery,
    go,
    set,
    guide,
    saved,
    history,
    ticketHistory,
    focus,
    mapKey,
    update,
  } = useApp();
  const map = page === "Mapa",
    favorites = page === "Guardados",
    study = p.mode === "study";
  const [count, more] = useState(12),
    [tab, showTab] = useState("favorites");
  const recent = tab === "recent";
  const ref = useRef<HTMLInputElement>(null);
  const [catalogKey, showCatalog] = useState<number | null>(null);
  const compare = map && !study && p.t.route.length > 1;
  const catalog =
    catalogKey === mapKey ||
    (catalogKey === null &&
      (!!f.near || !!(focus && place(focus)?.name === f.q)));
  const all = useMemo(() => discover(p, f), [p, f]);
  const shown = useMemo(
    () =>
      all.filter(
        (m) => !m.o || m.o.compatible || (m.o.unknown && !m.o.errors.length),
      ),
    [all],
  );
  const items = useMemo(() => shown.map((m) => m.v), [shown]);
  const known = useMemo(
    () => shown.filter((m) => m.o?.confirmed).map((m) => m.v),
    [shown],
  );
  const a = shown.filter((m) => !m.o || m.o.confirmed),
    b = shown.filter((m) => m.o && !m.o.confirmed);
  const top =
    f.collection > 0
      ? collections[f.collection]
      : study
        ? "Planes desde " + city(p.s.base).name
        : f.near
          ? "Cerca de " + place(f.near).name
          : collections[f.collection];
  const reset = () => filter(blank);
  function startSaved() {
    const ids = Array.from(new Set(saved.map((id) => place(id).city)));
    const base = planForStops(p, tripQuery);
    const t = {
      ...base.t,
      visits: saved,
      route: base.t.calendar
        ? withEndpoints([...base.t.route, ...ids], base.t.calendar)
        : ids,
      tickets: undefined,
    };
    if (study) set({ candidate: { ...p, t }, dialog: "proposal" });
    else {
      update({ date: base.date, t });
      set({ guide: -1 });
      go("Mi itinerario");
    }
  }
  if (favorites)
    return (
      <main className="wrap section">
        <div className="row apart">
          <h1>Guardados</h1>
          {saved.length > 0 && (
            <button className="primary" onClick={startSaved}>
              <Route /> Crear plan con favoritos
            </button>
          )}
        </div>
        <div className={"switch " + ticketStyles.tabs}>
          <button
            aria-pressed={tab === "favorites"}
            onClick={() => showTab("favorites")}
          >
            Favoritos · {saved.length}
          </button>
          <button aria-pressed={recent} onClick={() => showTab("recent")}>
            Historial · {history.length}
          </button>
          <button
            aria-pressed={tab === "tickets"}
            onClick={() => showTab("tickets")}
          >
            Boletos · {ticketHistory.length}
          </button>
        </div>
        {tab === "tickets" ? (
          <TicketHistory />
        ) : (recent ? history : saved).length ? (
          <div className="gridCards">
            {(recent ? history : saved).map((id) => (
              <Card key={id} match={{ v: place(id), distance: 0, score: 0 }} />
            ))}
          </div>
        ) : (
          <Empty
            title={
              recent
                ? "Aún no has abierto ninguna ficha"
                : "Tu próxima aventura empieza aquí"
            }
          >
            <p>Pulsa el corazón de un lugar para volver a encontrarlo.</p>
            <button className="primary" onClick={() => go("Explorar")}>
              Explorar lugares
            </button>
          </Empty>
        )}
      </main>
    );
  const extra = !!(
    f.country ||
    f.price ||
    f.distance ||
    f.duration ||
    f.onlyKnown ||
    f.transport ||
    f.near ||
    f.city
  );
  function grid(matches: Match[]) {
    return (
      <div className="gridCards">
        {matches.slice(0, count).map((m, i) => (
          <Card key={m.v.id} match={m} priority={i < 4} />
        ))}
      </div>
    );
  }
  return (
    <main>
      {!map && (study ? <StudyTop /> : <Hero />)}
      <section
        id="results"
        className={"wrap results " + (map ? "mapPage" : "")}
      >
        {map && (
          <div className="row apart">
            {compare && (
              <div className="switch" role="group" aria-label="Vista del mapa">
                <button aria-pressed={!catalog} onClick={() => showCatalog(-1)}>
                  Mi recorrido
                </button>
                <button
                  aria-pressed={catalog}
                  onClick={() => showCatalog(mapKey)}
                >
                  Lugares
                </button>
              </div>
            )}
            <button className="btn" onClick={() => open("compare")}>
              <Route /> Ver 3 rutas
            </button>
            {!!(p.t.visits.length || p.t.route.length) && <ClearRoute />}
          </div>
        )}
        {compare && !catalog ? (
          <TripMap sim={sim} />
        ) : (
          <>
            {guide >= 0 && (
              <div className="tip row apart">
                <b>
                  Primer viaje ·{" "}
                  {saved.length >= 2
                    ? "Ya puedes armar un plan."
                    : saved.length
                      ? "Guarda un segundo lugar."
                      : "Elige un interés, abre una ficha y pulsa Guardar."}
                </b>
                <button className="btn" onClick={() => go("Guardados")}>
                  Guardados ({saved.length})
                </button>
                <button
                  className="icon"
                  aria-label="Cerrar tutorial"
                  onClick={() => set({ guide: -1 })}
                >
                  <X />
                </button>
              </div>
            )}
            <div className="tools">
              <button className="heading" onClick={() => open("collection")}>
                <h2>{top}</h2>
                <ChevronDown />
              </button>
              {!map && !study && (
                <form
                  className="search catalog-search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    document
                      .getElementById("results")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <Search />
                  <input
                    type="search"
                    aria-label="Buscar lugares"
                    placeholder="Buscar lugares"
                    value={f.q}
                    onChange={(e) => filter({ q: e.target.value })}
                  />
                  <button className="primary">
                    Descubrir lugares <ArrowRight size={18} />
                  </button>
                </form>
              )}
              <div className="row">
                {(map || study) && (
                  <label className="search mini">
                    <Search />
                    <input
                      ref={ref}
                      aria-label="Buscar lugares"
                      placeholder="Buscar lugares"
                      value={f.q}
                      onChange={(e) => filter({ q: e.target.value })}
                    />
                  </label>
                )}
                <button
                  className={"btn filters " + (extra ? "selected" : "")}
                  onClick={() => open("filters")}
                >
                  <SlidersHorizontal />
                  Filtros
                </button>
                <div className="switch">
                  <button aria-pressed={!map} onClick={() => go("Explorar")}>
                    <LayoutGrid />
                    Lista
                  </button>
                  <button aria-pressed={map} onClick={() => go("Mapa")}>
                    <Map />
                    Mapa
                  </button>
                </div>
              </div>
            </div>
            <div className="chips">
              <button
                aria-pressed={!f.interests.length}
                onClick={() => filter({ interests: [] })}
              >
                <Sparkles />
                Todos
              </button>
              {interests.map((v, i) => {
                const I = icons[i];
                return (
                  <button
                    key={v}
                    aria-pressed={f.interests.includes(v)}
                    onClick={() =>
                      filter({ interests: toggle(f.interests, v) })
                    }
                  >
                    <I />
                    {v}
                  </button>
                );
              })}
            </div>
            {(extra ||
              f.q ||
              f.interests.length > 0 ||
              map ||
              f.collection !== 0) && (
              <div className="row apart summaryLine">
                <span data-testid="results">
                  {shown.length} lugares {f.q && "para «" + f.q + "»"}{" "}
                  {f.country} {f.city && city(f.city).name}
                </span>
                <button className="textBtn" onClick={reset}>
                  Limpiar filtros <X />
                </button>
              </div>
            )}
            <div className={map ? "split" : ""}>
              <div className="matches">
                {study && a.length > 0 && (
                  <div className="status">
                    <h3>Dentro de tus límites</h3>
                    <p>
                      Con horario y acceso publicados. Tiempos de traslado
                      estimados.
                    </p>
                  </div>
                )}
                {study && !map && a.length > 0 && a.length <= 2 ? (
                  <div className="localResults">
                    {grid(a)}
                    <div className="mapFrame">
                      <Geo items={known} />
                    </div>
                  </div>
                ) : (
                  grid(a)
                )}
                {!!b.length && (
                  <>
                    <div className="status">
                      <h3>Por confirmar</h3>
                      <p>
                        Comprueba horarios, entradas o transportes antes de
                        salir.
                      </p>
                    </div>
                    {grid(b)}
                  </>
                )}
                {!shown.length && (
                  <Empty title="No encontramos una visita con estos límites">
                    <p>
                      {study
                        ? all
                            .filter((m) => m.o?.errors.length)
                            .sort(
                              (m, n) =>
                                m.o!.late + m.o!.over - (n.o!.late + n.o!.over),
                            )
                            .slice(0, 1)
                            .map(
                              (m) => m.v.name + " · " + m.o?.errors.join(" "),
                            )
                            .join("") || "Amplía la búsqueda a otros intereses."
                        : "Prueba con otro país o elimina un filtro."}
                    </p>
                    <button className="btn" onClick={reset}>
                      Limpiar filtros
                    </button>
                    {study && (
                      <button className="primary" onClick={() => open("study")}>
                        Editar límites
                      </button>
                    )}
                  </Empty>
                )}
                {Math.max(a.length, b.length) > count && (
                  <button className="btn more" onClick={() => more(count + 12)}>
                    Mostrar más lugares <ChevronDown />
                  </button>
                )}
                {demo}
              </div>
              {map && (
                <div className="mapFrame" data-count={items.length}>
                  <Geo items={items} catalogOnly={compare} />
                </div>
              )}
            </div>
          </>
        )}
        {!map && (
          <motion.div
            className="try"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2>Prueba un ejemplo editable</h2>
            <p>
              Parámetros de demostración. El primer ejemplo incluye un tutorial.
            </p>
            <Examples />
          </motion.div>
        )}
      </section>
    </main>
  );
}
