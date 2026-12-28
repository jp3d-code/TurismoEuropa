import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarDays,
  dayKind,
  emptyCalendar,
  tourismDays,
} from "../src/engine/calendar";
import { routeChoices } from "../src/engine/routes";
import { simulate } from "../src/engine/schedule";
import { example, readShare, share, withTrip } from "../src/models/plan";

const base = { ...emptyCalendar, startCity: "madrid", returnCity: "paris" };

test("Las fechas incluyen la llegada y el vuelo, sin desplazar días por cambios de hora", () => {
  assert.equal(calendarDays("2028-02-28", "2028-03-01"), 3);
  assert.equal(calendarDays("2027-03-27", "2027-03-29"), 3);
  assert.equal(tourismDays(10, { ...base, startDays: 2, endDays: 2 }), 5);
});

test("Se viaja antes o después de los compromisos y se duerme en la ciudad del vuelo", () => {
  for (const [startDays, endDays] of [
    [2, 0],
    [0, 3],
    [2, 2],
  ]) {
    const calendar = { ...base, startDays, endDays };
    const options = routeChoices(
      withTrip(
        { ...example(0), date: "2027-04-06" },
        { calendar, days: 10, budget: 2000 },
      ),
    );
    assert.equal(options.length, 3);
    for (const { plan, sim } of options) {
      assert.equal(plan.t.route[0], "madrid");
      assert.equal(plan.t.route.at(-1), "paris");
      assert.deepEqual(sim.issues, []);
      assert.ok(sim.r.daysByCity[0] >= startDays);
      assert.ok(sim.r.daysByCity.at(-1)! >= endDays + 2);
      const last = sim.items.filter((a) => a.day === 10);
      assert.equal(last.length, 1);
      assert.equal(last[0].kind, "margen");
      assert.equal(last[0].duration, 1440);
      assert.match(last[0].title, /París/);
      assert.equal(
        new Set(sim.items.filter((a) => a.kind === "clase").map((a) => a.day))
          .size,
        startDays + endDays,
      );
      for (const a of sim.items) {
        if (a.kind === "trayecto")
          assert.equal(dayKind(plan.t, a.day), "tourism");
        if (a.pid && dayKind(plan.t, a.day) === "work") {
          assert.ok(
            a.start >= calendar.freeFrom && a.start + a.duration <= 1200,
          );
        }
      }
      assert.deepEqual(readShare(share(plan)).t.calendar, calendar);
    }
  }
});

test("Los recorridos de ida y vuelta respetan los dos extremos y las salidas solo por la tarde", () => {
  const calendar = { ...base, returnCity: "madrid", startDays: 3 };
  const p = withTrip(example(0), { calendar, days: 7 });
  const routes = routeChoices(p);
  assert.ok(routes.some((o) => o.plan.t.route.length > 1));
  assert.ok(
    routes.every(
      (o) =>
        o.plan.t.route[0] === "madrid" && o.plan.t.route.at(-1) === "madrid",
    ),
  );
  const afternoons = routeChoices(withTrip(p, { days: 4 }));
  assert.ok(afternoons.length > 0);
  for (const option of afternoons) {
    const visits = option.sim.items.filter((a) => a.pid);
    assert.ok(
      visits.length && visits.every((a) => a.day <= 3 && a.start >= 1020),
    );
  }
  assert.equal(
    routeChoices(
      withTrip(p, { days: 4, calendar: { ...calendar, freeFrom: 0 } }),
    ).length,
    0,
  );
});

test("No se propone un traslado el día del vuelo ni se acepta editarlo para añadir turismo", () => {
  for (const days of [1, 2, 3, 4]) {
    const p = withTrip(example(0), {
      days,
      calendar: { ...base, startDays: 2, endDays: 1 },
    });
    assert.equal(routeChoices(p).length, 0);
  }
  const p = routeChoices(withTrip(example(0), { calendar: base }))[0].plan;
  const s = simulate({
    ...p,
    edits: {
      "new-late": {
        day: p.t.days,
        start: 780,
        duration: 45,
        price: 0,
        title: "Visita tardía",
      },
    },
  });
  assert.ok(s.issues.some((i) => i.includes("vuelo")));
  assert.ok(
    simulate(withTrip(p, { route: [...p.t.route].reverse() })).issues.some(
      (i) => i.includes("París"),
    ),
  );
});
