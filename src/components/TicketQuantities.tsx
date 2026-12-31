"use client";

import { ChevronDown, Minus, Plus, Ticket } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { simulate, type Simulation } from "../engine/schedule";
import { ticketCount, withTicketCount } from "../engine/tickets";
import { city, fmt, place } from "../models/plan";
import { useApp } from "../state/store";
import styles from "./TicketQuantities.module.css";
import { TicketLink } from "./TicketOffice";

function Quantity({
  name,
  value,
  change,
}: {
  name: string;
  value: number;
  change: (n: number) => void;
}) {
  const [empty, setEmpty] = useState(false);
  return (
    <div className={styles.stepper}>
      <button
        type="button"
        aria-label={"Restar una entrada para " + name}
        disabled={value <= 1}
        onClick={() => change(value - 1)}
      >
        <Minus size={16} />
      </button>
      <input
        aria-label={"Entradas para " + name}
        type="number"
        inputMode="numeric"
        min={1}
        max={30}
        value={empty ? "" : value}
        onFocus={(e) => e.target.select()}
        onBlur={() => setEmpty(false)}
        onChange={(e) => {
          setEmpty(!e.target.value);
          if (e.target.value) {
            const n = Math.round(e.target.valueAsNumber);
            change(Math.max(1, Math.min(30, n)));
          }
        }}
      />
      <button
        type="button"
        aria-label={"Sumar una entrada para " + name}
        disabled={value >= 30}
        onClick={() => change(value + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

export function TicketQuantities({
  sim,
  collapsible = false,
}: {
  sim?: Simulation;
  collapsible?: boolean;
}) {
  const { plan, update } = useApp();
  const panel = useId();
  const [expanded, setExpanded] = useState(false);
  const { t } = plan;
  const result = useMemo(() => sim ?? simulate(plan), [sim, plan]);
  const covered = t.covered.includes("Entradas");
  if (!t.visits.length) return null;
  const visits = [...new Set(t.visits)].map(place);
  const unknown =
    !covered && visits.some((v) => v.price == null && v.estimate == null);
  const total = (
    <strong aria-live="polite">
      {unknown ? "Subtotal conocido" : "Total de entradas"} ·{" "}
      {fmt(result.costs.Entradas, plan)}
    </strong>
  );
  return (
    <section
      className={styles.root + " " + (collapsible ? styles.panel : "box")}
      aria-label="Entradas por visita"
    >
      {collapsible ? (
        <button
          className={styles.trigger}
          type="button"
          aria-expanded={expanded}
          aria-controls={panel}
          aria-label="Ajustar entradas por visita"
          onClick={() => setExpanded(!expanded)}
        >
          <Ticket size={22} aria-hidden />
          <span>
            <strong>Ajustar entradas por visita</strong>
            <small>
              {t.travelers} {t.travelers === 1 ? "viajero" : "viajeros"} ·{" "}
              {total}
            </small>
          </span>
          <ChevronDown size={20} aria-hidden />
        </button>
      ) : (
        <div className={styles.heading}>
          <h2>
            <Ticket size={21} aria-hidden /> Entradas por visita
          </h2>
          {total}
        </div>
      )}
      <div id={panel} hidden={collapsible && !expanded}>
        <p>
          Se calcula una entrada por viajero. Cambia la cantidad si solo parte
          del grupo asiste o si compras para acompañantes.
        </p>
        {visits.map((v) => {
          const quantity = ticketCount(t, v.id);
          const unit = v.price ?? v.estimate;
          const visit = result.items.find((item) => item.pid === v.id);
          const edited =
            visit &&
            !visit.locked &&
            plan.edits[visit.id] &&
            unit != null &&
            !covered
              ? { activityId: visit.id, unitPrice: unit }
              : undefined;
          const manual =
            edited &&
            visit &&
            Math.abs(visit.price - quantity * edited.unitPrice) >= 0.005;
          const subtotal = covered
            ? 0
            : (visit?.price ?? (unit ?? 0) * quantity);
          const change = (n: number) =>
            update(withTicketCount(plan, v.id, n, edited));
          return (
            <div key={v.id} className={styles.line}>
              <div className={styles.description}>
                <b>{v.name}</b>
                <small>
                  {city(v.city).name} ·{" "}
                  {manual
                    ? "Costo del grupo editado en el itinerario"
                    : covered
                      ? "Gasto cubierto"
                      : v.price === 0
                        ? "Entrada gratuita"
                        : unit == null
                          ? "Tarifa por confirmar"
                          : (v.price == null ? "Estimación de " : "") +
                            fmt(unit, plan) +
                            " por entrada"}
                </small>
                {!visit && <small>Falta programar la visita.</small>}
                <TicketLink v={v} compact />
              </div>
              {manual ? (
                <button
                  type="button"
                  className="textBtn"
                  onClick={() => change(quantity)}
                >
                  Usar tarifa por entrada
                </button>
              ) : (
                <Quantity name={v.name} value={quantity} change={change} />
              )}
              <div className={styles.price}>
                <strong>
                  {!covered && unit == null ? "Pendiente" : fmt(subtotal, plan)}
                </strong>
                {t.tickets?.[v.id] != null && !manual && (
                  <button
                    type="button"
                    aria-label={"Usar viajeros para " + v.name}
                    className="textBtn"
                    onClick={() => change(t.travelers)}
                  >
                    Usar viajeros ({t.travelers})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
