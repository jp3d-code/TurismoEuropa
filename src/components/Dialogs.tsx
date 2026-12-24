import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import {
  X,
  ArrowRight,
  Check,
  MapPin,
  LocateFixed,
  Share2,
  GraduationCap,
  Copy,
} from "lucide-react";
import { blank, collections, useApp } from "../state/store";
import { cities } from "../data/catalog";
import { kmBetween, modes } from "../engine/trip";
import { city, example, fmt, share } from "../models/plan";
import type { Simulation } from "../engine/schedule";
import { CitySelect, Field, Geo } from "./UI";
import { StudySettings } from "./Settings";
import { Compare } from "./Planner";
import { Detail, CityCard, Proposal } from "./Details";
import { ActivityForm } from "./Timeline";
import { Examples } from "./Explore";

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
                  "Entrada (€)",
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
                        ? "Hasta " + v + [" €", " min", " km"][i]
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
  const { plan: p, set, go, open } = useApp();
  const [s, change] = useState(p.s);
  return (
    <div className="stack">
      <p>
        Elige una base para calcular planes de ida y vuelta. Puedes cambiar
        estos límites en cualquier momento.
      </p>
      <CitySelect
        label="¿Desde dónde sales?"
        value={s.base}
        onChange={(base) => change({ ...s, base })}
      />
      <Field label="¿Cuánto tiempo tienes?">
        <select
          value={s.nights ? 2 : s.end - s.start > 300 ? 1 : 0}
          onChange={(e) =>
            change({
              ...s,
              ...[
                { start: 900, end: 1080, nights: 0, meals: 0 },
                { start: 480, end: 1260, nights: 0, meals: 1 },
                { start: 480, end: 1320, nights: 1, meals: 3 },
              ][+e.target.value],
            })
          }
        >
          <option value={0}>Una tarde · 3 h</option>
          <option value={1}>Un día</option>
          <option value={2}>Un fin de semana</option>
        </select>
      </Field>
      <Field label="¿Cuánto puedes gastar?">
        <input
          type="number"
          min="0"
          value={s.cap}
          onChange={(e) =>
            change({
              ...s,
              cap: Math.max(0, Math.min(10000000, +e.target.value)),
            })
          }
        />
        <small>Euros para la salida completa</small>
      </Field>
      <button
        className="primary"
        onClick={() => {
          const q = example(1);
          set({
            other: p,
            plan: {
              ...q,
              s: { ...s, point: "Estación", coords: null },
              t: { ...q.t, days: s.nights + 1, budget: s.cap, home: s.base },
            },
            past: [],
            future: [],
            filters: blank,
          });
          go("Explorar");
        }}
      >
        <GraduationCap />
        Ver salidas de estudiante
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
      {versions.length > 0 && <Compare saved />}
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
          {fmt(candidate.t.budget, candidate)}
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
            window.history.replaceState(null, "", location.pathname);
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
        ubicación exacta, clases, fechas, ciudad de origen, historial,
        actividades personalizadas y favoritos. Quien tenga el enlace podrá leer
        la configuración.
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
  compare: "Comparar rutas",
  activity: "Actividad",
  detail: "Ficha del lugar",
  city: "Conocer la ciudad",
  proposal: "Impacto en tu plan",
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
            window.history.replaceState(null, "", location.pathname);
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
            (["versions", "compare"].includes(d) ? "wide " : "") +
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
            <Compare />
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
