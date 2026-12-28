import type { Activity, Simulation } from "../engine/schedule";
import { dailySpending, dayEnd } from "../engine/spending";
import { ticketCount } from "../engine/tickets";
import { addDate, duration, place, time, type Plan } from "../models/plan";

const spanishDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso + "T12:00Z").toLocaleDateString("es-ES", {
    ...options,
    timeZone: "UTC",
  });
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function travelDates(p: Plan) {
  if (!p.date) return "Fechas por definir";
  const last = addDate(p.date, p.t.days - 1);
  const date = (s: string, year = true) =>
    spanishDate(s, {
      day: "numeric",
      month: "long",
      year: year ? "numeric" : undefined,
    });
  if (p.t.days === 1) return date(p.date);
  const start =
    p.date.slice(0, 7) === last.slice(0, 7)
      ? String(Number(p.date.slice(8)))
      : date(p.date, p.date.slice(0, 4) !== last.slice(0, 4));
  return "Del " + start + " al " + date(last);
}

export function itineraryStops(p: Plan, sim: Simulation) {
  const ids =
    p.mode === "study"
      ? [p.s.base, ...p.t.visits.map((id) => place(id).city), p.s.base]
      : sim.r.route;
  return ids.filter((id, i) => !i || id !== ids[i - 1]);
}

// Solo se simplifican los nombres automáticos. Se respetan los que escribió el viajero.
function activityName(p: Plan, a: Activity, where: string) {
  if (p.edits[a.id] || a.kind === "otro") return a.title;
  if (a.pid) return a.pid === "eiffel" ? a.title + " (explanada)" : a.title;
  const [label, location] = a.title.split(" · ");
  if (a.kind === "trayecto" && label.includes(" → ") && location) {
    const [from, to] = label.split(" → ");
    return (
      (location === "avión" ? "Vuelo" : capitalize(location)) +
      " de " +
      from +
      " a " +
      to
    );
  }
  if (p.mode === "study")
    return a.kind === "espera" ? "Espera hasta la apertura" : a.title;
  switch (a.kind) {
    case "clase":
      return a.start < 780 ? "Jornada de mañana" : "Continuación de la jornada";
    case "comida":
      return location && location !== where ? label + " en " + location : label;
    case "libre":
      if (label.startsWith("Recorrer ")) return "Paseo por " + label.slice(9);
      if (label.includes("apertura")) return "Tiempo libre hasta la apertura";
      return a.start >= 1200
        ? "Noche libre"
        : a.start >= 840
          ? "Tarde libre"
          : "Tiempo libre";
    case "descanso":
      if (label === "Inicio de la última noche")
        return "Última noche en " + location;
      return label === "Descanso en casa"
        ? label
        : "Alojamiento en " + location;
    default:
      return a.title;
  }
}

export function itineraryDays(p: Plan, sim: Simulation) {
  const study = p.mode === "study";
  const spend = dailySpending(p, sim, [], dayEnd(p.t.days)).days;
  const days = spend.map((d, i) => {
    const raw = sim.items.filter(
      (a) => a.day === d.day && !(study && a.kind === "clase"),
    );
    const prev = spend[i - 1]?.destination;
    const location =
      prev && prev !== d.destination && !study
        ? prev + " a " + d.destination
        : d.destination;
    let charge = 0;
    const entries = raw.map((a) => {
      const attraction = a.pid ? place(a.pid) : undefined;
      const count = a.pid ? ticketCount(p.t, a.pid) : 0;
      const unknown =
        !!attraction &&
        attraction.price == null &&
        attraction.estimate == null &&
        !p.t.covered.includes("Entradas") &&
        !p.edits[a.id];
      const conflict = sim.clashes.has(a.id);
      const flight = !study && a.kind === "margen" && !!p.t.calendar;
      const overnight = a.start + a.duration > 1440;
      const end = a.start + a.duration;
      const detail: string[] = [];
      if (count) detail.push(count + (count === 1 ? " entrada" : " entradas"));
      if (attraction && p.t.covered.includes("Entradas"))
        detail.push("Gasto cubierto");
      if (conflict) detail.push("Revisa el cruce de horarios");
      if (overnight) detail.push("Termina al día siguiente");
      if (flight)
        detail.push(
          "Día reservado para el vuelo. Confirma la hora de salida y el traslado al aeropuerto.",
        );
      const source = attraction?.source;
      const check = a.pending
        ? source && source.startsWith("https://")
          ? source
          : ""
        : undefined;
      if (check === "") detail.push("Horario y precio por confirmar");
      const amount = a.price > 0 ? d.planned[charge++]?.cents : undefined;
      return {
        title: flight
          ? "Vuelo a Latinoamérica desde " + d.destination
          : activityName(p, a, d.destination),
        detail: detail.join(" · "),
        check,
        conflict,
        amount,
        unknown,
        flight,
        range: flight
          ? "Todo el día"
          : time(a.start) + " - " + (end === 1440 ? "24:00" : time(end)),
        length: flight ? "" : duration(a.duration),
        ticket: !!attraction,
        travel: a.kind === "trayecto",
        free: a.kind === "libre",
      };
    });
    const date = d.date
      ? capitalize(
          spanishDate(d.date, {
            weekday: "long",
            day: "numeric",
            month: "long",
          }),
        )
      : "";
    return { ...d, location, date, entries };
  });
  return days.filter((d) => d.entries.length > 0);
}
