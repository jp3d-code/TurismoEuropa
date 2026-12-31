import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGantt, lanes } from "../src/engine/gantt";
import { absolute, simulate } from "../src/engine/schedule";
import { example, withTrip } from "../src/models/plan";

test("El Gantt agrupa por etapas de viaje, conserva el tiempo de transporte y las noches entre dos fechas", () => {
  const p = { ...example(2), date: "2027-01-29" };
  const sim = simulate(p);
  const chart = buildGantt(p, sim);
  assert.equal(chart.days.length, 15);
  assert.equal(chart.days.at(-1)?.date, "2027-02-12");
  assert.deepEqual(
    chart.stages.map((stage) => stage.last - stage.first + 1),
    sim.r.daysByCity,
  );
  assert.equal(chart.stages[0].title, "Madrid");
  assert.ok(
    chart.stages[1].segments.some((s) => s.activity.kind === "trayecto"),
  );
  const night = chart.segments.find((s) => s.activity.kind === "descanso")!;
  const portions = chart.days.flatMap((d) =>
    d.pieces.filter((s) => s.activity.id === night.activity.id),
  );
  assert.equal(portions.length, 2);
  assert.equal(portions[0].to, portions[1].from);
  assert.equal(
    portions.reduce((total, s) => total + s.to - s.from, 0),
    night.activity.duration,
  );
});

test("El Gantt conserva dos visitas en París y distingue la estancia de los días de compromiso y el vuelo", () => {
  const p = withTrip(
    { ...example(2), date: "2027-04-01" },
    {
      days: 18,
      route: ["madrid", "paris"],
      visits: ["prado", "eiffel", "louvre"],
      calendar: {
        startCity: "madrid",
        returnCity: "paris",
        startDays: 10,
        endDays: 2,
        freeFrom: 17 * 60,
      },
    },
  );
  const {
    stages: [madrid, paris],
    days,
  } = buildGantt(p, simulate(p));
  assert.equal(madrid.title, "Madrid");
  assert.equal(paris.title, "París");
  assert.deepEqual(
    madrid.steps
      .filter((s) => s.kind === "clase")
      .map((s) => [s.first, s.last]),
    [[0, 9]],
  );
  assert.ok(
    madrid.steps.some((s) => s.title === "Museo del Prado" && s.first < 10),
  );
  assert.ok(
    paris.steps.some((s) => s.kind === "trayecto" && s.first === paris.first),
  );
  assert.deepEqual(
    paris.steps.filter((s) => s.kind === "visita").map((s) => s.title),
    ["Torre Eiffel", "Museo del Louvre"],
  );
  assert.deepEqual(
    paris.steps.slice(-2).map((s) => [s.kind, s.first, s.last]),
    [
      ["clase", 15, 16],
      ["vuelo", 17, 17],
    ],
  );
  assert.equal(days[paris.steps.at(-1)!.first].date, "2027-04-18");
  assert.equal(days.at(-1)?.groups[0].title, "Vuelo de regreso");
  assert.equal(
    days[0].pieces.filter((s) => s.activity.kind === "clase").length,
    2,
  );
});

test("Los trayectos y visitas de un mismo día se sitúan en las horas del itinerario y no ocupan días completos", () => {
  const p = withTrip(
    { ...example(2), date: "2026-12-30" },
    {
      days: 27,
      budget: 0,
      travelers: 2,
      route: ["madrid", "paris", "roma", "barcelona"],
      visits: [
        "prado",
        "retiro",
        "eiffel",
        "louvre",
        "coliseo",
        "museos-vaticanos",
        "san-pedro",
        "sagrada-familia",
      ],
      calendar: {
        startCity: "madrid",
        returnCity: "barcelona",
        startDays: 10,
        endDays: 2,
        freeFrom: 17 * 60,
      },
    },
  );
  const sim = simulate(p);
  const { stages } = buildGantt(p, sim);
  const steps = stages.flatMap((s) => s.steps);
  const travel = (s: { kind: string }) =>
    s.kind === "trayecto" || s.kind === "visita";
  assert.deepEqual(
    steps.filter(travel).map(({ title, timing }) => ({ title, timing })),
    sim.items.filter(travel).map((a) => ({
      title: a.title,
      timing: { from: absolute(a), to: absolute(a) + a.duration },
    })),
  );
  const transfer = stages[1].steps.find((s) => s.kind === "trayecto")!;
  const visit = stages[1].steps.find((s) => s.title === "Torre Eiffel")!;
  assert.equal(transfer.first, visit.first);
  assert.ok(transfer.timing!.to <= visit.timing!.from);
  for (const free of steps.filter((s) => s.kind === "libre"))
    assert.ok(
      !steps.some(
        (s) => travel(s) && s.first <= free.last && s.last >= free.first,
      ),
    );
});

test("En una misma ciudad se distinguen los compromisos previos y posteriores a los días de turismo", () => {
  const p = withTrip(example(2), {
    days: 8,
    route: ["madrid"],
    calendar: {
      startCity: "madrid",
      returnCity: "madrid",
      startDays: 2,
      endDays: 2,
      freeFrom: 0,
    },
  });
  const { stages } = buildGantt(p, simulate(p));
  assert.deepEqual(
    stages[0].steps.map((s) => [s.kind, s.first, s.last]),
    [
      ["clase", 0, 1],
      ["libre", 2, 4],
      ["clase", 5, 6],
      ["vuelo", 7, 7],
    ],
  );
  p.edits = {
    "new-1": {
      title: "Reunión",
      day: 4,
      start: 10 * 60,
      duration: 60,
      price: 0,
    },
  };
  assert.deepEqual(
    buildGantt(p, simulate(p))
      .stages[0].steps.filter((s) => s.kind === "libre")
      .map((s) => [s.first, s.last]),
    [
      [2, 2],
      [4, 4],
    ],
  );
});

test("Una salida corta respeta la ventana horaria, los traslados, las visitas y el margen", () => {
  const p = withTrip(example(1), { visits: ["retiro"] });
  const chart = buildGantt(p, simulate(p));
  const d = chart.days[0];
  assert.equal(d.from, 15 * 60);
  assert.equal(d.to, 18 * 60);
  assert.deepEqual(
    d.groups.map((g) => g.title),
    ["Traslados", "Visitas", "Margen"],
  );
  assert.equal(d.groups[0].segments.length, 2);
  assert.equal(d.stage.steps.at(-1)?.kind, "margen");
  assert.equal(d.pieces.at(-1)?.to, 17 * 60 + 10);
});

test("Dos actividades simultáneas no se ocultan y un bloque que termina a medianoche no añade días", () => {
  const p = withTrip(example(0), { days: 2 });
  const edit = {
    title: "Reunión",
    day: 1,
    start: 23 * 60,
    duration: 60,
    price: 0,
  };
  p.edits = { "new-1": edit, "new-2": { ...edit, duration: 30 } };
  const chart = buildGantt(p, simulate(p));
  assert.equal(chart.days[1].pieces.length, 0);
  assert.equal(chart.days[0].pieces.length, 2);
  assert.equal(lanes(chart.days[0].pieces).length, 2);
  assert.ok(chart.days[0].pieces.every((s) => s.conflict));
  assert.equal(chart.stages[0].steps.length, 2);
  assert.ok(chart.stages[0].steps.every((s) => s.conflict));
  p.edits = { "new-3": { ...edit, day: 2, duration: 70 } };
  const late = buildGantt(p, simulate(p));
  assert.equal(late.days.length, 3);
  assert.equal(late.days[2].stage.title, "Fuera del plan");
  assert.equal(late.days[2].pieces[0].to - late.days[2].pieces[0].from, 10);
});
