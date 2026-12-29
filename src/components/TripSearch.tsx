import { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  Minus,
  MapPinPlus,
  PlaneLanding,
  PlaneTakeoff,
  Plus,
  UsersRound,
  X,
} from "lucide-react";
import { calendarError, tourismDays } from "../engine/calendar";
import { addDate, city, fmt } from "../models/plan";
import {
  middleStops,
  queryDays,
  queryFromPlan,
  type TripQuery,
} from "../models/trip-query";
import { useApp } from "../state/store";
import { CityOptions } from "./UI";
import s from "./TripSearch.module.css";

function dayCount(n: number) {
  return n + (n === 1 ? " día" : " días");
}

function availability(free: number, work: number) {
  if (free < 0) return "Revisa los días con compromisos en el siguiente paso.";
  const parts = [dayCount(free) + " para turismo y traslados"];
  if (work) parts.push(dayCount(work) + " con compromisos");
  parts.push("1 día para el vuelo");
  return parts.join(" · ");
}

function Endpoint({
  arrival,
  value,
  onChange,
}: {
  arrival?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const Icon = arrival ? PlaneLanding : PlaneTakeoff;
  return (
    <label className={s.field}>
      <Icon aria-hidden />
      <span>{arrival ? "Ciudad de inicio" : "Ciudad de regreso"}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elige ciudad</option>
        <CityOptions />
      </select>
      <b aria-hidden>{value ? city(value).name : "Elige ciudad"}</b>
      <ChevronDown className={s.chevron} aria-hidden />
    </label>
  );
}

function TripDate({
  label,
  value,
  min,
  change,
}: {
  label: string;
  value: string;
  min?: string;
  change: (date: string) => void;
}) {
  return (
    <label className={s.field}>
      <CalendarDays aria-hidden />
      <span>{label}</span>
      <input
        type="date"
        aria-label={label}
        value={value}
        min={min}
        onChange={(e) => change(e.target.value)}
      />
      {!value && <b aria-hidden>Elige fecha</b>}
    </label>
  );
}

function WorkDays({
  atStart,
  id,
  sameCity,
  value,
  change,
}: {
  atStart?: boolean;
  id: string;
  sameCity?: boolean;
  value: number;
  change: (n: number) => void;
}) {
  const stage = atStart ? "inicio" : "regreso";
  const label = "Días en la ciudad de " + stage;
  return (
    <div className={s.counter}>
      <label htmlFor={"days-" + stage}>
        {id
          ? "Días en " + city(id).name + (sameCity ? " al " + stage : "")
          : atStart
            ? "Días al inicio"
            : "Días al regreso"}
      </label>
      <div>
        <button
          type="button"
          aria-label={"Restar un día al " + stage}
          disabled={!value}
          onClick={() => change(value - 1)}
        >
          <Minus />
        </button>
        <input
          type="number"
          id={"days-" + stage}
          aria-label={label}
          min={0}
          max={59}
          value={value}
          inputMode="numeric"
          onFocus={(e) => e.target.select()}
          onChange={(e) =>
            change(
              Math.min(59, Math.max(0, Math.round(Number(e.target.value)))),
            )
          }
        />
        <button
          type="button"
          aria-label={"Añadir un día al " + stage}
          disabled={value >= 59}
          onClick={() => change(value + 1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}

export function TripSearch() {
  const { plan, tripQuery, set, open } = useApp();
  const query = tripQuery ?? queryFromPlan(plan);
  const { startCity, returnCity, start, end, travelers, startDays, endDays } =
    query;
  const [submitted, submit] = useState(false);
  const days = queryDays(query);
  const free = tourismDays(days, query);
  const work = startDays + endDays;
  const stops = middleStops(plan, query);
  const incomplete = !!start !== !!end;
  let error = "";
  if (submitted && incomplete)
    error = "Completa las dos fechas o bórralas para buscar por días.";
  else if (start && end && days < 2)
    error = "El regreso debe ser posterior a la llegada.";
  else if (days > 60) error = "Elige un viaje de hasta 60 días.";
  else if (start && end) error = calendarError(days, query);
  function change(patch: Partial<TripQuery>) {
    set({ tripQuery: { ...query, ...patch } });
  }
  return (
    <form
      className={s.search}
      aria-label="Planifica tu viaje"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(incomplete);
        if (error || incomplete) return;
        set({ tripQuery: query, dialog: "compare" });
      }}
    >
      <div className={s.bar}>
        <div className={s.cities}>
          <Endpoint
            arrival
            value={startCity}
            onChange={(startCity) => change({ startCity })}
          />
          <button
            type="button"
            aria-label="Intercambiar ciudades"
            className={s.swap}
            onClick={() =>
              change({
                startCity: returnCity,
                returnCity: startCity,
                startDays: endDays,
                endDays: startDays,
              })
            }
          >
            <ArrowLeftRight />
          </button>
          <Endpoint
            value={returnCity}
            onChange={(returnCity) => change({ returnCity })}
          />
        </div>
        <div className={s.dates}>
          <TripDate
            label="Fecha de llegada"
            value={start}
            change={(start) => change({ start })}
          />
          <TripDate
            label="Fecha de regreso"
            value={end}
            min={start ? addDate(start, 1) : undefined}
            change={(end) => change({ end })}
          />
        </div>
        <div
          className={s.commitments}
          role="group"
          aria-label="Días con compromisos"
        >
          <strong>
            <BriefcaseBusiness />
            Trabajo, estudios o competencia
          </strong>
          <WorkDays
            atStart
            id={startCity}
            sameCity={startCity === returnCity}
            value={startDays}
            change={(startDays) => change({ startDays })}
          />
          <WorkDays
            id={returnCity}
            sameCity={startCity === returnCity}
            value={endDays}
            change={(endDays) => change({ endDays })}
          />
          <button
            className={"btn " + s.addCity}
            type="button"
            onClick={() => {
              submit(incomplete);
              if (!incomplete && !error) open("cities");
            }}
          >
            <MapPinPlus /> Agregar ciudad
          </button>
        </div>
        <div className={s.actions}>
          <label className={s.field}>
            <UsersRound aria-hidden />
            <span>Viajeros</span>
            <select
              value={travelers}
              onChange={(e) => change({ travelers: Number(e.target.value) })}
            >
              {Array.from({ length: 30 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} {i === 0 ? "persona" : "personas"}
                </option>
              ))}
            </select>
            <b aria-hidden>
              {travelers} {travelers === 1 ? "persona" : "personas"}
            </b>
            <ChevronDown className={s.chevron} aria-hidden />
          </label>
          <button type="submit" className="primary">
            Ver 3 rutas <ArrowRight />
          </button>
        </div>
      </div>
      {(start ||
        end ||
        work > 0 ||
        !!error ||
        stops.length > 0 ||
        query.budget > 0) && (
        <div className={s.info}>
          {stops.length > 0 && (
            <strong>
              Paradas · {stops.map((id) => city(id).name).join(" · ")}
            </strong>
          )}
          <span role={error ? "alert" : "status"}>
            {error ||
              (incomplete
                ? "Selecciona la otra fecha para calcular tus días disponibles."
                : availability(free, work))}
          </span>
          {query.budget > 0 && (
            <button type="button" onClick={() => change({ budget: 0 })}>
              <X /> Quitar límite de {fmt(query.budget, plan)}
            </button>
          )}
          {(start || end) && (
            <button
              type="button"
              onClick={() =>
                change({
                  start: "",
                  end: "",
                  free: days > 0 && !error ? Math.max(0, free) : query.free,
                })
              }
            >
              <X /> Borrar fechas
            </button>
          )}
        </div>
      )}
    </form>
  );
}
