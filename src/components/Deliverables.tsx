"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesGantt,
  ChartSpline,
  Check,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Route,
} from "lucide-react";
import { useApp } from "../state/store";
import { city, place } from "../models/plan";
import type { Simulation } from "../engine/schedule";
import styles from "./Deliverables.module.css";

const loading = () => (
  <p className="loading" role="status">
    Preparando gráfico…
  </p>
);
const TripGantt = dynamic(
  () => import("./TripGantt").then((m) => m.TripGantt),
  { loading },
);
const SpendCurve = dynamic(
  () => import("./SpendCurve").then((m) => m.SpendCurve),
  { loading },
);
const reports = [
  { name: "Cronograma", action: "agenda", icon: CalendarDays },
  { name: "Diagrama de Gantt", action: "Gantt", icon: ChartNoAxesGantt },
  { name: "Presupuesto", action: "budget", icon: FileSpreadsheet },
  { name: "Curva S", action: "Curva S", icon: ChartSpline },
] as const;

type Props = { sim: Simulation };
export function Deliverables({ sim }: Props) {
  const { plan, go, page, toast } = useApp();
  const [busy, setBusy] = useState("");
  async function download(action: "agenda" | "budget") {
    if (busy) return;
    setBusy(action);
    try {
      const { exportPDF, exportBudgetPDF } = await import("../services/export");
      await (action === "agenda" ? exportPDF : exportBudgetPDF)(plan, sim);
    } catch {
      toast("No se pudo crear el PDF. Vuelve a intentarlo.");
    } finally {
      setBusy("");
    }
  }
  return (
    <section className={styles.wrap} aria-label="Entregables del viaje">
      <div className={styles.grid}>
        {reports.map(({ name, action, icon: Icon }) => {
          const pdf = action === "agenda" || action === "budget";
          const current = page === action;
          const End =
            busy === action
              ? LoaderCircle
              : pdf
                ? Download
                : current
                  ? Check
                  : ArrowUpRight;
          return (
            <button
              key={action}
              className={styles.report}
              disabled={pdf && !!busy}
              aria-current={current ? "page" : undefined}
              aria-label={
                pdf ? "Descargar " + name.toLowerCase() + " PDF" : "Ver " + name
              }
              onClick={() => (pdf ? download(action) : go(action))}
            >
              <span className={styles.icon}>
                <Icon aria-hidden size={21} />
              </span>
              <span>
                <small>
                  {busy === action
                    ? "Preparando…"
                    : pdf
                      ? "Descargar PDF"
                      : "Digital"}
                </small>
                <strong>{name}</strong>
              </span>
              <End
                className={busy === action ? "spin" : ""}
                size={16}
                aria-hidden
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DigitalReport({ sim }: Props) {
  const { page, plan: p, go, open, back } = useApp();
  const short = p.mode === "study";
  const itinerary = short
    ? [city(p.s.base).name, ...p.t.visits.map((id) => place(id).name)]
    : p.t.route.map((id) => city(id).name);
  return (
    <main className="wrap section">
      <div className="row apart">
        <div>
          <button className="textBtn" onClick={back}>
            <ArrowLeft size={16} /> Volver
          </button>
          <h1>Entregables del viaje</h1>
        </div>
        <div className="row">
          <button className="btn" onClick={() => open("compare")}>
            <Route /> Ver 3 rutas
          </button>
          <button className="primary" onClick={() => go("Mi itinerario")}>
            <CalendarDays /> Mi itinerario
          </button>
        </div>
      </div>
      {!sim.items.length ? (
        <p className="tip">Elige una ruta para preparar tus entregables.</p>
      ) : (
        <>
          <p className={styles.route}>{itinerary.join(" → ")}</p>
          <Deliverables sim={sim} />
          {!!sim.issues.length && (
            <p className="alert">Plan en revisión · {sim.issues[0]}</p>
          )}
          <div className={styles.digital}>
            {page === "Gantt" ? (
              <TripGantt sim={sim} />
            ) : (
              <SpendCurve sim={sim} />
            )}
          </div>
        </>
      )}
    </main>
  );
}
