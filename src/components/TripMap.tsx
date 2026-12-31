import { useMemo } from "react";
import { routeChoices, routeKey, travelOption } from "../engine/routes";
import { simulate, type Simulation } from "../engine/schedule";
import { fmt } from "../models/plan";
import { useApp } from "../state/store";
import { RouteMap } from "./RouteMap";
import { TransferPicker } from "./TransferPicker";
import styles from "./RouteMap.module.css";

export function TripMap({ sim }: { sim: Simulation }) {
  const { plan, routeSearch, chooseRoute, toast, open } = useApp();
  // Rebuild the same numbered comparison after navigation or a reload.
  // A custom itinerary remains visible even when it exceeds its budget.
  const search = useMemo(
    () =>
      routeSearch?.selected === plan
        ? routeSearch
        : {
            origin: plan,
            from: plan.t.calendar?.startCity ?? "",
            interests: [],
            required: [],
            manual: true,
            number: 1,
          },
    [plan, routeSearch],
  );
  const choices = useMemo(() => {
    const options = routeChoices(search.origin, search.from, search);
    if (!search.manual) return options;
    const current = travelOption(
      search.origin,
      search.origin === plan ? sim : simulate(search.origin),
    );
    return [
      current,
      ...options.filter((v) => routeKey(v) !== routeKey(current)),
    ].slice(0, 3);
  }, [search, plan, sim]);

  return (
    <>
      <RouteMap
        choices={choices}
        current={search.number}
        choose={(index) => {
          const next = choices[index];
          chooseRoute(next.plan, { ...search, number: index + 1 });
          toast(
            "Ruta " +
              (index + 1) +
              " seleccionada · " +
              fmt(next.sim.total, next.plan),
          );
        }}
      />
      {choices.length < 3 && (
        <div className={styles.advice}>
          <span>
            {sim.issues[0] ??
              "Con estas fechas, visitas y medios de transporte hay menos de tres recorridos distintos."}
          </span>
          <button className="textBtn" onClick={() => open("compare")}>
            Ajustar viaje
          </button>
        </div>
      )}
      <TransferPicker sim={sim} />
    </>
  );
}
