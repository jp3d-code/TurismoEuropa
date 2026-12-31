"use client";
import { useId, useState, useImperativeHandle, useRef, type Ref } from "react";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import type { TravelOption } from "../engine/routes";
import { place, city, fmt, duration } from "../models/plan";
import type { Edge } from "../engine/graph";
import { Geo } from "./UI";
import styles from "./RouteMap.module.css";

const colors = ["#007970", "#7647ba", "#c44921"];

export function comparisonLabel(choices: TravelOption[], index: number) {
  const current = choices[index];
  if (choices.length < 2 || current.sim.issues.length) return "";
  const others = choices.filter((x, i) => i !== index && !x.sim.issues.length);
  if (!others.length) return "";
  const cost = others.every((x) => x.sim.total > current.sim.total);
  const fastest =
    current.minutes > 0 && others.every((x) => x.minutes > current.minutes);
  if (fastest && cost) return "Menor tiempo y costo";
  return fastest ? "Más rápida" : cost ? "Menor costo" : "";
}

export function legSummary(legs: Edge[][]) {
  return legs
    .map((leg) =>
      leg
        .map(
          (edge, i) =>
            edge.mode +
            (i < leg.length - 1 ? " vía " + city(edge.to).name : ""),
        )
        .join(" + "),
    )
    .join(" → ");
}

export type RouteMapControls = { reveal: (number: number) => void };

export function RouteMap({
  ref,
  choices,
  current,
  choose,
  initialOpen = false,
}: {
  ref?: Ref<RouteMapControls>;
  choices: TravelOption[];
  current?: number;
  choose?: (index: number) => void;
  initialOpen?: boolean;
}) {
  const [expanded, show] = useState(initialOpen);
  const [focus, highlight] = useState(0);
  const id = useId();
  const region = useRef<HTMLElement>(null);
  useImperativeHandle(
    ref,
    () => ({
      reveal(number) {
        show(true);
        highlight(number);
        requestAnimationFrame(() => {
          const panel = region.current;
          panel?.scrollIntoView({ block: "start" });
          panel
            ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
            ?.focus({ preventScroll: true });
        });
      },
    }),
    [],
  );
  const selected = focus <= choices.length ? focus : 0;
  if (!choices.length) return null;
  return (
    <section
      ref={region}
      className={styles.panel + (choose ? " " + styles.comparison : "")}
      aria-label="Mapa de las rutas propuestas"
    >
      {!choose && (
        <button
          className={styles.toggle}
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => show(!expanded)}
        >
          <MapIcon aria-hidden size={18} />
          {expanded ? "Ocultar mapa" : "Ver rutas en el mapa"}
          <ChevronDown aria-hidden size={18} />
        </button>
      )}
      {(expanded || choose) && (
        <div className={styles.body} id={id}>
          <div
            className={styles.switches}
            role="group"
            aria-label="Resaltar una ruta"
          >
            <button aria-pressed={!selected} onClick={() => highlight(0)}>
              Todas
            </button>
            {choices.map((_, index) => (
              <button
                key={index}
                aria-pressed={selected === index + 1}
                onClick={() => highlight(index + 1)}
              >
                <i aria-hidden style={{ backgroundColor: colors[index] }} />
                Ruta {index + 1}
              </button>
            ))}
          </div>
          <div className={"mapFrame " + styles.canvas}>
            <Geo
              choices={choices}
              highlight={selected}
              colors={colors}
              current={current}
            />
          </div>
          <div className={styles.list} aria-live="polite">
            {choices.map(
              ({ stops, visits, plan, sim, minutes, overBudget }, i) => {
                if (!choose && selected && selected !== i + 1) return null;
                const active = current === i + 1;
                if (choose)
                  return (
                    <section key={i} data-focus={selected === i + 1}>
                      <button
                        type="button"
                        onClick={() =>
                          highlight(selected === i + 1 ? 0 : i + 1)
                        }
                        aria-label={"Resaltar ruta " + (i + 1)}
                        aria-pressed={selected === i + 1}
                      >
                        <span className={styles.name}>
                          <i
                            aria-hidden
                            style={{ backgroundColor: colors[i] }}
                          />
                          Ruta {i + 1}
                          {comparisonLabel(choices, i) && (
                            <span className={styles.advantage}>
                              {comparisonLabel(choices, i)}
                            </span>
                          )}
                          {active && <small>En tu plan</small>}
                        </span>
                        <b>{stops.join(" → ")}</b>
                        <span>
                          {legSummary(sim.r.legs) || "Sin conexión disponible"}
                        </span>
                      </button>
                      <div className={styles.total}>
                        <span>
                          <strong>{fmt(sim.total, plan)}</strong> ·{" "}
                          {duration(minutes)}
                        </span>
                        {overBudget && (
                          <small className={styles.limit}>
                            Supera el límite en {fmt(overBudget, plan)}
                          </small>
                        )}
                        {!active && !overBudget && !sim.issues.length && (
                          <button type="button" onClick={() => choose(i)}>
                            Elegir ruta {i + 1}
                          </button>
                        )}
                      </div>
                    </section>
                  );
                return (
                  <div key={i}>
                    <i aria-hidden style={{ backgroundColor: colors[i] }} />
                    <b>Ruta {i + 1}</b>
                    <span>
                      {stops.join(" → ")}
                      {stops.length === 1 &&
                        " · " + visits.map((v) => place(v).name).join(" → ")}
                      {overBudget && (
                        <small className={styles.limit}>
                          {fmt(sim.total, plan)} · {fmt(overBudget, plan)} sobre
                          el límite
                        </small>
                      )}
                    </span>
                  </div>
                );
              },
            )}
          </div>
          <p>
            {choose ? "Total estimado del grupo y tiempo de traslado. " : ""}Los
            trazados son orientativos. Selecciona una ruta para ver sus paradas
            en orden.
          </p>
        </div>
      )}
    </section>
  );
}
