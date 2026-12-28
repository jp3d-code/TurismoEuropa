"use client";
import { useId, useState } from "react";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import type { TravelOption } from "../engine/routes";
import { place } from "../models/plan";
import { Geo } from "./UI";
import styles from "./RouteMap.module.css";

const colors = ["#007970", "#7647ba", "#c44921"];

export function RouteMap({ choices }: { choices: TravelOption[] }) {
  const [expanded, show] = useState(false);
  const [focus, highlight] = useState(0);
  const id = useId();
  const selected = focus <= choices.length ? focus : 0;
  if (!choices.length) return null;
  return (
    <section className={styles.panel} aria-label="Mapa de las rutas propuestas">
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
      {expanded && (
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
            <Geo choices={choices} highlight={selected} colors={colors} />
          </div>
          <div className={styles.list} aria-live="polite">
            {choices.map(({ stops, visits }, i) => {
              if (selected && selected !== i + 1) return null;
              return (
                <div key={i}>
                  <i aria-hidden style={{ backgroundColor: colors[i] }} />
                  <b>Ruta {i + 1}</b>
                  <span>
                    {stops.join(" → ")}
                    {stops.length === 1 &&
                      " · " + visits.map((v) => place(v).name).join(" → ")}
                  </span>
                </div>
              );
            })}
          </div>
          <p>
            Los trazados son orientativos. Selecciona una ruta para ver sus
            paradas en orden.
          </p>
        </div>
      )}
    </section>
  );
}
