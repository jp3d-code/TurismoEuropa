import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import {
  X,
  ArrowRight,
  Check,
  MapPin,
  LocateFixed,
  Share2,
  Clock3,
  Copy,
} from "lucide-react";
import { blank, collections, useApp } from "../state/store";
import { clearSharedLink } from "../state/navigation";
import { cities } from "../data/catalog";
import { kmBetween, modes } from "../engine/trip";
import { city, example, fmt, share, time } from "../models/plan";
import { baseForOuting, outingWindows } from "../models/windows";
import { destinationCurrency, localAmount } from "../models/currency";
import type { Simulation } from "../engine/schedule";
import { CitySelect, Field, Geo } from "./UI";
import { Cash, StudySettings } from "./Settings";
import { Compare } from "./Planner";
import { RoutePicker } from "./RoutePicker";
import { Detail, CityCard, Proposal } from "./Details";
import { ActivityForm } from "./Timeline";
import { Examples } from "./Explore";
import { CityPicker } from "./CityPicker";

function Filters() {
  const { filters: f, filter, open, plan: p, study } = useApp();
  return (
    <div className="stack">
      <Field label="País">
        <select
          value={f.country}
          onChange={(e) => filter({ country: e.target.value })}
        >
          <option value="">Todos los países</option>
          {[...new Set(cities.map((c) => c.country))].sort().map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <CitySelect
        label="Desde dónde sales"
        value={p.s.base}
        onChange={(base) => study({ base, point: "Estación", coords: null })}
      />
      <div className="pair">
        {(["price", "duration", "distance", "transport"] as const).map(
          (k, i) => (
            <Field
              label={
                [
                  "Entrada (" + p.currency + ")",
                  "Tiempo de visita",
                  "Distancia desde la base",
                  "Transporte",
                ][i]
              }
              key={k}
            >
              <select
                value={f[k]}
                onChange={(e) => filter({ [k]: e.target.value })}
              >
                <option value="">Sin límite</option>
                {[
                  [0, 5, 10, 15, 25, 50],
                  [30, 60, 90, 120, 180],
                  [1, 5, 10, 25, 100, 300, 750],
                  ["A pie", "Transporte público", ...modes],
                ][i].map((v) => (
                  <option key={v} value={v}>
                    {v === 0
                      ? "Gratis verificado"
                      : typeof v === "number"
                        ? "Hasta " +
                          (i === 0 ? fmt(v, p) : v + ["", " min", " km"][i])
                        : v}
                  </option>
                ))}
              </select>
            </Field>
          ),
        )}
      </div>
      {p.mode === "study" && (
        <label className="check">
          <input
            type="checkbox"
            checked={f.onlyKnown}
            onChange={(e) => filter({ onlyKnown: e.target.checked })}
          />
          Solo con acceso y horario conocidos
        </label>
      )}
      <div className="row">
        <button className="primary" onClick={() => open(null)}>
          Mostrar resultados
        </button>
        <button className="btn" onClick={() => filter(blank)}>
          Limpiar filtros
        </button>
      </div>
    </div>
  );
}
function Pin() {
  const { study, open, toast, filter, filters, plan } = useApp();
  function pick(pt: { lat: number; lng: number }) {
    const closest = cities.reduce((a, b) =>
      kmBetween(a, pt) < kmBetween(b, pt) ? a : b,
    );
    if (kmBetween(closest, pt) > 50)
      return toast(
        "Selecciona un punto a menos de 50 km de una ciudad de la guía.",
      );
    study({ base: closest.id, point: "Mapa", coords: pt });
    if (filters.collection === 1) filter({ near: "" });
    open(plan.mode === "study" && filters.collection !== 1 ? "study" : null);
    toast("Salida actualizada en " + closest.name);
  }
  return (
    <div className="stack">
      <p>
        Marca un punto público, como una estación o un campus. La ubicación se
        guarda solo en este dispositivo.
      </p>
      <div className="mapFrame pick">
        <Geo pick={pick} />
      </div>
      <button
        className="btn"
        onClick={() => {
          if (!navigator.geolocation)
            return toast(
              "Tu navegador no admite la ubicación. Elige un punto en el mapa.",
            );
          navigator.geolocation.getCurrentPosition(
            ({ coords }) =>
              pick({ lat: coords.latitude, lng: coords.longitude }),
            () =>
              toast(
                "No se obtuvo la ubicación. Puedes elegir un punto en el mapa.",
              ),
            { timeout: 7000 },
          );
        }}
      >
        <LocateFixed />
        Usar mi ubicación con permiso
      </button>
    </div>
  );
}
function Collection() {
  const { filter, open, filters } = useApp();
  return (
    <div className="stack">
      {collections.map((v, i) => (
        <button
          key={v}
          className="btn apart"
          onClick={() => {
            filter({ ...blank, collection: i });
            open(i === 1 ? "point" : null);
          }}
        >
          {v}
          {filters.collection === i ? <Check /> : <ArrowRight />}
        </button>
      ))}
    </div>
  );
}
function Context() {
  const { plan: p, other, outingPreset, filters, set, go, open } = useApp();
  const [base, setBase] = useState(() =>
    baseForOuting(filters.q, filters.city || p.s.base),
  );
  const [preset, setPreset] = useState(outingPreset);
  const [budget, setBudget] = useState<number | undefined>();
  const [date, setDate] = useState("");
  const { hours, cap: suggested } = outingWindows[preset];
  const cap = budget ?? suggested;
  const currency = destinationCurrency(base);
  const hasOuting =
    other.mode === "study" &&
    (other.t.visits.length ||
      other.s.classes.length ||
      Object.keys(other.edits).length);
  return (
    <div className="stack">
      <p>
        Encuentra visitas que te permitan volver a tiempo a tu clase, reunión o
        competencia. El cálculo incluye la ida y la vuelta.
      </p>
      <CitySelect label="¿Desde dónde sales?" value={base} onChange={setBase} />
      <Field label="¿Cuánto tiempo tienes?">
        <select value={preset} onChange={(e) => setPreset(+e.target.value)}>
          {outingWindows.map(({ name, hours: h }, i) => (
            <option key={name} value={i}>
              {name} · {time(h.start)} – {time(h.end)}
              {h.nights ? " (+1 día)" : ""}
            </option>
          ))}
        </select>
      </Field>
      <div className="pair">
        <Field label="Fecha (opcional)">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Cash label="Presupuesto" value={cap} onChange={setBudget} />
      </div>
      <small className="muted">
        {currency && currency.code !== p.currency && (
          <>
            En {city(base).name} equivale a unos {localAmount(cap, base, p)}
            .{" "}
          </>
        )}
        Salida desde {city(base).station} para una persona, con 15 min de
        margen. Puedes ajustar estos datos en «Editar límites».
      </small>
      {!!hasOuting && (
        <p className="alert">
          Esta búsqueda reemplazará tu salida corta anterior. Tu viaje de varios
          días se conserva.
        </p>
      )}
      <button
        className="primary"
        onClick={() => {
          const q = example(1);
          set({
            other: p,
            plan: {
              ...q,
              currency: p.currency,
              rates: p.rates,
              date,
              s: { ...q.s, ...hours, base, cap },
              t: { ...q.t, days: hours.nights + 1, budget: cap, home: base },
            },
            past: [],
            future: [],
            filters: blank,
            guide: -1,
            focus: "",
          });
          go("Explorar");
        }}
      >
        <Clock3 />
        {hasOuting
          ? "Reemplazar salida y ver opciones"
          : "Ver visitas que encajan"}
      </button>
      <button className="btn" onClick={() => open(null)}>
        Seguir explorando
      </button>
    </div>
  );
}
function Versions() {
  const { versions, set, plan: p, toast } = useApp();
  const [name, edit] = useState("");
  return (
    <div className="stack">
      <Field label="Nombre de la versión">
        <input
          value={name}
          maxLength={60}
          placeholder="Mi próxima escapada"
          onChange={(e) => edit(e.target.value)}
        />
      </Field>
      <button
        className="primary"
        onClick={() => {
          set({
            versions: [
              ...versions.slice(-19),
              { name: name || "Versión " + (versions.length + 1), plan: p },
            ],
          });
          edit("");
          toast("Versión guardada en este dispositivo");
        }}
      >
        Guardar versión
      </button>
      <small>
        Se conservan las últimas 20 versiones. Compara las últimas cuatro.
      </small>
      {versions.length > 0 && <Compare />}
      {versions.map((v, i) => (
        <div className="row apart" key={i}>
          <b>{v.name}</b>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                useApp.getState().update(v.plan);
                set({ dialog: null });
              }}
            >
              Restaurar
            </button>
            <button
              className="icon"
              title="Borrar versión"
              onClick={() =>
                set({ versions: versions.filter((_, j) => j !== i) })
              }
            >
              <X />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
function Share() {
  const { plan: p, update, candidate, go, toast, set } = useApp();
  if (candidate && location.hash.startsWith("#viaje="))
    return (
      <div className="stack">
        <p>
          {candidate.t.days} días · {candidate.t.travelers} viajeros ·{" "}
          {candidate.mode === "tour" && !candidate.t.budget
            ? "Sin límite de gasto"
            : fmt(candidate.t.budget, candidate)}
        </p>
        <p>
          {candidate.t.route.map((id) => city(id).name).join(" → ") ||
            city(candidate.s.base).name}
        </p>
        <button
          className="primary"
          onClick={() => {
            update(candidate);
            set({ candidate: null });
            clearSharedLink();
            go("Simulador");
          }}
        >
          Cargar configuración
        </button>
      </div>
    );
  const url = location.origin + location.pathname + share(p);
  return (
    <div className="stack">
      <p>
        El enlace incluye ciudades, lugares, límites y preferencias. Excluye la
        ubicación exacta, clases y reuniones, fechas, ciudad de origen,
        historial, actividades personalizadas y favoritos. Quien tenga el enlace
        podrá leer la configuración.
      </p>
      <Field label="Enlace de planificación">
        <input readOnly value={url} onFocus={(e) => e.target.select()} />
      </Field>
      <button
        className="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            toast("Enlace copiado");
          } catch {
            toast("Selecciona el enlace y cópialo con el teclado.");
          }
        }}
      >
        <Copy /> Copiar enlace
      </button>
    </div>
  );
}
const titles = {
  examples: "Prueba un ejemplo editable",
  help: "Cómo empezar",
  tutorial: "Primeros pasos",
  filters: "Filtros",
  collection: "Colecciones",
  study: "Ajustar mi salida",
  context: "Tiempo y presupuesto",
  point: "Elige un punto de salida",
  near: "Lugares cercanos",
  share: "Compartir configuración",
  versions: "Versiones guardadas",
  compare: "Elige tu ruta",
  activity: "Actividad",
  detail: "Ficha del lugar",
  city: "Conocer la ciudad",
  cities: "Agregar ciudad",
  proposal: "Propuesta de viaje",
  reset: "Reiniciar el plan",
  costs: "Gastos",
};
export function Modals({ sim }: { sim: Simulation }) {
  const { dialog: d, open, dark, plan: p, update, go, set } = useApp();
  if (!d) return null;
  const full = d === "detail" || d === "city";
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) {
          if (d === "share" && location.hash.startsWith("#viaje=")) {
            clearSharedLink();
            set({ candidate: null });
          }
          open(null);
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className={
            "modal theme " +
            (dark ? "dark " : "") +
            (d === "versions"
              ? "wide "
              : d === "compare"
                ? "route-modal "
                : "") +
            (full ? "full" : "")
          }
          key={d}
        >
          <Dialog.Title className={full ? "sr-only" : "dialogTitle"}>
            {titles[d]}
          </Dialog.Title>
          <Dialog.Close className="close icon" aria-label="Cerrar">
            <X />
          </Dialog.Close>
          {d === "detail" ? (
            <Detail />
          ) : d === "city" ? (
            <CityCard />
          ) : d === "cities" ? (
            <CityPicker />
          ) : d === "proposal" ? (
            <Proposal sim={sim} />
          ) : d === "context" ? (
            <Context />
          ) : d === "filters" ? (
            <Filters />
          ) : d === "collection" ? (
            <Collection />
          ) : d === "point" ? (
            <Pin />
          ) : d === "activity" ? (
            <ActivityForm sim={sim} />
          ) : d === "versions" ? (
            <Versions />
          ) : d === "compare" ? (
            <RoutePicker />
          ) : d === "share" ? (
            <Share />
          ) : d === "study" ? (
            <div className="stack">
              <StudySettings />
              <button className="primary" onClick={() => go("Explorar")}>
                Ver planes
              </button>
            </div>
          ) : d === "reset" ? (
            <div className="stack">
              <p>
                Se reemplazará el itinerario actual. Tus favoritos y versiones
                se conservarán.
              </p>
              <button
                className="primary"
                onClick={() => {
                  update(example(p.mode === "study" ? 1 : 0));
                  open(null);
                }}
              >
                Reiniciar itinerario
              </button>
            </div>
          ) : (
            <div className="stack">
              <p>
                Usa parámetros de demostración. Al abrir un ejemplo se cambia el
                plan activo. Puedes deshacerlo desde el simulador. El primer
                ejemplo te guía paso a paso desde tu primera visita.
              </p>
              <Examples />
              <div className="row">
                <button className="textBtn" onClick={() => open("collection")}>
                  <MapPin />
                  Colecciones
                </button>
                <button className="textBtn" onClick={() => open("share")}>
                  <Share2 />
                  Compartir plan
                </button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
