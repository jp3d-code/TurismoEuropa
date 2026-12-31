import { connections, type Edge } from "./graph";
import { travelWindow } from "./trip";
import { simulate, type Simulation } from "./schedule";
import { withTrip, type Plan } from "../models/plan";
import { operatorFor } from "../data/operators";

function metrics(path: Edge[]) {
  return {
    path,
    key: path.map((e) => e.to + "-" + e.mode).join("/"),
    cost: path.reduce((v, e) => v + e.price, 0),
    minutes: path.reduce((v, e) => v + e.total, 0),
  };
}

export function transferChoices(
  plan: Plan,
  sim: Simulation,
  index: number,
  limit = 2,
) {
  const { t } = plan;
  const from = t.route[index],
    to = t.route[index + 1];
  const selected = sim.r.legs[index];
  if (plan.mode !== "tour" || !selected?.length || !to) return [];
  const current = metrics(selected);
  const currentDistance = selected.reduce((total, e) => total + e.km, 0);
  const air = (path: Edge[]) => path.some((e) => e.mode === "avión");
  const documented = (path: Edge[]) =>
    path.every((edge) => operatorFor(edge)?.verifiedRoute);
  const previous =
    t.transfers?.filter((c) => {
      const i = t.route.indexOf(c.from);
      return (
        i >= 0 && t.route[i + 1] === c.to && (c.from !== from || c.to !== to)
      );
    }) ?? [];
  // Conservar la opción vigente. Priorizar ahorrar dinero o, si ya se usa
  // la más económica, ganar tiempo. Evitar rodeos innecesarios con escala.
  const choices = connections(from, to, t.modes, travelWindow(t))
    .filter(
      (path) =>
        path.length === 1 || path[0].km + path[1].km <= currentDistance * 1.55,
    )
    .map(metrics)
    .filter(
      (x) =>
        x.key !== current.key &&
        (x.path.length === 1 ||
          x.path[0].mode !== "avión" ||
          x.path[1].mode !== "avión"),
    )
    .sort((a, b) => {
      const aSaves = a.cost < current.cost,
        bSaves = b.cost < current.cost;
      if (aSaves !== bSaves) return aSaves ? -1 : 1;
      // Si el vuelo directo ya es barato y rápido, priorizar una alternativa
      // por tierra en lugar de un desvío para tomar otro avión.
      if (!aSaves && air(current.path) && air(a.path) !== air(b.path))
        return air(a.path) ? 1 : -1;
      // Entre combinaciones parecidas, favorecer las que el viajero puede
      // comprobar en el portal del operador para cada conexión.
      if (a.path.length !== b.path.length) return a.path.length - b.path.length;
      if (documented(a.path) !== documented(b.path))
        return documented(a.path) ? -1 : 1;
      return aSaves
        ? a.cost - b.cost || a.minutes - b.minutes
        : a.minutes - b.minutes || a.cost - b.cost;
    });
  const options = [{ ...current, plan, sim }];
  for (const alt of choices) {
    const transfers = [
      ...previous,
      { from, to, hops: alt.path.map(({ to, mode }) => ({ to, mode })) },
    ];
    const next = withTrip(plan, { transfers });
    const result = simulate(next);
    if (
      result.issues.some(
        (problem) =>
          !problem.startsWith("Falta la tarifa de ") ||
          !sim.issues.includes(problem),
      )
    )
      continue;
    options.push({ ...alt, plan: next, sim: result });
    if (options.length >= limit) break;
  }
  return options;
}
