import type { Trip } from "../engine/trip";
import { emptyCalendar } from "../engine/calendar";
import { place } from "./plan";
import { withEndpoints } from "./trip-query";

function endpoints(t: Trip) {
  return (
    t.calendar ?? {
      ...emptyCalendar,
      startCity: t.route[0] ?? "",
      returnCity: t.route.length > 1 ? t.route.at(-1)! : "",
    }
  );
}

export function setEndpoint(t: Trip, id: string, last: boolean): Trip {
  const current = endpoints(t);
  const calendar = { ...current, [last ? "returnCity" : "startCity"]: id };
  const middle = t.route.filter(
    (stop) =>
      stop !== current.startCity && stop !== current.returnCity && stop !== id,
  );
  const route = withEndpoints(middle, calendar);
  return {
    ...t,
    route,
    ...((t.calendar || last) && { calendar }),
    visits: t.visits.filter((v) => route.includes(place(v).city)),
    optional: t.optional.filter((stop) => middle.includes(stop)),
  };
}

// Al añadir una parada se conserva el orden actual, incluido el regreso en
// los circuitos. Si solo se eligió el vuelo, la visita puede iniciar el viaje.
export function addStop(t: Trip, id: string, pid?: string): Trip {
  const route = withEndpoints([...t.route, id], endpoints(t));
  const visits = pid && !t.visits.includes(pid) ? [...t.visits, pid] : t.visits;
  if (!t.calendar) return { ...t, route, visits };
  const { startCity, returnCity } = t.calendar;
  return {
    ...t,
    route,
    visits,
    calendar: {
      ...t.calendar,
      startCity:
        startCity || (route.length === 1 && returnCity ? "" : route[0]),
      returnCity: returnCity || (route.length > 1 ? route.at(-1)! : ""),
    },
  };
}
