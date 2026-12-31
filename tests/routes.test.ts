import { test } from "node:test";
import assert from "node:assert/strict";
import { example, withTrip } from "../src/models/plan";
import { routeChoices, routeComparison, routeKey } from "../src/engine/routes";
import { simulate } from "../src/engine/schedule";
import { emptyCalendar } from "../src/engine/calendar";
import { calculate } from "../src/engine/trip";

test("Una visita en otra ciudad conserva la salida y el vuelo, también si coinciden", () => {
  for (const returnCity of ["paris", "barcelona"]) {
    const calendar = { ...emptyCalendar, startCity: "barcelona", returnCity };
    const route =
      returnCity === "paris" ? ["barcelona", "paris"] : ["barcelona"];
    const plan = withTrip(example(0), {
      route,
      calendar,
      days: 10,
      budget: 2500,
    });
    const options = routeChoices(plan, "", {
      required: ["coliseo"],
      interests: [],
    });
    assert.equal(options.length, 3);
    for (const option of options) {
      assert.ok(option.visits.includes("coliseo"));
      for (const result of [option.sim.r, calculate(option.plan.t, true)]) {
        assert.equal(result.route[0], "barcelona");
        assert.equal(result.route.at(-1), returnCity);
        assert.ok(result.route.slice(1, -1).includes("roma"));
      }
    }
  }
});

test("Las tres rutas del ejemplo mantienen extremos y destinos con recorridos distintos", () => {
  const p = example(2);
  const options = routeChoices(p);
  assert.equal(new Set(options.map((x) => x.stops.join("/"))).size, 3);
  for (const { plan, sim } of options) {
    assert.equal(plan.t.route[0], "madrid");
    assert.equal(plan.t.route.at(-1), "roma");
    assert.deepEqual([...plan.t.route].sort(), [...p.t.route].sort());
    assert.equal(sim.total, simulate(plan).total);
    assert.ok(sim.items.some((a) => a.kind === "visita"));
    assert.ok(sim.total <= p.t.budget && sim.issues.length === 0);
  }
});
test("El inicio ofrece tres recorridos para un viaje, una ciudad o una salida corta", () => {
  for (const p of [
    example(0),
    example(1),
    withTrip(example(0), { route: ["varsovia"] }),
    withTrip(example(0), { route: ["madrid", "paris"] }),
  ]) {
    const options = routeChoices(p);
    assert.equal(options.length, 3);
    assert.equal(
      new Set(options.map((x) => [x.stops, x.plan.t.visits, x.modes].join("/")))
        .size,
      3,
    );
    assert.ok(options.every((o) => o.sim.items.length && !o.sim.issues.length));
  }
  assert.ok(
    routeChoices(example(0), "roma").every((x) => x.plan.t.route[0] === "roma"),
  );
});
test("Un tope bajo permite ver tres rutas sin aplicar otro presupuesto", () => {
  const input = withTrip(
    { ...example(0), date: "2026-12-31" },
    {
      calendar: {
        ...emptyCalendar,
        startCity: "madrid",
        returnCity: "madrid",
        startDays: 6,
        endDays: 4,
      },
      days: 26,
      travelers: 1,
      budget: 1000,
    },
  );
  const preferences = { required: ["piazza-navona"], interests: [] };
  const results = routeComparison(input, "madrid", preferences);
  assert.equal(input.t.budget, 1000);
  assert.equal(routeChoices(input, "madrid", preferences).length, 0);
  assert.equal(new Set(results.map(routeKey)).size, 3);
  for (const item of results) {
    assert.equal(item.stops[0], "Madrid");
    assert.equal(item.stops.at(-1), "Madrid");
    assert.ok(item.visits.includes("piazza-navona"));
    assert.equal(
      item.overBudget,
      Math.round((item.sim.total - 1000) * 100) / 100,
    );
    assert.deepEqual(item.sim.issues, []);
  }
  const partial = withTrip(input, { budget: 1790 });
  const valid = routeChoices(partial, "madrid", preferences);
  const comparison = routeComparison(partial, "madrid", preferences);
  assert.ok(valid.length > 0 && valid.length < 3);
  assert.deepEqual(
    comparison.filter((x) => !x.overBudget).map(routeKey),
    valid.map(routeKey),
  );
  assert.equal(new Set(comparison.map(routeKey)).size, 3);
  assert.deepEqual(
    routeComparison(withTrip(input, { days: 10 }), "madrid", preferences),
    [],
  );
  assert.deepEqual(
    routeComparison(withTrip(input, { modes: [] }), "madrid", preferences),
    [],
  );
});

test("No se inventan rutas para llegar a tres si no caben en el presupuesto", () => {
  assert.equal(routeChoices(withTrip(example(2), { budget: 1 })).length, 0);
  assert.equal(routeChoices(withTrip(example(2), { modes: [] })).length, 0);
});

test("Los tres cronogramas incluyen el Prado y la Torre Eiffel, y responden a los intereses", () => {
  const interests = ["Historia", "Arte"];
  const required = ["prado", "eiffel"];
  const options = routeChoices(example(0), "", { interests, required });
  assert.equal(new Set(options.map((o) => o.stops.join())).size, 3);
  for (const option of options) {
    const sim = simulate(option.plan);
    assert.deepEqual(sim.issues, []);
    assert.deepEqual(
      option.visits,
      sim.items.flatMap((a) => (a.pid ? [a.pid] : [])),
    );
    assert.ok(required.every((id) => option.visits.includes(id)));
    assert.deepEqual(new Set(option.matched), new Set(interests));
  }
});

test("Los intereses cambian la recomendación y se respeta la salida elegida", () => {
  for (const interest of [
    "Fútbol",
    "Tecnología",
    "Naturaleza",
    "Ciencia",
    "Arte",
  ]) {
    const options = routeChoices(example(0), "", {
      interests: [interest],
      required: [],
    });
    assert.equal(options.length, 3);
    assert.ok(options.every((o) => o.matched.includes(interest)));
  }
  const madrid = routeChoices(example(0), "madrid", {
    interests: ["Arte"],
    required: ["eiffel"],
  });
  assert.equal(madrid.length, 3);
  assert.ok(
    madrid.every((o) => o.stops[0] === "Madrid" && o.visits.includes("eiffel")),
  );
  const local = routeChoices(example(1), "", {
    interests: ["Naturaleza"],
    required: [],
  });
  assert.deepEqual(local[0].matched, ["Naturaleza"]);
  assert.ok(local.every((o) => o.sim.o.compatible));
});

test("Un cierre o la falta de tiempo nunca permite omitir una visita obligatoria", () => {
  const p = withTrip(example(0), { days: 1 });
  assert.equal(
    routeChoices({ ...p, date: "2026-12-25" }, "madrid", {
      interests: [],
      required: ["prado"],
    }).length,
    0,
  );
  assert.equal(
    routeChoices(p, "", { interests: [], required: ["eiffel", "prado"] })
      .length,
    0,
  );
  assert.equal(
    routeChoices(example(1), "", { interests: [], required: ["eiffel"] })
      .length,
    0,
  );
});
