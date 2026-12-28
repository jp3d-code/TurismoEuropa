import { addDate, city, place, type Plan } from "../models/plan";
import { absolute, type Activity, type Simulation } from "./schedule";

export const DAY = 1440;

export const ganttTypes = {
  trayecto: { name: "Traslados", color: "#368be0" },
  visita: { name: "Visitas", color: "#069784" },
  comida: { name: "Comidas", color: "#f59b33" },
  libre: { name: "Tiempo libre", color: "#56c6c1" },
  descanso: { name: "Descanso", color: "#8972d8" },
  clase: { name: "Compromisos", color: "#ce5477" },
  espera: { name: "Esperas", color: "#a4895b" },
  margen: { name: "Margen", color: "#8194aa" },
  otro: { name: "Otras actividades", color: "#5262ae" },
};

export function ganttType(kind: string) {
  return Object.hasOwn(ganttTypes, kind)
    ? ganttTypes[kind as keyof typeof ganttTypes]
    : ganttTypes.otro;
}

export type Segment = {
  activity: Activity;
  from: number;
  to: number;
  conflict: boolean;
};

export type GanttRow = {
  title: string;
  first: number;
  last: number;
  segments: Segment[];
};

// Los intervalos son semiabiertos. Un bloque que termina a medianoche no
// añade un día. Si hay conflicto, conserva cada barra en su propia línea.
export function lanes(segments: Segment[]) {
  const lines: Segment[][] = [];
  for (const segment of segments) {
    const line = lines.find((l) => l[l.length - 1].to <= segment.from);
    if (line) line.push(segment);
    else lines.push([segment]);
  }
  return lines;
}

export function buildGantt(
  p: Plan,
  sim: Pick<Simulation, "items" | "clashes" | "r">,
) {
  const short = p.mode === "study";
  const segments = sim.items
    .map((activity) => ({
      activity,
      from: absolute(activity),
      to: absolute(activity) + activity.duration,
      conflict: sim.clashes.has(activity.id),
    }))
    .sort((a, b) => a.from - b.from);
  const count = segments.reduce(
    (n, s) => Math.max(n, Math.ceil(s.to / DAY)),
    p.t.days,
  );
  const stages: GanttRow[] = [];
  let nextDay = 0;
  if (!short) {
    sim.r.route.forEach((id, i) => {
      const length = sim.r.daysByCity[i];
      if (!length) return;
      stages.push({
        title: city(id).name,
        first: nextDay,
        last: nextDay + length - 1,
        segments: [],
      });
      nextDay += length;
    });
  }
  // Una salida corta es de ida y vuelta. No deducir una pernocta de su ruta.
  while (nextDay < count) {
    const d = nextDay++;
    const title =
      d >= p.t.days
        ? "Fuera del plan"
        : short
          ? city(p.s.base).name
          : "Día " + (d + 1);
    stages.push({ title, first: d, last: d, segments: [] });
  }
  const days = stages.flatMap((stage) =>
    Array.from({ length: stage.last - stage.first + 1 }, (_, i) => {
      const day = stage.first + i;
      const start = DAY * day;
      const end = start + DAY;
      const pieces = segments
        .filter((s) => s.from < end && s.to > start)
        .map((s) => ({
          ...s,
          from: Math.max(start, s.from),
          to: Math.min(end, s.to),
        }));
      if (short && day < p.t.days) {
        const names = pieces.flatMap(({ activity: a }) => {
          const id = a.pid ? place(a.pid).city : a.cityId;
          return id ? [city(id).name] : [];
        });
        if (names.length) stage.title = [...new Set(names)].join(" · ");
      }
      const groups = new Map<string, GanttRow>();
      for (const s of pieces) {
        const title = ganttType(s.activity.kind).name;
        if (!groups.has(title))
          groups.set(title, { title, first: day, last: day, segments: [] });
        groups.get(title)!.segments.push(s);
      }
      // Las salidas muestran también el tiempo disponible hasta la hora límite.
      const includeWindow = short && day < p.t.days;
      let from = includeWindow ? start + (day === 0 ? p.s.start : 0) : end;
      let to = includeWindow
        ? start + (day === p.s.nights ? p.s.end : DAY)
        : start;
      for (const s of pieces) {
        from = Math.min(from, s.from);
        to = Math.max(to, s.to);
      }
      const low = Math.floor(from / 60) * 60;
      const high = Math.ceil(to / 60) * 60;
      return {
        stage,
        date: addDate(p.date, day),
        pieces,
        groups: [...groups.values()],
        from: low < high ? low : start,
        to: low < high ? high : end,
      };
    }),
  );
  // El descanso sigue en la etapa donde comenzó, incluso si cruza al día
  // de la siguiente parada. El detalle por horas sí se corta a medianoche.
  for (const s of segments) days[s.activity.day - 1].stage.segments.push(s);
  return { stages, days, segments };
}
