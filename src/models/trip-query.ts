import { z } from "zod";
import {
  calendarDays,
  emptyCalendar,
  tourismDays,
  type TravelCalendar,
} from "../engine/calendar";
import { addDate, place, schema, withTrip, type Plan } from "./plan";
import { interests } from "../data/catalog";

// El borrador comparte las validaciones del plan, pero admite fechas parciales
// mientras el viajero completa el formulario. No incluye el plan ni su historial.
const fields = schema.shape.t.shape;
export const querySchema = fields.calendar.unwrap().extend({
  start: schema.shape.date,
  end: schema.shape.date,
  travelers: fields.travelers,
  budget: fields.budget,
  free: z.number().int().min(0).max(59),
  stops: fields.route.max(40),
  required: fields.visits.optional(),
  interests: z
    .array(z.string().refine((key) => interests.includes(key)))
    .max(interests.length)
    .optional(),
});
export type TripQuery = z.infer<typeof querySchema>;

export function queryFromPlan({ t, date }: Plan): TripQuery {
  const calendar = t.calendar ?? {
    ...emptyCalendar,
    startCity: t.route[0] ?? "",
    returnCity: t.route.at(-1) ?? "",
  };
  return {
    ...calendar,
    start: date,
    end: addDate(date, t.days - 1),
    travelers: t.travelers,
    budget: t.budget,
    free: Math.max(0, tourismDays(t.days, calendar)),
    stops: [],
  };
}

export function queryCalendar({
  startCity,
  returnCity,
  startDays,
  endDays,
  freeFrom,
}: TripQuery): TravelCalendar {
  return { startCity, returnCity, startDays, endDays, freeFrom };
}

export function queryDays(q: TripQuery) {
  return q.start || q.end
    ? calendarDays(q.start, q.end)
    : q.free + q.startDays + q.endDays + 1;
}

export function withEndpoints(
  ids: string[],
  { startCity, returnCity }: TravelCalendar,
) {
  const middle = [...new Set(ids)].filter(
    (id) => id !== startCity && id !== returnCity,
  );
  if (startCity) middle.unshift(startCity);
  if (returnCity && (returnCity !== startCity || middle.length > 1))
    middle.push(returnCity);
  return middle;
}

export function middleStops(plan: Plan, draft: TripQuery) {
  const { startCity, returnCity, stops, required = [] } = draft;
  const current = queryFromPlan(plan);
  const keep =
    current.startCity === startCity && current.returnCity === returnCity;
  return [
    ...new Set([
      ...(keep ? plan.t.route : []),
      ...stops,
      ...required.map((id) => place(id).city),
    ]),
  ].filter((id) => id !== startCity && id !== returnCity);
}

// Una visita nueva solo se incorpora al itinerario al confirmar la propuesta.
export function planForStops(plan: Plan, draft: TripQuery | null): Plan {
  if (!draft || plan.mode !== "tour") return plan;
  const { start, travelers, budget, required = [] } = draft;
  const days = queryDays(draft);
  if (days < 2 || days > 60) return plan;
  const calendar = queryCalendar(draft);
  const route = withEndpoints(middleStops(plan, draft), calendar);
  const visits = [
    ...new Set([
      ...plan.t.visits.filter((id) => route.includes(place(id).city)),
      ...required,
    ]),
  ];
  if (
    !route.length &&
    !start &&
    !calendar.startDays &&
    !calendar.endDays &&
    days === plan.t.days &&
    travelers === plan.t.travelers &&
    budget === plan.t.budget
  )
    return plan;
  return withTrip(
    { ...plan, date: start },
    { travelers, budget, days, calendar, route, visits },
  );
}
