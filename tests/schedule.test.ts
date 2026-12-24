import test from "node:test";
import assert from "node:assert/strict";
import {
  absolute,
  conflicts,
  simulate,
  type Activity,
} from "../src/engine/schedule";
import { addDate, example, type Edit } from "../src/models/plan";
import { profiles } from "../src/engine/trip";

const extra: Edit = {
  day: 1,
  start: 900,
  duration: 35,
  title: "Visita guiada",
  price: 10,
};
const madrid = () => {
  const p = example(1);
  p.t.visits = ["retiro"];
  return p;
};

test("la agenda de los cuatro perfiles conserva las fechas y no factura la noche de regreso", () => {
  for (const profile of profiles)
    for (const sleep of [4, 8, 12]) {
      const p = example(2);
      p.date = "2028-02-26";
      p.t = { ...p.t, profile, sleep };
      const sim = simulate(p);
      assert.deepEqual(sim.issues, []);
      assert.ok(
        sim.items.every(
          (a) =>
            a.start >= 0 &&
            a.start < 1440 &&
            absolute(a) + a.duration <= p.t.days * 1440,
        ),
      );
      assert.equal(new Set(sim.items.map((a) => a.id)).size, sim.items.length);
      assert.equal(new Set(sim.items.map((a) => a.day)).size, p.t.days);
      assert.equal(addDate(p.date, sim.items.at(-1)!.day - 1), "2028-03-11");
      const nights = sim.items.filter((a) => a.kind === "descanso");
      const meals = sim.items.filter((a) => a.kind === "comida");
      assert.equal(nights.length, p.t.days - 1);
      assert.equal(meals.length, p.t.days * 3);
      assert.ok(nights.every((a) => a.duration === sleep * 60));
      assert.equal(
        Math.round(nights.reduce((n, a) => n + a.price, 0) * 100),
        Math.round(sim.costs.Alojamiento * 100),
      );
      assert.equal(
        Math.round(meals.reduce((n, a) => n + a.price, 0) * 100),
        Math.round(sim.costs.Alimentación * 100),
      );
    }
});

test("reservar alojamiento propio no prorratea habitaciones de otras ciudades sobre la base", () => {
  const p = example(2);
  p.t.home = "madrid";
  const nights = simulate(p).items.filter((a) => a.kind === "descanso");
  assert.ok(
    nights
      .filter((a) => a.title.includes("Madrid"))
      .every((a) => a.price === 0),
  );
  assert.ok(
    nights
      .filter((a) => a.title.includes("Barcelona"))
      .every((a) => a.price > 0),
  );
});

test("una actividad adicional recorta el tiempo libre, actualiza el fondo y se puede borrar", () => {
  const p = example(2);
  const before = simulate(p);
  p.edits = { "new-paseo": extra };
  const changed = simulate(p);
  assert.deepEqual(changed.issues, []);
  assert.equal(changed.costs.Extras, 10);
  assert.equal(Math.round((changed.total - before.total) * 100), 1080);
  assert.equal(changed.r.total, changed.total);
  assert.equal(changed.items.filter((a) => a.id === "new-paseo").length, 1);
  p.edits["new-paseo"] = { ...extra, deleted: true };
  assert.deepEqual(simulate(p).items, before.items);
  assert.equal(simulate(p).total, before.total);
});

test("editar una comida o eliminarla cambia solo esa partida y su reserva", () => {
  const p = example(2);
  p.t.reserve = 0;
  const first = simulate(p);
  const meal = first.items.find((a) => a.kind === "comida")!;
  p.edits = { [meal.id]: { ...meal, price: meal.price + 12 } };
  assert.equal(simulate(p).total, first.total + 12);
  p.edits[meal.id].deleted = true;
  const after = simulate(p);
  assert.equal(
    Math.round(after.total * 100),
    Math.round((first.total - meal.price) * 100),
  );
  assert.ok(!after.items.find((a) => a.id === meal.id));
  assert.equal(after.costs.Transporte, first.costs.Transporte);
});

test("detecta el cierre de un lugar y los solapamientos tras una edición turística", () => {
  const p = example(2);
  p.t.visits = ["retiro"];
  const original = simulate(p);
  const v = original.items.find((a) => a.pid === "retiro")!;
  p.edits = { [v.id]: { ...v, start: 1350 } };
  const after = simulate(p);
  assert.ok(after.issues.some((s) => s.includes("horario publicado")));
  assert.ok(after.clashes.has(v.id));
  assert.ok(!after.r.feasible);
});

test("al cruzar la medianoche solo hay conflicto si se comparten minutos", () => {
  const activity = (
    id: string,
    day: number,
    start: number,
    duration: number,
  ): Activity => ({ ...extra, id, day, start, duration, kind: "otro" });
  const a = activity("noche", 1, 1380, 120);
  const b = activity("madrugada", 2, 60, 20);
  const c = activity("choque", 2, 55, 5);
  assert.equal(conflicts([a, b]).size, 0);
  assert.deepEqual(conflicts([b, c, a]), new Set(["noche", "choque"]));
});

test("la salida en Madrid respeta el bloque de clase aunque se intente editar o mover", () => {
  const p = madrid();
  p.s = { ...p.s, classes: [{ day: 1, start: 1080, end: 1150 }] };
  const initial = simulate(p);
  assert.ok(initial.o.confirmed);
  assert.ok(initial.o.back <= 1065 && initial.total <= 15);
  const visit = initial.items.find((a) => a.pid === "retiro")!;
  const block = initial.items.find((a) => a.kind === "clase")!;
  assert.ok(initial.items.every((a) => a.locked));
  p.edits = {
    [block.id]: { ...extra, deleted: true },
    [visit.id]: { ...extra, start: 1120 },
  };
  assert.deepEqual(simulate(p).items, initial.items);
  p.s = { ...p.s, start: 910 };
  const changed = simulate(p);
  assert.deepEqual(
    changed.items.find((a) => a.kind === "clase"),
    block,
  );
  assert.equal(changed.o.back, initial.o.back + 10);
});

test("el margen antes de clase, una ventana insuficiente y el gasto mensual pueden invalidar la salida", () => {
  const p = madrid();
  const back = simulate(p).o.back;
  p.s = { ...p.s, classes: [{ day: 1, start: back + 10, end: 1120 }] };
  const conflict = simulate(p);
  assert.ok(conflict.clashes.has("clase-0"));
  assert.ok(!conflict.o.compatible);
  p.s = { ...p.s, classes: [] };
  p.edits = { "new-1": { ...extra, start: 1061, duration: 10 } };
  assert.ok(simulate(p).issues.some((s) => s.includes("ventana")));
  p.s = { ...p.s, period: "Mensual", cap: 15, spent: 7 };
  p.edits = { "new-1": { ...extra, start: 1035, duration: 10 } };
  const high = simulate(p);
  assert.equal(high.o.over, 2);
  assert.ok(!high.o.compatible);
  p.t.covered = ["Extras"];
  const covered = simulate(p);
  assert.equal(covered.total, 0);
  assert.ok(covered.o.compatible);
});

test("un cambio de duración no extiende el plan con actividades fuera de las fechas", () => {
  const p = example(2);
  p.edits = { "new-1": { ...extra, day: 12 } };
  p.t.days = 8;
  const sim = simulate(p);
  assert.ok(sim.items.every((a) => a.day <= 8));
  assert.ok(sim.issues.some((s) => s.includes("fuera del horario")));
  assert.equal(sim.costs.Extras, 0);
});

test("un cierre festivo desplaza la visita al siguiente día y no se inventa disponibilidad", () => {
  const p = example(2);
  p.t = { ...p.t, route: ["madrid"], visits: ["prado", "retiro"], days: 2 };
  p.date = "2026-12-25";
  const christmas = simulate(p);
  const museum = christmas.items.find((a) => a.pid === "prado")!;
  assert.equal(museum.day, 2);
  assert.ok(museum.start >= 600);
  assert.equal(christmas.items.find((a) => a.pid === "retiro")?.day, 1);
  p.t.days = 1;
  const unavailable = simulate(p);
  assert.ok(!unavailable.r.feasible);
  assert.ok(!unavailable.items.some((a) => a.pid === "prado"));
  assert.ok(
    unavailable.issues.some((s) => s.includes("Prado") && s.includes("cierra")),
  );
  p.date = "";
  const tentative = simulate(p).items.find((a) => a.pid === "prado")!;
  assert.ok(tentative.start >= 600);
  assert.ok(tentative.pending);
});
