import { useMemo, useState } from "react";
import { ArrowRightLeft, Check, Clock3, ExternalLink } from "lucide-react";
import { operatorFor } from "../data/operators";
import type { Simulation } from "../engine/schedule";
import { transferChoices } from "../engine/transfers";
import { city, duration, fmt } from "../models/plan";
import { useApp } from "../state/store";
import styles from "./TransferPicker.module.css";

export function TransferPicker({
  sim,
  collapsible = false,
}: {
  sim: Simulation;
  collapsible?: boolean;
}) {
  const { plan, trip, toast } = useApp();
  const { t } = plan;
  const [leg, select] = useState(0);
  const index = Math.min(leg, t.route.length - 2);
  const [expanded, show] = useState(!collapsible);
  const choices = useMemo(
    () => (expanded ? transferChoices(plan, sim, index) : []),
    [expanded, plan, sim, index],
  );
  if (plan.mode !== "tour" || index < 0) return null;
  const from = t.route[index],
    to = t.route[index + 1];
  const manual = t.transfers?.some((c) => c.from === from && c.to === to);
  const covered = t.covered.includes("Transporte");
  return (
    <details
      className={styles.panel}
      open={expanded}
      onToggle={(e) => show(e.currentTarget.open)}
    >
      <summary>
        <ArrowRightLeft /> Comparar traslados{" "}
        <span>
          {t.route.length - 1} {t.route.length === 2 ? "tramo" : "tramos"}
        </span>
      </summary>
      {expanded && (
        <>
          <div className={styles.grid}>
            <label className="field">
              <span>Tramo del viaje</span>
              <select
                value={index}
                onChange={(e) => select(Number(e.target.value))}
              >
                {t.route.slice(1).map((stop, i) => (
                  <option key={i} value={i}>
                    {city(t.route[i]).name} → {city(stop).name}
                  </option>
                ))}
              </select>
            </label>
            {choices.map(
              ({ key, path, cost, minutes, plan: next, sim: result }, i) => (
                <button
                  key={key}
                  aria-pressed={i === 0}
                  onClick={() => {
                    if (!i) return;
                    trip({ transfers: next.t.transfers });
                    toast(
                      "Traslado actualizado · Total del viaje " +
                        fmt(result.total, next),
                    );
                  }}
                >
                  <strong>
                    {[...new Set(path.map((e) => e.mode))].join(" + ")}
                    {path.length > 1 &&
                      " vía " +
                        path
                          .slice(0, -1)
                          .map((e) => city(e.to).name)
                          .join(", ")}
                  </strong>
                  <b>{covered ? "Cubierto" : fmt(cost * t.travelers, plan)}</b>
                  <small>
                    <Clock3 />
                    {duration(minutes)}
                  </small>
                  <span>
                    {i === 0 ? (
                      <>
                        <Check /> Elegido
                      </>
                    ) : (
                      "Elegir traslado"
                    )}
                  </span>
                </button>
              ),
            )}
            {choices.length < 2 && (
              <small>
                {choices.length
                  ? "No hay otro traslado que encaje con tu plan."
                  : "Revisa los transportes habilitados en el simulador."}
              </small>
            )}
          </div>
          <div className={styles.operators}>
            {choices.map(({ path, key }, i) => {
              const links = path.map((edge) => ({
                edge,
                operator: operatorFor(edge),
              }));
              return (
                <div key={key}>
                  <b>{i ? "Alternativa" : "En tu plan"}</b>
                  {links.map(({ edge, operator }) => (
                    <span key={edge.to}>
                      {city(edge.from).name} → {city(edge.to).name} ·{" "}
                      {edge.mode}{" "}
                      {operator ? (
                        <a
                          href={operator.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {operator.verifiedRoute
                            ? "Consultar en "
                            : "Buscar en "}
                          {operator.name} <ExternalLink size={13} />
                        </a>
                      ) : (
                        <small>Operador por confirmar</small>
                      )}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="row apart">
            <small>
              Estimaciones para {t.travelers}{" "}
              {t.travelers === 1 ? "persona" : "personas"}. Incluyen esperas y
              accesos. Verifica tarifas y horarios con el operador.
            </small>
            {manual && (
              <button
                className="textBtn"
                onClick={() =>
                  trip({
                    transfers: t.transfers?.filter(
                      (c) => c.from !== from || c.to !== to,
                    ),
                  })
                }
              >
                Usar traslado automático
              </button>
            )}
          </div>
        </>
      )}
    </details>
  );
}
