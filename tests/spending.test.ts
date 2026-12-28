import test from "node:test";
import assert from "node:assert/strict";
import { example, share, withTrip } from "../src/models/plan";
import { simulate } from "../src/engine/schedule";
import { budgetBreakdown } from "../src/services/export";
import {
  dailyForecast,
  dailySpending,
  dayEnd,
  expensesAt,
  expensesKey,
  forecast,
  spendingSeries,
  tripMinute,
  type Expense,
} from "../src/engine/spending";

const dinner: Expense = {
  id: "dinner",
  minute: 1200,
  label: "Cena",
  amount: 41,
  rate: 4.1,
  currency: "PEN",
};

test("El detalle de cada día coincide con el presupuesto PDF y los acumulados en las tres monedas", () => {
  for (const currency of ["EUR", "USD", "PEN"] as const) {
    const p = withTrip(
      { ...example(2), currency, date: "2028-02-28" },
      {
        shopping: 45.15,
        extras: 31.27,
        reserve: 12,
        visits: ["retiro", "eiffel"],
      },
    );
    const sim = simulate(p);
    const budget = budgetBreakdown(p, sim);
    const entries = Array.from({ length: 25 }, (_, i) => ({
      ...dinner,
      id: "gasto-" + i,
      minute: i * 710,
      amount: 3.12 + i,
    }));
    const cutoff = 4 * 1440 + 1350;
    const { days, totals } = dailySpending(p, sim, entries, cutoff);
    assert.equal(days[0].destination, "Madrid");
    assert.equal(days[1].date, "2028-02-29");
    assert.equal(days.at(-1)?.destination, "Roma");
    assert.deepEqual(
      days.map((d) => d.plan),
      budget.days.map((d) => d.amount),
    );
    assert.equal(
      days.reduce((a, d) => a + d.plan, 0),
      totals.plan,
    );
    assert.equal(
      days.reduce((a, d) => a + (d.expected ?? 0), 0),
      totals.expected,
    );
    assert.equal(
      days.reduce((a, d) => a + (d.actual ?? 0), 0),
      totals.actual,
    );
    assert.equal(
      totals.actual,
      Math.round(expensesAt(entries, cutoff) * p.rates[currency] * 100),
    );
    assert.equal(totals.difference, totals.actual! - totals.expected);
    for (const d of days) {
      assert.equal(
        d.planned.reduce((a, x) => a + x.cents, d.unassigned),
        d.plan,
      );
      assert.ok(d.unassigned >= 0);
      assert.equal(
        d.entries.reduce((a, x) => a + x.cents, 0),
        d.actual ?? 0,
      );
      assert.ok(d.entries.every((x) => x.minute <= cutoff));
      if (d.day > 5) assert.equal(d.expected, null);
    }
  }
});

test("El detalle usa la hora del corte, respeta medianoche y distingue un día sin registro", () => {
  const p = example(2),
    sim = simulate(p);
  const entries = [1439, 1440, 1541, dayEnd(p.t.days) + 1]
    .map((minute, i) => ({ ...dinner, minute, id: String(i) }))
    .reverse();
  const { days, totals } = dailySpending(p, sim, entries, 1540);
  assert.equal(days[0].actual, 1000);
  assert.equal(days[1].actual, 1000);
  assert.equal(totals.actual, 2000);
  assert.equal(days[0].plan, days[0].expected);
  assert.ok(days[1].plan > days[1].expected!);
  assert.equal(days[1].difference, 1000 - days[1].expected!);
  assert.equal(days[2].actual, null);
  assert.equal(days[2].difference, null);
  assert.equal(
    totals.expected,
    Math.round(forecast(p, sim).amountAt(1540) * 100),
  );
  const full = dailySpending(p, sim, entries, dayEnd(p.t.days) + 1);
  assert.equal(full.totals.actual, 3000);
  assert.equal(full.totals.plan, full.totals.expected);
  assert.deepEqual(
    full.days[1].entries.map((x) => x.minute),
    [1440, 1541],
  );
  assert.equal(full.days[2].difference, null);
  const notStarted = dailySpending(p, sim, entries, -1);
  assert.equal(notStarted.totals.actual, null);
  assert.equal(notStarted.totals.expected, 0);
  assert.ok(
    notStarted.days.every((d) => d.expected === null && d.entries.length === 0),
  );
});

test("Una salida corta sin costo no inventa gastos ni diferencias antes del primer registro", () => {
  const p = withTrip(example(1), { visits: ["retiro"] });
  const sim = simulate(p);
  const empty = dailySpending(p, sim, [], dayEnd(1));
  assert.equal(empty.days.length, 1);
  assert.equal(empty.days[0].destination, "Madrid");
  assert.equal(empty.days[0].plan, 0);
  assert.equal(empty.days[0].difference, null);
  const spent = dailySpending(p, sim, [dinner], dayEnd(1));
  assert.equal(spent.days[0].difference, 1000);
});

test("El PDF y la Curva S cierran al céntimo con la reserva y los gastos sin hora", () => {
  for (const p of [
    example(2),
    withTrip(example(2), {
      days: 60,
      visits: ["retiro", "rijksmuseum"],
      shopping: 63.55,
      reserve: 17,
      extras: 21.43,
    }),
    withTrip(example(2), {
      days: 20,
      covered: ["Alojamiento", "Fondo de emergencia"],
    }),
    withTrip(example(1), { visits: ["retiro"], reserve: 7, shopping: 24.45 }),
    withTrip(example(1), { visits: ["retiro"] }),
  ]) {
    const sim = simulate(p);
    const totals = dailyForecast(p, sim);
    assert.equal(totals.length, p.t.days);
    assert.deepEqual(
      totals,
      [...totals].sort((a, b) => a - b),
    );
    assert.equal(totals.at(-1), sim.total);
    const series = spendingSeries(p, sim, [], dayEnd(p.t.days));
    assert.equal(series.at(-1)?.plan, sim.total);
    assert.ok(series.every((x) => x.actual === null));
  }
});

test("La salida utiliza las horas de la agenda e imputa los gastos al inicio", () => {
  const p = withTrip(example(1), { visits: ["retiro"] });
  const sim = simulate(p);
  sim.items = [
    {
      id: "visit",
      title: "Visita",
      day: 1,
      start: 950,
      price: 10,
      duration: 30,
      kind: "visita",
    },
  ];
  sim.costs["Fondo de emergencia"] = 2;
  sim.total = 12;
  const curve = forecast(p, sim);
  assert.equal(curve.amountAt(899), 0);
  assert.equal(curve.amountAt(945), 0.5);
  assert.equal(curve.amountAt(950), 10.56);
  assert.equal(curve.amountAt(1080), 12);
});

test("El gasto real respeta la moneda de registro y se interrumpe al instante elegido", () => {
  const p = example(2);
  const sim = simulate(p);
  const items = [
    dinner,
    { ...dinner, minute: 2000, amount: 9.5, currency: "EUR", rate: 1 },
  ];
  assert.equal(expensesAt(items, 1199), 0);
  assert.equal(expensesAt(items, 1200), 10);
  assert.equal(expensesAt(items, 2000), 19.5);
  const series = spendingSeries(p, sim, items, 1540);
  assert.equal(series.find((x) => x.minute === 1540)?.actual, 10);
  assert.ok(
    series.filter((x) => x.minute > 1540).every((x) => x.actual === null),
  );
  assert.equal(series.at(-1)?.plan, sim.total);
});

test("La clave distingue fechas, rutas y modalidades, preservando cambios de preferencias", () => {
  const p = example(2);
  const key = expensesKey(p);
  assert.equal(
    key,
    expensesKey(
      withTrip(p, {
        travelers: 3,
        profile: "Económica",
        visits: ["retiro"],
        days: 22,
      }),
    ),
  );
  assert.notEqual(
    key,
    expensesKey(withTrip(p, { route: [...p.t.route].reverse() })),
  );
  assert.notEqual(key, expensesKey({ ...p, date: "2027-01-01" }));
  assert.notEqual(key, expensesKey({ ...p, mode: "study" }));
  for (const plan of [example(0), example(1)]) {
    const local = withTrip(plan, { route: ["madrid"], visits: ["retiro"] });
    assert.notEqual(
      expensesKey(local),
      expensesKey(withTrip(local, { visits: [] })),
    );
  }
  assert.notEqual(
    expensesKey(example(1)),
    expensesKey(withTrip(example(1), { visits: ["retiro"] })),
  );
  assert.equal(share(p), share({ ...p, ...{ expenses: [dinner] } }));
});

test("El reloj usa la fecha y hora locales antes, durante y después del viaje", () => {
  assert.equal(tripMinute("2027-01-01", new Date(2026, 11, 31, 23, 59)), -1);
  assert.equal(tripMinute("2027-01-01", new Date(2027, 0, 1, 0, 0)), 0);
  assert.equal(tripMinute("2027-01-01", new Date(2027, 0, 2, 14, 30)), 2310);
  assert.equal(tripMinute("2028-02-28", new Date(2028, 2, 1, 12, 0)), 3600);
});
