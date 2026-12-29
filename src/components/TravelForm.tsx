import { ArrowLeftRight, CalendarDays, PlaneTakeoff } from "lucide-react";
import { city } from "../models/plan";
import {
  tourismDays,
  calendarError,
  type TravelCalendar,
} from "../engine/calendar";
import type { Trip } from "../engine/trip";
import { CitySelect, Field, Num } from "./UI";
import { Cash } from "./Settings";
import s from "./TravelForm.module.css";

import { Commitments, type Edit } from "./Commitments";
export function TravelSummary({ t }: { t: Trip }) {
  const c = t.calendar;
  if (!c) return null;
  const available = tourismDays(t.days, c);
  const work = c.startDays + c.endDays;
  const error = calendarError(t.days, c);
  return (
    <div className={s.summary} aria-live="polite">
      <CalendarDays size={20} />
      <div>
        <strong>
          {error ||
            Math.max(0, available) +
              (available === 1 ? " día para turismo" : " días para turismo") +
              " y traslados"}
        </strong>
        {!error && (
          <span>
            {t.days} días en Europa ·{" "}
            {work > 0 &&
              work +
                (work === 1
                  ? " día con compromisos · "
                  : " días con compromisos · ")}
            1 día para el vuelo
          </span>
        )}
      </div>
      <div>
        <strong>
          <PlaneTakeoff size={15} />{" "}
          {c.returnCity
            ? "Regreso desde " + city(c.returnCity).name
            : "Regreso a Latinoamérica"}
        </strong>
        <span>
          Llegada a la ciudad como máximo la víspera. Confirma el vuelo y el
          traslado al aeropuerto.
        </span>
      </div>
    </div>
  );
}

type Props = {
  t: Trip;
  calendar: TravelCalendar;
  change: Edit;
  start: string;
  end: string;
  dates: (a: string, b: string) => void;
  free: number;
  setFree: (n: number) => void;
  setBudget: (n: number) => void;
  setTravelers: (n: number) => void;
};

export function TravelForm({
  t,
  calendar: c,
  change,
  start,
  end,
  dates,
  free,
  setFree,
  setBudget,
  setTravelers,
}: Props) {
  const dated = !!start || !!end;
  return (
    <section className={s.form} aria-label="Fechas y ciudades del viaje">
      <div className={s.first}>
        <div className={s.endpoints}>
          <CitySelect
            label="Ciudad de inicio"
            value={c.startCity}
            placeholder="Según la ruta"
            onChange={(startCity) => change({ startCity })}
          />
          <button
            className={s.swap}
            aria-label="Intercambiar ciudades"
            type="button"
            onClick={() =>
              change({
                startCity: c.returnCity,
                returnCity: c.startCity,
                startDays: c.endDays,
                endDays: c.startDays,
              })
            }
          >
            <ArrowLeftRight size={16} />
          </button>
          <CitySelect
            label="Ciudad de regreso"
            value={c.returnCity}
            placeholder="Según la ruta"
            onChange={(returnCity) => change({ returnCity })}
          />
        </div>
        <div className={s.dates}>
          <Field label="Llegada a Europa">
            <input
              type="date"
              value={start}
              onChange={(e) => dates(e.target.value, end)}
            />
          </Field>
          <Field label="Vuelo de regreso">
            <input
              type="date"
              value={end}
              min={start || undefined}
              onChange={(e) => dates(start, e.target.value)}
            />
          </Field>
        </div>
      </div>
      <div className={s.legend}>
        <strong>Trabajo, estudios o competencia</strong>
        <small>
          Reserva días en la ciudad de inicio, en la de regreso o en ambas.
        </small>
      </div>
      <div className={s.values}>
        <Commitments calendar={c} change={change} />
        {!dated && (
          <Num
            label="Días para turismo"
            value={free}
            min={0}
            max={59}
            onChange={setFree}
          />
        )}
        <Num
          label="Viajeros"
          min={1}
          max={30}
          value={t.travelers}
          onChange={setTravelers}
        />
        <Cash
          optional
          label="Presupuesto"
          value={t.budget}
          onChange={setBudget}
        />
      </div>
      {dated && (
        <div className={s.dated}>
          <span>
            {start && end
              ? "Los días de turismo se calculan con las dos fechas."
              : "Completa las dos fechas o indica la duración en días."}
          </span>
          <button
            className="textBtn"
            type="button"
            onClick={() => dates("", "")}
          >
            Usar días sin fechas
          </button>
        </div>
      )}
      {(!dated || (start && end)) && <TravelSummary t={t} />}
    </section>
  );
}
