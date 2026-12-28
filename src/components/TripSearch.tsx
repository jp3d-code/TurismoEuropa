import { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  PlaneLanding,
  PlaneTakeoff,
  UsersRound,
  X,
} from "lucide-react";
import { calendarDays, emptyCalendar, tourismDays } from "../engine/calendar";
import { addDate, city } from "../models/plan";
import { baseForOuting } from "../models/windows";
import { useApp, type TripQuery } from "../state/store";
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

export function TripSearch() {
  const { plan, tripQuery, filters, set } = useApp();
  const { t } = plan;
  const query =
    tripQuery?.plan === plan
      ? tripQuery
      : {
          plan,
          startCity:
            t.calendar?.startCity ??
            t.route[0] ??
            baseForOuting(filters.q, filters.city),
          returnCity: t.calendar?.returnCity ?? t.route.at(-1) ?? "",
          start: plan.date,
          end: addDate(plan.date, t.days - 1),
          travelers: t.travelers,
        };
  const { startCity, returnCity, start, end, travelers } = query;
  const [submitted, submit] = useState(false);
  const days = calendarDays(start, end);
  const calendar = t.calendar ?? emptyCalendar;
  const free = tourismDays(days, calendar);
  const work = calendar.startDays + calendar.endDays;
  const incomplete = !!start !== !!end;
  let error = "";
  if (submitted && incomplete)
    error = "Completa las dos fechas o bórralas para buscar por días.";
  else if (start && end && days < 2)
    error = "El regreso debe ser posterior a la llegada.";
  else if (days > 60) error = "Elige un viaje de hasta 60 días.";
  function change(patch: Partial<Omit<TripQuery, "plan">>) {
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
              change({ startCity: returnCity, returnCity: startCity })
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
      {(start || end) && (
        <div className={s.info}>
          <span role={error ? "alert" : "status"}>
            {error ||
              (incomplete
                ? "Selecciona la otra fecha para calcular tus días disponibles."
                : availability(free, work))}
          </span>
          <button type="button" onClick={() => change({ start: "", end: "" })}>
            <X /> Borrar fechas
          </button>
        </div>
      )}
    </form>
  );
}
