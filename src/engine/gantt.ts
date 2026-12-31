import { addDate, city, place, type Plan } from "../models/plan";
import { absolute, type Activity, type Simulation } from "./schedule";

export const DAY = 1440;

export const ganttTypes = {
  etapa: { name: "Estancia", color: "#41658a" },
  vuelo: { name: "Vuelo de regreso", color: "#7855b7" },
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

export type DayRange = {
  title: string;
  first: number;
  last: number;
};

export type GanttRow = DayRange & {
  segments: Segment[];
};

// El intervalo en minutos coloca un traslado y la visita posterior en su
// posición real. Solo las reservas de días completos usan todo el ancho.
export type GanttStep = DayRange & {
  kind: string;
  conflict: boolean;
  timing?: Pick<Segment, "from" | "to">;
};
type Stage = GanttRow & { steps: GanttStep[] };

// Cada visita y cada conexión tiene su propia fila. Los dos turnos de un
// compromiso forman un solo bloque, aunque haya salidas entre los turnos.
function stageSteps(stage: Stage) {
  let work: GanttStep | undefined;
  for (const { activity, from, to, conflict } of stage.segments) {
    const { kind, title, day } = activity;
    if (
      !["trayecto", "visita", "clase", "margen", "vuelo", "otro"].includes(kind)
    )
      continue;
    const first = day - 1;
    const last = Math.ceil(to / DAY) - 1;
    if (kind === "clase" && work && first <= work.last + 1) {
      work.last = Math.max(work.last, last);
      work.conflict ||= conflict;
      continue;
    }
    const step = {
      first,
      last,
      conflict,
      kind,
      timing: kind === "clase" || kind === "vuelo" ? undefined : { from, to },
      title:
        kind === "vuelo"
          ? "Vuelo a Latinoamérica"
          : kind === "clase"
            ? "Compromisos"
            : title,
    };
    stage.steps.push(step);
    if (kind === "clase") work = step;
  }
}

// Una mañana o tarde libre no es un día entero disponible. Tampoco lo es
// un día dedicado a llegar a la ciudad, aunque no tenga visitas programadas.
function addFreeDays(stage: Stage, days: { pieces: Segment[] }[]) {
  let free: GanttStep | undefined;
  for (let i = stage.first; i <= stage.last; i++) {
    const pieces = days[i].pieces;
    if (
      !pieces.some((s) => s.activity.kind === "libre") ||
      pieces.some(
        (s) => !["libre", "comida", "descanso"].includes(s.activity.kind),
      )
    )
      continue;
    if (free && free.last === i - 1) {
      free.last = i;
      free.title = i - free.first + 1 + " días libres";
    } else {
      free = {
        title: "1 día libre",
        first: i,
        last: i,
        kind: "libre",
        conflict: false,
      };
      stage.steps.push(free);
    }
  }
  stage.steps.sort((a, b) => a.first - b.first);
}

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
      activity:
        !short && p.t.calendar && activity.kind === "margen"
          ? { ...activity, kind: "vuelo" }
          : activity,
      from: absolute(activity),
      to: absolute(activity) + activity.duration,
      conflict: sim.clashes.has(activity.id),
    }))
    .sort((a, b) => a.from - b.from);
  const count = segments.reduce(
    (n, s) => Math.max(n, Math.ceil(s.to / DAY)),
    p.t.days,
  );
  const stages: Stage[] = [];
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
        steps: [],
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
    stages.push({ title, first: d, last: d, segments: [], steps: [] });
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
  for (const stage of stages) {
    stageSteps(stage);
    if (!short) addFreeDays(stage, days);
  }
  return { stages, days, segments };
}
