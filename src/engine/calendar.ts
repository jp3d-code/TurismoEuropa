import type { Trip } from "./trip";

export type TravelCalendar = {
  startCity: string;
  returnCity: string;
  startDays: number;
  endDays: number;
  freeFrom: number;
};

export const emptyCalendar: TravelCalendar = {
  startCity: "",
  returnCity: "",
  startDays: 0,
  endDays: 0,
  freeFrom: 17 * 60,
};

export function calendarDays(start: string, end: string) {
  if (!start || !end) return 0;
  return Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
}

export function tourismDays(days: number, cal: TravelCalendar) {
  return days - cal.startDays - cal.endDays - 1;
}

export function dayKind(t: Trip, day: number) {
  const cal = t.calendar;
  if (!cal) return "tourism";
  if (day === t.days) return "flight";
  if (day <= cal.startDays || day >= t.days - cal.endDays) return "work";
  return "tourism";
}

export function calendarError(days: number, cal: TravelCalendar) {
  if (days < 2 || days > 60 || !Number.isInteger(days))
    return "Elige entre 2 y 60 días contando la llegada y el regreso.";
  const free = tourismDays(days, cal);
  if (free < 0)
    return "Los compromisos y el día del vuelo superan la duración del viaje.";
  if (
    free === 0 &&
    cal.startCity &&
    cal.returnCity &&
    cal.startCity !== cal.returnCity
  )
    return "Falta un día para el traslado a la ciudad de regreso antes de los compromisos o del vuelo.";
  if (!free && !cal.freeFrom)
    return "No queda tiempo para visitas. Amplía las fechas o habilita salidas por la tarde.";
  return "";
}
