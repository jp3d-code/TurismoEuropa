import test from "node:test";
import assert from "node:assert/strict";
import { initial, withTrip, readShare, share } from "../src/models/plan";
import { simulate } from "../src/engine/schedule";
import { transferChoices } from "../src/engine/transfers";
import { routeChoices, routeKey } from "../src/engine/routes";
import { emptyCalendar, dayKind } from "../src/engine/calendar";

const plan = withTrip(
  { ...initial, date: "2026-12-30" },
  {
    route: ["madrid", "paris", "roma", "barcelona"],
    days: 27,
    travelers: 2,
    calendar: {
      ...emptyCalendar,
      startCity: "madrid",
      returnCity: "barcelona",
      startDays: 10,
      endDays: 2,
    },
    visits: ["sagrada-familia", "eiffel", "museos-vaticanos"],
  },
);

test("El viaje de 27 días no impone un gasto máximo ni prolonga los compromisos", () => {
  const sim = simulate(plan);
  assert.deepEqual(sim.issues, []);
  assert.ok(sim.total > 1000);
  assert.equal(sim.r.daysByCity[0], 10);
  assert.equal(sim.r.daysByCity.at(-1), 4);
  assert.ok(sim.items.some((a) => a.day === 11 && a.kind === "trayecto"));
  assert.equal(dayKind(plan.t, 25), "work");
  assert.equal(dayKind(plan.t, 27), "flight");
  assert.ok(routeChoices(plan).length > 0);
  const limited = withTrip(plan, { budget: 1000 });
  assert.ok(simulate(limited).issues.some((s) => s.includes("presupuesto")));
  assert.equal(routeChoices(limited).length, 0);
});

test("Tres recorridos distintos conservan las visitas y el enlace al vuelo", () => {
  const options = routeChoices(plan);
  assert.equal(new Set(options.map(routeKey)).size, 3);
  assert.equal(new Set(options.map((o) => o.stops.join())).size, 2);
  for (const option of options) {
    assert.deepEqual(option.sim.issues, []);
    assert.ok(plan.t.visits.every((id) => option.visits.includes(id)));
    assert.deepEqual(
      option.sim.r.legs.at(-1)?.map((e) => e.mode),
      ["avión"],
    );
    assert.equal(option.stops.at(-1), "Barcelona");
  }
  const rail = withTrip(plan, {
    route: ["paris", "barcelona"],
    visits: [],
    modes: ["tren", "autobús"],
  });
  assert.deepEqual(
    simulate(rail).r.legs[0].map((e) => e.mode),
    ["tren"],
  );
});

test("Comparar y elegir un traslado conserva las ciudades, visitas, compromisos y vuelo", () => {
  const sim = simulate(plan);
  for (let i = 0; i < 3; i++) {
    const options = transferChoices(plan, sim, i);
    assert.equal(options.length, 2, "tramo " + i);
    const [now, next] = options;
    assert.notEqual(now.key, next.key);
    assert.notEqual(now.cost, next.cost);
    assert.deepEqual(next.sim.issues, []);
    assert.deepEqual(next.plan.t.route, plan.t.route);
    assert.deepEqual(next.plan.t.visits, plan.t.visits);
    assert.deepEqual(next.plan.t.calendar, plan.t.calendar);
    assert.deepEqual(next.sim.r.legs[i], next.path);
    assert.equal(
      next.sim.costs.Transporte - sim.costs.Transporte,
      (next.cost - now.cost) * 2,
    );
    const opened = readShare(share(next.plan));
    assert.deepEqual(simulate(opened).r.legs[i], next.path);
  }
});

test("Se respetan los medios habilitados y los límites del viajero", () => {
  const flights = withTrip(plan, { modes: ["avión"] });
  assert.equal(transferChoices(flights, simulate(flights), 0).length, 1);
  const limited = withTrip(plan, { budget: 1 });
  assert.equal(transferChoices(limited, simulate(limited), 1).length, 1);
});
