import assert from "node:assert/strict";
import test from "node:test";
import { simulate } from "../src/engine/schedule";
import { example, withTrip } from "../src/models/plan";
import {
  itineraryDays,
  itineraryStages,
  itineraryStops,
  travelDates,
} from "../src/services/agenda";
import { budgetBreakdown } from "../src/services/export";

const plan = withTrip(
  { ...example(0), date: "2027-04-06" },
  {
    route: ["madrid", "oporto", "paris"],
    visits: ["prado", "eiffel", "lello", "louvre"],
    days: 10,
    budget: 2000,
    calendar: {
      startCity: "madrid",
      returnCity: "paris",
      startDays: 2,
      endDays: 2,
      freeFrom: 1020,
    },
    tickets: { prado: 3 },
  },
);

test("La agenda identifica cada parada, las entradas y el día del vuelo", () => {
  const sim = simulate(plan);
  assert.deepEqual(itineraryStops(plan, sim), plan.t.route);
  assert.equal(travelDates(plan), "Del 6 al 15 de abril de 2027");
  const days = itineraryDays(plan, sim);
  assert.equal(days.length, 10);
  assert.equal(days[0].date, "Martes, 6 de abril");
  assert.equal(days[0].location, "Madrid");
  const visit = days[0].entries.find((a) => a.title === "Museo del Prado");
  assert.ok(visit?.ticket);
  assert.equal(visit.detail, "3 entradas");
  assert.equal(visit.amount, 4500);
  assert.match(visit.check ?? "", /^https:\/\//);
  assert.equal(days[9].location, "París");
  assert.equal(days[9].entries.length, 1);
  assert.ok(days[9].entries[0].flight);
  assert.equal(days[9].entries[0].range, "Todo el día");
});

test("En cada moneda, las actividades más la reserva suman el gasto diario del presupuesto", () => {
  for (const currency of ["EUR", "PEN", "USD"] as const) {
    const p = { ...plan, currency };
    const sim = simulate(p);
    const report = budgetBreakdown(p, sim);
    const days = itineraryDays(p, sim);
    if (currency === "EUR") {
      assert.deepEqual(sim.r.daysByCity, [2, 4, 4]);
      assert.equal(report.total, 82896);
    }
    for (const d of days) {
      assert.equal(d.plan, report.days[d.day - 1].amount);
      assert.equal(
        d.entries.reduce((sum, a) => sum + (a.amount ?? 0), d.unassigned),
        d.plan,
      );
    }
    assert.equal(
      days.reduce((sum, d) => sum + d.plan, 0),
      report.total,
    );
  }
});

test("Se mantienen los títulos del viajero y las fechas al cruzar de año", () => {
  const title = "Punto de encuentro · Puerta del Sol";
  const p = {
    ...plan,
    date: "2027-12-29",
    edits: {
      "new-encuentro": { title, day: 1, start: 1150, duration: 20, price: 0 },
    },
  };
  assert.equal(
    travelDates(p),
    "Del 29 de diciembre de 2027 al 7 de enero de 2028",
  );
  const days = itineraryDays(p, simulate(p));
  assert.ok(days[0].entries.some((a) => a.title === title));
  assert.equal(travelDates({ ...p, date: "" }), "Fechas por definir");
});

test("El panorama agrupa los compromisos por estancia y conserva visitas y citas concretas", () => {
  const p = withTrip(
    {
      ...plan,
      edits: {
        "new-cita": {
          title: "Encuentro en la biblioteca",
          day: 4,
          start: 1080,
          duration: 20,
          price: 0,
        },
      },
    },
    { days: 17, calendar: { ...plan.t.calendar!, startDays: 10 } },
  );
  const stages = itineraryStages(itineraryDays(p, simulate(p)));
  const start = stages[0];
  assert.equal(start.range, "Días 1-10");
  assert.equal(start.first.destination, "Madrid");
  assert.deepEqual(
    start.details.flatMap((d) => d.entries.map((a) => a.title)),
    ["Museo del Prado", "Encuentro en la biblioteca"],
  );
  assert.equal(stages[1].first.day, 11);
  assert.equal(stages[1].type, "Turismo");
  assert.ok(
    stages[1].details[0].entries.some((a) => a.title === "Desayuno en Madrid"),
  );
  assert.ok(stages[1].details[0].entries.some((a) => a.travel));
  assert.equal(stages.at(-2)?.range, "Días 15-16");
  assert.equal(stages.at(-2)?.first.destination, "París");
  assert.equal(stages.at(-1)?.details[0].entries[0].flight, true);
});
