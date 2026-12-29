"use client";
import { useEffect, useMemo } from "react";
import { useApp, hydrate } from "@/state/store";
import { Header } from "@/components/UI";
import { Explore } from "@/components/Explore";
import { Planner, Budget } from "@/components/Planner";
import { Timeline } from "@/components/Timeline";
import { DigitalReport } from "@/components/Deliverables";
import { Modals } from "@/components/Dialogs";
import { simulate } from "@/engine/schedule";
import Loading from "./loading";
export default function Home() {
  const { page, plan, dark, ready, notice, open } = useApp();
  useEffect(hydrate, []);
  const sim = useMemo(() => simulate(plan), [plan]);
  if (!ready) return <Loading />;
  return (
    <div className={"theme " + (dark ? "dark" : "")}>
      <Header />
      {page === "Simulador" ? (
        <Planner sim={sim} />
      ) : page === "Mi itinerario" ? (
        <Timeline sim={sim} />
      ) : page === "Presupuesto" ? (
        <Budget sim={sim} />
      ) : page === "Gantt" || page === "Curva S" ? (
        <DigitalReport sim={sim} />
      ) : (
        <Explore sim={sim} />
      )}
      <Modals sim={sim} />
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {!["Simulador", "Mapa"].includes(page) && (
        <footer>
          <div className="wrap row apart">
            <b>TurismoEuropa</b>
            <button onClick={() => open("examples")}>
              Ejemplos y tutorial
            </button>
            <a href="./photos/creditos.html" target="_blank" rel="noreferrer">
              Créditos fotográficos
            </a>
            <span>Guardado local · Sin registro</span>
          </div>
        </footer>
      )}
    </div>
  );
}
